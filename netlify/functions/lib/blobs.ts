import { getStore } from '@netlify/blobs';

export const PRODUCT_IMAGES_STORE = 'product-images';

export function getProductImagesStore() {
  return getStore({ name: PRODUCT_IMAGES_STORE, consistency: 'strong' });
}

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function extensionForMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    default:
      return 'bin';
  }
}
