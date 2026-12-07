import process from 'node:process'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { ApiError } from './errors.js'

export const maxPhotoBytes = 20 * 1024 * 1024
export type PhotoContentType = 'image/jpeg' | 'image/png'

interface PhotoStorageConfiguration {
  bucketName: string
  client: S3Client
  signedUrlExpirySeconds: number
}

let storageConfiguration: PhotoStorageConfiguration | undefined

function getRequiredEnvironmentVariable(name: string, alias?: string): string {
  const value = process.env[name]?.trim() || (alias && process.env[alias]?.trim())
  if (!value) {
    throw new Error(`The ${name} environment variable is not configured.`)
  }

  return value
}

function getStorageConfiguration(): PhotoStorageConfiguration {
  if (storageConfiguration) {
    return storageConfiguration
  }

  const expiryHours = Number.parseInt(
    process.env.PhotoStorage__PresignedUrlExpiryHours ?? '24',
    10,
  )
  const validExpiryHours = Number.isFinite(expiryHours)
    ? Math.max(1, Math.min(168, expiryHours))
    : 24

  storageConfiguration = {
    bucketName: getRequiredEnvironmentVariable('PhotoStorage__BucketName'),
    client: new S3Client({
      endpoint: getRequiredEnvironmentVariable(
        'PhotoStorage__ServiceUrl',
        'AWS_ENDPOINT_URL_S3',
      ),
      region: process.env.PhotoStorage__Region || process.env.AWS_REGION || 'eu-central-1',
      forcePathStyle: true,
      credentials: {
        accessKeyId: getRequiredEnvironmentVariable(
          'PhotoStorage__AccessKey',
          'AWS_ACCESS_KEY_ID',
        ),
        secretAccessKey: getRequiredEnvironmentVariable(
          'PhotoStorage__SecretKey',
          'AWS_SECRET_ACCESS_KEY',
        ),
      },
    }),
    signedUrlExpirySeconds: validExpiryHours * 60 * 60,
  }

  return storageConfiguration
}

export function getPhotoStorageKey(id: string, contentType: PhotoContentType) {
  const extension = contentType === 'image/png' ? '.png' : '.jpg'
  return `photobooth/${id}${extension}`
}

export async function createPhotoUpload(
  key: string,
  contentType: PhotoContentType,
) {
  const configuration = getStorageConfiguration()
  return createPresignedPost(configuration.client, {
    Bucket: configuration.bucketName,
    Key: key,
    Expires: 300,
    Fields: {
      'Content-Type': contentType,
    },
    Conditions: [
      { 'Content-Type': contentType },
      ['content-length-range', 1, maxPhotoBytes],
    ],
  })
}

export async function verifyPhotoUpload(
  key: string,
  expectedContentType: PhotoContentType,
): Promise<void> {
  const configuration = getStorageConfiguration()
  const object = await configuration.client.send(new HeadObjectCommand({
    Bucket: configuration.bucketName,
    Key: key,
  }))

  if (
    !object.ContentLength ||
    object.ContentLength > maxPhotoBytes ||
    object.ContentType !== expectedContentType
  ) {
    await configuration.client.send(new DeleteObjectCommand({
      Bucket: configuration.bucketName,
      Key: key,
    }))
    throw new ApiError('The uploaded photo is invalid or too large.', 400)
  }

  const header = await configuration.client.send(new GetObjectCommand({
    Bucket: configuration.bucketName,
    Key: key,
    Range: 'bytes=0-7',
  }))
  const signature = await header.Body?.transformToByteArray()
  const isPng = signature
    && signature.length >= 8
    && signature[0] === 137
    && signature[1] === 80
    && signature[2] === 78
    && signature[3] === 71
    && signature[4] === 13
    && signature[5] === 10
    && signature[6] === 26
    && signature[7] === 10
  const isJpeg = signature
    && signature.length >= 3
    && signature[0] === 0xff
    && signature[1] === 0xd8
    && signature[2] === 0xff

  if (!signature || (expectedContentType === 'image/png' ? !isPng : !isJpeg)) {
    await configuration.client.send(new DeleteObjectCommand({
      Bucket: configuration.bucketName,
      Key: key,
    }))
    throw new ApiError('Only valid JPEG and PNG photos are supported.', 400)
  }
}

export function isMissingPhotoError(error: unknown): boolean {
  return error instanceof S3ServiceException
    && error.$metadata.httpStatusCode === 404
}

export async function createPhotoUrls(id: string, key: string) {
  const configuration = getStorageConfiguration()
  const extension = key.endsWith('.png') ? '.png' : '.jpg'
  const contentType = extension === '.png' ? 'image/png' : 'image/jpeg'
  const previewUrl = await getSignedUrl(
    configuration.client,
    new GetObjectCommand({
      Bucket: configuration.bucketName,
      Key: key,
      ResponseContentDisposition: 'inline',
      ResponseContentType: contentType,
    }),
    { expiresIn: configuration.signedUrlExpirySeconds },
  )
  const downloadUrl = await getSignedUrl(
    configuration.client,
    new GetObjectCommand({
      Bucket: configuration.bucketName,
      Key: key,
      ResponseContentDisposition: `attachment; filename="For-The-Music-${id}${extension}"`,
      ResponseContentType: contentType,
    }),
    { expiresIn: configuration.signedUrlExpirySeconds },
  )

  return { previewUrl, downloadUrl }
}
