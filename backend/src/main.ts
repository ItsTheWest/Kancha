import 'reflect-metadata';
import { json, urlencoded } from 'express';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Un salto de proxy de confianza (el BFF de Next): `req.ip` sale de X-Forwarded-For.
  app.set('trust proxy', 1);
  // Permitir payloads de hasta 10MB para escudos y logos procesados
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ limit: '10mb', extended: true }));
  // whitelist + forbidNonWhitelisted evitan el mass-assignment (campos no declarados).
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');
  console.log(`[api] escuchando en el puerto ${port}`);
}

bootstrap();
