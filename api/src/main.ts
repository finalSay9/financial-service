import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true }) // rawBody: webhook signatures are computed over the exact bytes;

  app.setGlobalPrefix('api'); // matches the Vite proxy for /api

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip unknown fields
      forbidNonWhitelisted: true, // ...and reject requests that send them (e.g. role on register)
      transform: true,
    }),
  );

  app.enableCors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','),
    credentials: true,
  });

  // Only behind a real proxy; otherwise clients could spoof X-Forwarded-For.
  if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

  if (process.env.NODE_ENV !== 'production') {
    const doc = new DocumentBuilder().setTitle('Reloan API').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
