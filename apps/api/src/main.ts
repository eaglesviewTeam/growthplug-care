import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { corsConfig } from './common/config/cors.config';
import { PrismaExceptionFilter } from './common/filters/prisma.filter';
import { RouteNotFoundFilter } from './common/filters/route-not-found.filter';

const logger = new Logger('Bootstrap');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.enableCors(corsConfig);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter(), new RouteNotFoundFilter());
  app.setGlobalPrefix('api/v1');

  const port = Number(process.env.PORT) || 4100;
  await app.listen(port, '0.0.0.0');

  const server = app.getHttpServer();
  server.keepAliveTimeout = 120_000;
  server.headersTimeout = 121_000;
  logger.log(`GrowthPlug Care API running on http://0.0.0.0:${port}/api/v1`);
}

bootstrap().catch((error) => {
  logger.error(`Fatal error during bootstrap: ${error?.message ?? error}`);
  process.exit(1);
});
