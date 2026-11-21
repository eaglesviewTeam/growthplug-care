---
name: shared
description: "Rules for all code in GrowthPlug Care: file size, comments, naming, security, testing."
---

- Under 800 lines per file; split by responsibility.
- Comments: at most four lines, only for a non-obvious reason.
- Types and constants in their own files; full names, no abbreviations.
- Security: validate every DTO (`whitelist`, `forbidNonWhitelisted`); never log tokens or personal data; uploads are type-checked, stored outside any public path and streamed after a permission check with `nosniff` and `attachment`.
- Tests: pure logic gets unit tests (`*.spec.ts`); workflow changes get an HTTP smoke check against a local database.
