---
name: api
description: "Use when changing apps/api or libs/db: NestJS modules, permission checks, tenancy scoping, auth, compliance workflow, migrations."
---

# Layering

Controller (guards and decorators only) → Service (all logic) → PrismaService. DTOs in `dto/`, mappers in `helpers/`, constants in `constants/`.

Global guard order (app.module.ts): throttle → JWT → account type → permission. A route with no `@RequirePermission` is open to any signed-in user of the right account type, so add one.

# Access model

`AccessService.resolve()` builds `{ organisation: keys[], homes: { [homeId]: keys[] }, allHomeIds }` per request from role assignments (organisation, region or care-home scope; read-only keeps only `:view`; expired delegations are ignored). Helpers `hasPermission` and `homeScopeFor` live in `libs/shared-types` and are shared with the UI.

Privilege escalation rules (UsersService.authoriseAssignment, RolesService.assertCanGrant): region and organisation scope need organisation-wide `user:assign`; you can only grant permissions you hold in that scope; the last Organisation Administrator cannot be removed or deactivated.

# Compliance workflow

requirement → assignment per home (status, owner, next review) → review submitted (PENDING, assignment UNDER_REVIEW) → approved by a different person (status set, next date and task created) or returned (status restored, task for reviewer). COMPLIANT needs evidence when the requirement asks for it. The daily sweep (`@Cron` and `POST /cron/compliance-sweep` with `x-cron-secret`) raises tasks, reminds and escalates.

# Auth

Sessions are DB rows checked on every request (revocation is immediate). Lockout after 5 failures. MFA seed is AES-GCM encrypted with `ENCRYPTION_SECRET`. Invitation and reset tokens are single-use and stored as SHA-256.

# Migrations

Edit `schema.prisma`, then generate SQL with `prisma migrate diff --from-schema-datasource … --to-schema-datamodel … --script`, strip CLI banner lines, review, commit under a timestamped folder, apply with `npm run migration:run`.

# Audits

Templates (`AuditTemplate` → sections → questions) are editable only while DRAFT; publishing freezes them and retires the previous version, and a change means `new-version`. Scheduling creates one `Audit` per care home. Answers are scored on save with `scoreAnswer` (`audits/helpers/audit-scoring.helper.ts`, unit-tested): fixed types score 1/0, choices use option scores, "not applicable" drops out, unscored types only capture data. `computeAuditScore` weights them; any failed critical question fails the audit whatever the score. Submit validates required answers, comments on shortfalls and evidence, then generates `AuditFinding` rows and asks someone other than the auditor to approve. Approval schedules the next audit when the frequency recurs. Auditors see only audits assigned to them (or homes where they hold `audit:view`).

## Corrective actions (`apps/api/src/actions`)
- Statuses: OPEN, ASSIGNED, IN_PROGRESS, SUBMITTED, VERIFIED, CLOSED, REJECTED, CANCELLED, REOPENED. Overdue is derived from the due date (only while work is still to be done), never stored.
- Verification needs someone other than the owner; `verify` with `close: true` also closes when the verifier holds `correctiveAction:close`.
- Visibility: `view` shows every action in a home; everyone else sees only actions they own or manage. Staff roles hold only `submit`, so the read routes carry no `@RequirePermission` and the service filters.
- `ActionRaisingService` raises actions on audit approval and compliance review approval (de-duplicated by source). Owners get a `CORRECTIVE_ACTION` task; the daily sweep reminds and escalates, including unowned actions.
- Evidence links with `linkedEntityType: 'CorrectiveAction'`.

## Audit question types and report
- RATING_SCALE (1 to 5, scored (n-1)/4) and SIGNATURE (PNG data URL, max 60,000 characters, unscored). Conditions are stored as `visibleWhenQuestionId` + `visibleWhenValue`; the template DTO uses `visibleWhenPosition` (1-based position in the template) which must point at an earlier question. `visibleQuestionIds` (shared-types) decides what was asked; hidden questions are not required, scored or raised as findings, and their answers are deleted on submit.
- `GET /audits/:id/report` returns a PDF (pdfkit) for submitted or approved audits.
