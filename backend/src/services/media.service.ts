import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

const cloudinaryEnabled = Boolean(env.CLOUDINARY_CLOUD_NAME);

if (cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY || undefined,
    api_secret: env.CLOUDINARY_API_SECRET || undefined,
    secure: true,
  });
}

/**
 * Resolve the public URL for a media item. When a Cloudinary public ID is stored and
 * Cloudinary is configured, an optimised delivery URL (auto format + quality) is built.
 */
export function resolveMediaUrl(
  url: string,
  publicId?: string | null,
  opts: { type?: 'IMAGE' | 'VIDEO'; width?: number } = {},
): string {
  if (publicId && cloudinaryEnabled) {
    return cloudinary.url(publicId, {
      resource_type: opts.type === 'VIDEO' ? 'video' : 'image',
      fetch_format: 'auto',
      quality: 'auto',
      ...(opts.width ? { width: opts.width, crop: 'limit' } : {}),
    });
  }
  return url;
}

export const isCloudinaryEnabled = () => cloudinaryEnabled;
