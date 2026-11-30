namespace PhotoBooth.Api.Models;

public sealed record PhotoUploadResponse(string Id, string PreviewUrl, string DownloadUrl);
