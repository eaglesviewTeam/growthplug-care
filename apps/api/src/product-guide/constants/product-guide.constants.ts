export const GUIDE_IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const GUIDE_IMAGE_MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const GUIDE_STORAGE_FOLDER = 'product-guide';
/** Guide and section ids are lower-case words joined by dashes, as written in the guides themselves. */
export const GUIDE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,59}$/;
