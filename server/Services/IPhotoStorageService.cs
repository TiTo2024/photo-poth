namespace PhotoBooth.Api.Services;

public interface IPhotoStorageService
{
    Task<StoredPhoto> SaveAsync(Stream content, long length, CancellationToken cancellationToken);
}

public sealed record StoredPhoto(string Id, string FileName, string DownloadUrl);