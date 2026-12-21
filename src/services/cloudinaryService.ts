import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { envConfig, getMissingCloudinaryEnvKeys, isCloudinaryConfigured } from '../config/env';

const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB pre-compression safety cap
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB post-compression upload cap

export interface PreparedImage {
  uri: string;
  width: number;
  height: number;
  bytes: number;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  width: number;
  height: number;
  bytes: number;
}

export interface UploadProgressCallback {
  (progress: number): void;
}

function getFileSizeSafely(uri: string, fallbackBytes?: number): number {
  try {
    const file = new File(uri);
    const size = file.size;
    if (typeof size === 'number' && size > 0) {
      return size;
    }
  } catch {
    // Web or non-file URIs may not expose File.size; fall back gracefully
  }
  return fallbackBytes ?? 0;
}

/**
 * Validates and compresses/resizes an image locally before uploading to Cloudinary
 * so free-tier storage and bandwidth stay fast and minimal.
 */
export async function prepareAndValidateImage(
  sourceUri: string,
  options: { maxWidth?: number; compress?: number; originalFileSize?: number } = {}
): Promise<PreparedImage> {
  if (!sourceUri) {
    throw new Error('No image URI was provided.');
  }

  const rawBytes = getFileSizeSafely(sourceUri, options.originalFileSize);
  if (rawBytes > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Selected image is too large (over 15 MB). Please choose a smaller photo.');
  }

  const targetMaxWidth = options.maxWidth ?? 1440;
  const compress = options.compress ?? 0.82;

  const context = ImageManipulator.manipulate(sourceUri);
  let renderedRef: Awaited<ReturnType<typeof context.renderAsync>> | null = null;

  try {
    context.resize({ width: targetMaxWidth });
    renderedRef = await context.renderAsync();
    const saved = await renderedRef.saveAsync({
      format: SaveFormat.JPEG,
      compress,
    });

    const finalBytes = getFileSizeSafely(saved.uri);
    if (finalBytes > MAX_UPLOAD_BYTES) {
      throw new Error(
        'Image remains larger than 5 MB after compression. Please pick a lower-resolution photo.'
      );
    }

    return {
      uri: saved.uri,
      width: saved.width,
      height: saved.height,
      bytes: finalBytes,
    };
  } finally {
    renderedRef?.release();
    context.release();
  }
}

/**
 * Uploads an image directly to Cloudinary using a restricted UNSIGNED upload preset.
 * Never requires or exposes a Cloudinary API secret in the client app.
 */
export function uploadImageToCloudinary(
  imageUri: string,
  options: {
    onProgress?: UploadProgressCallback;
    fileName?: string;
  } = {}
): Promise<CloudinaryUploadResult> {
  if (!isCloudinaryConfigured()) {
    const missing = getMissingCloudinaryEnvKeys().join(', ');
    return Promise.reject(
      new Error(`Cloudinary is not configured in .env. Missing: ${missing}`)
    );
  }

  const { cloudName, uploadPreset } = envConfig.cloudinary;
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && options.onProgress) {
        const ratio = Math.min(0.98, Math.max(0, event.loaded / event.total));
        options.onProgress(ratio);
      }
    };

    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && payload.secure_url) {
          options.onProgress?.(1);
          resolve({
            secureUrl: String(payload.secure_url),
            publicId: String(payload.public_id ?? ''),
            width: Number(payload.width ?? 0),
            height: Number(payload.height ?? 0),
            bytes: Number(payload.bytes ?? 0),
          });
          return;
        }

        const cloudMessage =
          payload?.error?.message ||
          `Cloudinary upload failed with HTTP status ${xhr.status}.`;
        reject(new Error(cloudMessage));
      } catch {
        reject(new Error('Unexpected response from Cloudinary upload service.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading image to Cloudinary. Please retry.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Image upload timed out. Check your connection and retry.'));
    };

    xhr.timeout = 45000;

    const formData = new FormData();
    const safeName = options.fileName ?? `hype_${Date.now()}.jpg`;
    formData.append('file', {
      uri: imageUri,
      type: 'image/jpeg',
      name: safeName,
    } as unknown as Blob);
    formData.append('upload_preset', uploadPreset);

    xhr.send(formData);
  });
}
