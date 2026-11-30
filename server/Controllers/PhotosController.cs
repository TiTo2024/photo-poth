using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using PhotoBooth.Api.Models;
using PhotoBooth.Api.Services;

namespace PhotoBooth.Api.Controllers;

[ApiController]
[Route("api/photos")]
public sealed class PhotosController(
    IPhotoStorageService photoStorage,
    IOptions<PhotoStorageOptions> storageOptions) : ControllerBase
{
    private const long MultipartOverheadBytes = 64 * 1024;

    [HttpPost]
    [RequestSizeLimit(PhotoStorageService.MaxPhotoBytes + MultipartOverheadBytes)]
    [ProducesResponseType<PhotoUploadResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PhotoUploadResponse>> Upload(
        [FromForm] PhotoUploadRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Photo is null || request.Photo.Length == 0)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "A photo is required.",
                Status = StatusCodes.Status400BadRequest
            });
        }

        if (request.Photo.Length > PhotoStorageService.MaxPhotoBytes)
        {
            return StatusCode(StatusCodes.Status413PayloadTooLarge, new ProblemDetails
            {
                Title = "The photo is too large.",
                Detail = "Photos must be 20 MB or smaller.",
                Status = StatusCodes.Status413PayloadTooLarge
            });
        }

        try
        {
            await using var content = request.Photo.OpenReadStream();
            var storedPhoto = await photoStorage.SaveAsync(
                content,
                request.Photo.Length,
                cancellationToken);
            var publicBaseUrl = storageOptions.Value.PublicBaseUrl;
            var baseUrl = string.IsNullOrWhiteSpace(publicBaseUrl)
                ? $"{Request.Scheme}://{Request.Host}{Request.PathBase}"
                : publicBaseUrl.TrimEnd('/');
            var downloadUrl = $"{baseUrl}/photos/{Uri.EscapeDataString(storedPhoto.FileName)}";
            var response = new PhotoUploadResponse(storedPhoto.Id, downloadUrl);

            return Created(downloadUrl, response);
        }
        catch (InvalidDataException exception)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "The photo could not be saved.",
                Detail = exception.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
    }
}
