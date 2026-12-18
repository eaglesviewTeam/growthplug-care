/** The Product Guide's screenshots and edited wording. Reading is open to any signed-in account; changing is for platform admins. */
export const PRODUCT_GUIDE_ENDPOINTS = {
  media: '/guides/media',
  image: (id: string) => `/guides/images/${id}`,
  adminImages: '/admin/guides/images',
  adminImage: (id: string) => `/admin/guides/images/${id}`,
  adminSection: (guideKey: string, sectionId: string) => `/admin/guides/sections/${guideKey}/${sectionId}`,
};
