export interface CloudinaryTransformOptions {
  width?: number;
  height?: number;
  crop?: 'fill' | 'limit' | 'fit' | 'thumb';
  gravity?: 'face' | 'auto';
  quality?: 'auto' | 'auto:good' | 'auto:eco';
}

/**
 * Injects Cloudinary delivery optimization parameters (`f_auto,q_auto,...`) into
 * `res.cloudinary.com/.../image/upload/...` URLs to keep bandwidth low on the free tier.
 */
export function getOptimizedImageUrl(
  url: string | null | undefined,
  options: CloudinaryTransformOptions = {}
): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }

  const parts = url.split('/image/upload/');
  if (parts.length !== 2) return url;

  const [prefix, rest] = parts;
  // Avoid double-transforming if transformations were already injected
  if (/^(f_auto|q_auto|w_\d+|c_)/.test(rest)) {
    return url;
  }

  const transforms: string[] = [
    'f_auto',
    `q_${options.quality ?? 'auto:good'}`,
  ];

  if (options.width) transforms.push(`w_${Math.round(options.width)}`);
  if (options.height) transforms.push(`h_${Math.round(options.height)}`);
  if (options.crop) transforms.push(`c_${options.crop}`);
  if (options.gravity) transforms.push(`g_${options.gravity}`);

  return `${prefix}/image/upload/${transforms.join(',')}/${rest}`;
}
