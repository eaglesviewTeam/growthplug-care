/** API paths for attachments on a record: uploaded files, files connected from Evidence Management, and web links. */
export const ATTACHMENT_ENDPOINTS = {
  list: '/evidence/attachments',
  link: '/evidence/attachments/link',
  unlink: '/evidence/attachments/unlink',
  urls: '/evidence/attachments/urls',
  url: (id: string) => `/evidence/attachments/urls/${id}`,
  trail: '/audit-trail',
} as const;
