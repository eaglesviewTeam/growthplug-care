import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

/**
 * Origins come from CORS_ORIGIN (comma-separated). Never widen this to '*' —
 * the tenant console sends a bearer token on every request.
 */
const getAllowedOrigins = (): string[] => {
  const configured = process.env.CORS_ORIGIN;
  if (configured) {
    return configured.split(',').map((origin) => origin.trim()).filter(Boolean);
  }
  return ['http://localhost:3100', 'http://localhost:3101'];
};

export const corsConfig: CorsOptions = {
  origin: getAllowedOrigins(),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
};
