namespace PhotoBooth.Api.Services;

public sealed class PhotoStorageOptions
{
    public const string SectionName = "PhotoStorage";

    public string? PublicBaseUrl { get; set; }
}
