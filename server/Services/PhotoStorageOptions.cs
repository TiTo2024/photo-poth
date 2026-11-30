namespace PhotoBooth.Api.Services;

public sealed class PhotoStorageOptions
{
    public const string SectionName = "PhotoStorage";

    public string ServiceUrl { get; set; } = string.Empty;
    public string AccessKey { get; set; } = string.Empty;
    public string SecretKey { get; set; } = string.Empty;
    public string BucketName { get; set; } = "photos";
    public string Region { get; set; } = "eu-central-1";
    public string? PublicBaseUrl { get; set; }
    public int PresignedUrlExpiryHours { get; set; } = 24;
    public string PostgresConnectionString { get; set; } = string.Empty;
}