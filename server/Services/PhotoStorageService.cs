using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;
using Npgsql;

namespace PhotoBooth.Api.Services;

public sealed class PhotoStorageService : IPhotoStorageService
{
    public const long MaxPhotoBytes = 20 * 1024 * 1024;
    private readonly PhotoStorageOptions _options;
    private readonly IAmazonS3 _s3Client;

    public PhotoStorageService(IOptions<PhotoStorageOptions> options)
    {
        _options = options.Value;

        if (string.IsNullOrWhiteSpace(_options.ServiceUrl) ||
            string.IsNullOrWhiteSpace(_options.AccessKey) ||
            string.IsNullOrWhiteSpace(_options.SecretKey) ||
            string.IsNullOrWhiteSpace(_options.BucketName))
        {
            throw new InvalidOperationException("Neon Object Storage settings are incomplete.");
        }

        var credentials = new BasicAWSCredentials(_options.AccessKey, _options.SecretKey);
        var config = new AmazonS3Config
        {
            ServiceURL = _options.ServiceUrl,
            AuthenticationRegion = _options.Region,
            ForcePathStyle = true
        };

        _s3Client = new AmazonS3Client(credentials, config);
    }

    public async Task<StoredPhoto> SaveAsync(
        Stream content,
        long length,
        CancellationToken cancellationToken)
    {
        if (length <= 0 || length > MaxPhotoBytes)
        {
            throw new InvalidDataException("The photo must be between 1 byte and 20 MB.");
        }

        var header = new byte[8];
        var headerLength = 0;
        while (headerLength < header.Length)
        {
            var bytesRead = await content.ReadAsync(header.AsMemory(headerLength), cancellationToken);
            if (bytesRead == 0)
            {
                break;
            }

            headerLength += bytesRead;
        }

        var extension = GetImageExtension(header, headerLength);
        if (extension is null)
        {
            throw new InvalidDataException("Only JPEG and PNG photos are supported.");
        }

        var contentType = extension == ".png" ? "image/png" : "image/jpeg";
        var id = Guid.NewGuid().ToString("N");
        var fileName = $"{id}{extension}";
        var storageKey = $"photobooth/{fileName}";

        await using var uploadStream = new MemoryStream();
        await uploadStream.WriteAsync(header.AsMemory(0, headerLength), cancellationToken);
        await content.CopyToAsync(uploadStream, cancellationToken);
        uploadStream.Position = 0;

        var putRequest = new PutObjectRequest
        {
            BucketName = _options.BucketName,
            Key = storageKey,
            InputStream = uploadStream,
            ContentType = contentType,
            DisablePayloadSigning = true
        };

        await _s3Client.PutObjectAsync(putRequest, cancellationToken);

        var downloadUrl = string.IsNullOrWhiteSpace(_options.PublicBaseUrl)
            ? _s3Client.GetPreSignedURL(new GetPreSignedUrlRequest
            {
                BucketName = _options.BucketName,
                Key = storageKey,
                Expires = DateTime.UtcNow.AddHours(Math.Max(1, _options.PresignedUrlExpiryHours)),
                Protocol = Protocol.HTTPS
            })
            : $"{_options.PublicBaseUrl.TrimEnd('/')}/{storageKey}";

        if (!string.IsNullOrWhiteSpace(_options.PostgresConnectionString))
        {
            await SaveSessionToPostgresAsync(id, downloadUrl, storageKey, cancellationToken);
        }

        return new StoredPhoto(id, fileName, downloadUrl);
    }

    private async Task SaveSessionToPostgresAsync(
        string sessionCode,
        string photoUrl,
        string storageKey,
        CancellationToken cancellationToken)
    {
        await using var connection = new NpgsqlConnection(_options.PostgresConnectionString);
        await connection.OpenAsync(cancellationToken);

        const string sql = """
            INSERT INTO photo_sessions (session_code, photo_url, storage_key)
            VALUES (@session_code, @photo_url, @storage_key)
            ON CONFLICT (session_code) DO NOTHING;
            """;

        await using var cmd = new NpgsqlCommand(sql, connection);
        cmd.Parameters.AddWithValue("session_code", sessionCode);
        cmd.Parameters.AddWithValue("photo_url", photoUrl);
        cmd.Parameters.AddWithValue("storage_key", storageKey);

        await cmd.ExecuteNonQueryAsync(cancellationToken);
    }

    private static string? GetImageExtension(byte[] header, int length)
    {
        ReadOnlySpan<byte> pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
        if (length >= pngSignature.Length && header.AsSpan(0, pngSignature.Length).SequenceEqual(pngSignature))
        {
            return ".png";
        }

        if (length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
        {
            return ".jpg";
        }

        return null;
    }
}