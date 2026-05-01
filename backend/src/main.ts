import './config/oracle-thick';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

// Required by webpack HMR — tells TypeScript that module.hot exists at runtime
declare const module: any;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  // ── Validation ────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // ── CORS ──────────────────────────────────────────────────
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // ── Swagger ───────────────────────────────────────────────
  const swaggerConfig = new DocumentBuilder()
    .setTitle('React · NestJS · Oracle API')
    .setDescription(
      'REST API documentation for the React + NestJS + Oracle XE development stack.\n\n' +
        '**Entities:** Users · Roles · System Modules · Module Categories\n\n' +
        'Click **Authorize** and paste a Bearer JWT to access protected routes.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT access token',
      },
      'access-token',
    )
    .addTag('health', 'Application liveness check')
    .addTag('users', 'User accounts and profile management')
    .addTag('roles', 'Role definitions and user-role assignments')
    .addTag('module-categories', 'Navigation module categories')
    .addTag('sys-modules', 'System / navigation modules and role-module permissions')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
      docExpansion: 'none',
      filter: true,
    },
    customSiteTitle: 'NestJS Oracle API Docs',
  });

  // ── Listen ────────────────────────────────────────────────
  const port = process.env.BACKEND_PORT ?? process.env.PORT ?? 3000;
  await app.listen(port);

  console.log(`Application running at : http://localhost:${port}`);
  console.log(`Swagger UI available at: http://localhost:${port}/docs`);

  // ── Webpack HMR ───────────────────────────────────────────
  // Accepts the updated module and disposes the old app instance
  // cleanly before the new one takes over. No-op outside of
  // webpack --watch (e.g. in production builds).
  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(() => app.close());
  }
}

bootstrap();
