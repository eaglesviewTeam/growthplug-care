import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from '../../../src/app.module';
import { PrismaExceptionFilter } from '../../../src/common/filters/prisma.filter';
import { RouteNotFoundFilter } from '../../../src/common/filters/route-not-found.filter';

export interface TestApp {
  app: INestApplication;
  baseUrl: string;
  close: () => Promise<void>;
}

/** Boots the real application the way main.ts does, on a free port. */
export async function createTestApp(): Promise<TestApp> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error'] });
  app.use(helmet());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter(), new RouteNotFoundFilter());
  app.setGlobalPrefix('api/v1');
  // The rate limiter counts per address; the client below rotates addresses so a long run is not throttled.
  app.set('trust proxy', true);
  await app.listen(0, '127.0.0.1');
  const address = app.getHttpServer().address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return { app, baseUrl: `http://127.0.0.1:${port}/api/v1`, close: () => app.close() };
}
