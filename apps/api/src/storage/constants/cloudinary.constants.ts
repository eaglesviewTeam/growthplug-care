/** Files are stored as raw, authenticated assets: never reachable without a signed link we generate. */
export const CLOUDINARY_RESOURCE_TYPE = 'raw';
export const CLOUDINARY_DELIVERY_TYPE = 'authenticated';
/** A signed link only has to live long enough to be streamed straight back out. */
export const CLOUDINARY_LINK_LIFETIME_SECONDS = 60;
/** Everything lives under this folder, then <organisationId>/<year>. Override with CLOUDINARY_FOLDER. */
export const CLOUDINARY_DEFAULT_ROOT_FOLDER = 'growthplug-care';
