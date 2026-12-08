---
name: tenant
description: "Use when changing apps/tenant (organisation console) or apps/admin: Next.js static export pages, stores, forms, shared UI."
---

- Static export with `trailingSlash`: no dynamic route segments. Detail pages use `?id=` (see `compliance/detail`). Wrap `useSearchParams` in `Suspense`.
- Pages are client components that load through `services` (`lib/api.ts`). 4xx messages are shown; 5xx become a generic message. Never render `error.message` in boundaries.
- Auth: `store/auth.store.ts` (token in localStorage, guarded). Home context: `store/care-home.store.ts`. Gate UI with `usePermission(key, careHomeId?)`; the API remains the real gate.
- Forms use `lib/validation.ts` and the field components from `shared-ui`; errors appear inline with `role="alert"`.
- Navigation is `constants/nav.ts`: each section is one sidebar entry and its items are the tabs across the top of the page (`SectionTabs`). Add a page by adding an item to its section; use short labels. Give items a `group` so related pages become one child of the section in the sidebar (click the section to open or close its children), with the group's pages nested beneath it; such a section has no top tab row. Keep a section to three children. Help is `NAV_HELP_ITEM` ("Soon"). A section with a `menu` (Governance, `constants/section-menus.ts`) opens in the sidebar to show that grouped list, with nested lines under a heading such as CQC Compliance, instead of a tab row; `SidebarSectionMenu` renders it and lines are gated by the section's item paths.
- Users are 30–50 and non-technical: plain sentences, no jargon, big targets, status always shown as text as well as colour.
- Check changed screens at 320, 768 and 1280px.
