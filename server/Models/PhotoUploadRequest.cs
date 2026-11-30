using System.ComponentModel.DataAnnotations;

namespace PhotoBooth.Api.Models;

public sealed class PhotoUploadRequest
{
    [Required]
    public IFormFile? Photo { get; init; }
}
