---
name: project-guide
description: "Start here for any task in GrowthPlug Care (Nx monorepo: apps/api NestJS, apps/tenant and apps/admin Next.js, libs/*). Repo map, commands, non-negotiable rules."
---

# Repository map

```text
apps/api      NestJS 11, /api/v1, port 4100
apps/tenant   Next.js 15 static export, organisation console, port 3100
apps/admin    Next.js 15 static export, platform console, port 3101
libs/db             Prisma schema, hand-written migrations, PrismaService (soft delete)
libs/shared-types   cross-app types, permission catalogue, system roles
libs/shared-services  API client, endpoint registry, service factories
libs/shared-ui      design tokens, components, usePaginatedList
libs/shared-utils   TOTP, token hashing, secret encryption, review scheduling (api only)
```

# Non-negotiables

1. Every organisation-owned row has `organisationId`; query through `scopeToOrganisation()`. Narrow lists to the user's homes with `AccessService.homeFilter/scope`.
2. Authorisation is server-side. Controllers declare `@RequirePermission(resource, action[, 'organisation'])`; services then call `AccessService.assertHome` for the specific home. Use scope `'organisation'` for anything that affects everyone (roles, regions, organisation settings).
3. Routes are authenticated by default; `@Public()` needs a stated reason. Platform routes use `@AccountType('admin')`.
4. Migrations are hand-written SQL in `libs/db/src/prisma/migrations`; never `prisma migrate dev`.
5. Types, constants and DTOs live in their own files (`interfaces/`, `constants/`, `dto/`), never inline in services or components.
6. Spell names out in full (`careHome`, not `ch`; `organisation`, not `org`).
7. Every list is server-paginated with search and filters (`usePaginatedList`, `ListToolbar`, `Paginator`).
8. Endpoint paths come from `libs/shared-services/src/lib/api-endpoints.ts`. No `axios`, no hardcoded hex colours (use tokens).
9. No file over 800 lines. Responsive from 320px with no sideways scroll; keep tap targets at least 44px.
10. Notifications must never carry sensitive case detail; they link to a permission-checked page.
11. Never commit secrets; never deploy or migrate shared databases without approval.

# Adding a module

1. Add models + a hand-written migration; add resource and actions to `RESOURCE_ACTIONS`; grant them in `system-roles.constants.ts`.
2. API: module with controller (thin) → service. Reuse `ReferenceService`, `TasksService`, `NotificationsService`, `EvidenceService`, `ActivityService`, `AuditService`. Do not rebuild these.
3. Shared types, endpoints, service factory, then pages. Move its nav item from "Soon" to a real `href` in `apps/tenant/src/constants/nav.ts`.
4. Tests for the logic, then run the validation commands.

# Commands

```bash
npm run typecheck && npx nx run-many -t test
npm run build && npm run tenant:build && npm run admin:build
npm run db:reset                 # wipe, migrate and re-seed (asks first unless local)
```
