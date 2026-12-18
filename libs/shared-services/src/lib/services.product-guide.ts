import type { ProductGuideBlock, ProductGuideImageView, ProductGuideMedia, ProductGuideSectionTextView } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { PRODUCT_GUIDE_ENDPOINTS as E } from './api-endpoints.product-guide';

/** Typed calls for the Product Guide. The write calls only work for a platform admin's token. */
export function createProductGuideServices(api: ApiClient) {
  return {
    media: () => api.get<ProductGuideMedia>(E.media),
    image: (id: string) => api.download(E.image(id)),
    addImage: (form: FormData) => api.upload<ProductGuideImageView>(E.adminImages, form),
    updateImage: (id: string, data: { caption?: string; sortOrder?: number }) => api.patch<ProductGuideImageView>(E.adminImage(id), data),
    removeImage: (id: string) => api.delete(E.adminImage(id)),
    saveSection: (guideKey: string, sectionId: string, data: { title: string; summary: string; blocks: ProductGuideBlock[] }) => api.put<ProductGuideSectionTextView>(E.adminSection(guideKey, sectionId), data),
    resetSection: (guideKey: string, sectionId: string) => api.delete(E.adminSection(guideKey, sectionId)),
  };
}
