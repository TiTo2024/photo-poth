namespace PhotoBooth.Api.Services;

public sealed class PhotoStorageService : IPhotoStorageService
{
    public const long MaxPhotoBytes = 20 * 1024 * 1024;
    private readonly string _photoDirectory;

    public PhotoStorageService(IWebHostEnvironment environment)
    {
        var webRoot = environment.WebRootPath
            ?? Path.Combine(environment.ContentRootPath, "wwwroot");
        _photoDirectory = Path.Combine(webRoot, "photos");
        Directory.CreateDirectory(_photoDirectory);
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

        var id = Guid.NewGuid().ToString("N");
        var fileName = $"{id}{extension}";
        var filePath = Path.Combine(_photoDirectory, fileName);

        await using var destination = new FileStream(
            filePath,
            FileMode.CreateNew,
            FileAccess.Write,
            FileShare.None,
            bufferSize: 81920,
            useAsync: true);
        await destination.WriteAsync(header.AsMemory(0, headerLength), cancellationToken);
        await content.CopyToAsync(destination, cancellationToken);

        return new StoredPhoto(id, fileName);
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
