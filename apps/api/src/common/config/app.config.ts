import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port: parseInt(process.env.PORT || '4100', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  apiBaseUrl: process.env.API_BASE_URL,
  tenantUrl: process.env.TENANT_URL || 'http://localhost:3100',
  adminUrl: process.env.ADMIN_URL || 'http://localhost:3101',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
}));

/** Fail fast at boot rather than at the first request that needs the value. */
export function validateEnv(config: Record<string, any>) {
  const required = ['DATABASE_URL', 'JWT_SECRET', 'ENCRYPTION_SECRET', 'API_BASE_URL'];
  for (const key of required) {
    if (!config[key]) {
      throw new Error(`Environment validation failed: ${key} is missing`);
    }
  }
  return config;
}
