/**
 * Runs before any test file. The suite only ever talks to the scratch database named in E2E_DATABASE_URL,
 * so a shell that has the real DATABASE_URL set cannot be reached by accident.
 */
const url = process.env['E2E_DATABASE_URL'] ?? '';
if (!/@(localhost|127\.0\.0\.1)[:/].*growthplug_care_e2e/.test(url)) {
  throw new Error('E2E_DATABASE_URL must point at the local growthplug_care_e2e database. Run `npm run test:e2e`.');
}
process.env['DATABASE_URL'] = url;
process.env['DIRECT_URL'] = url;
process.env['NODE_ENV'] = 'test';
process.env['JWT_SECRET'] = 'e2e-jwt-secret-that-is-long-enough-for-hs256-signing';
process.env['ENCRYPTION_SECRET'] = 'e2e-encryption-secret-that-is-long-enough-for-aes';
process.env['API_BASE_URL'] = 'http://localhost:0/api/v1';
process.env['STORAGE_PROVIDER'] = 'local';
process.env['UPLOAD_DIR'] = 'tmp/e2e-uploads';
process.env['INTERNAL_CRON'] = 'false';
process.env['CRON_SECRET'] = 'e2e-cron-secret';
process.env['SMTP_HOST'] = '';
process.env['ANTHROPIC_API_KEY'] = '';
process.env['GEMINI_API_KEY'] = '';
