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
        var connectionString = NormalizePostgresConnectionString(_options.PostgresConnectionString);
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        const string ensureTableSql = """
            CREATE TABLE IF NOT EXISTS photo_sessions (
                session_code text PRIMARY KEY,
                photo_url text NOT NULL,
                storage_key text NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            );
            """;

        await using (var ensureTableCommand = new NpgsqlCommand(ensureTableSql, connection))
        {
            await ensureTableCommand.ExecuteNonQueryAsync(cancellationToken);
        }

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

    private static string NormalizePostgresConnectionString(string connectionString)
    {
        var trimmedConnectionString = connectionString.Trim();
        if (!Uri.TryCreate(trimmedConnectionString, UriKind.Absolute, out var uri) ||
            (uri.Scheme != "postgres" && uri.Scheme != "postgresql"))
        {
            return new NpgsqlConnectionStringBuilder(trimmedConnectionString).ConnectionString;
        }

        var userInfo = uri.UserInfo.Split(':', 2);
        var database = Uri.UnescapeDataString(uri.AbsolutePath.Trim('/'));
        if (userInfo.Length != 2 || string.IsNullOrWhiteSpace(database))
        {
            throw new InvalidOperationException("The PostgreSQL URI must include username, password, and database.");
        }

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort ? 5432 : uri.Port,
            Database = database,
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = Uri.UnescapeDataString(userInfo[1]),
            SslMode = SslMode.Require
        };

        foreach (var parameter in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = parameter.Split('=', 2);
            var key = Uri.UnescapeDataString(parts[0]);
            var value = parts.Length > 1 ? Uri.UnescapeDataString(parts[1]) : string.Empty;
            var builderKey = key.ToLowerInvariant() switch
            {
                "sslmode" => "SSL Mode",
                "channel_binding" => "Channel Binding",
                "application_name" => "Application Name",
                "connect_timeout" => "Timeout",
                "command_timeout" => "Command Timeout",
                "sslrootcert" => "Root Certificate",
                "sslcert" => "SSL Certificate",
                "sslkey" => "SSL Key",
                "sslpassword" => "SSL Password",
                "target_session_attrs" => "Target Session Attributes",
                "load_balance_hosts" => "Load Balance Hosts",
                _ => key.Replace('_', ' ')
            };

            builder[builderKey] = value;
        }

        return builder.ConnectionString;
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