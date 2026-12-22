import './config/oracle-thick';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

// Required by webpack HMR — tells TypeScript that module.hot exists at runtime
declare const module: any;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const production = process.env.NODE_ENV === 'production';

  // ── Proxy ─────────────────────────────────────────────────
  // nginx and the Next.js server reach the API over loopback and send the
  // browser's address in X-Forwarded-For. Trusting loopback only makes
  // req.ip (audit log, sign-in throttling) the real client address while
  // ignoring the header from anyone else.
  app.set('trust proxy', 'loopback');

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
  // Development only: production serves no API documentation.
  if (!production) setupSwagger(app);

  // ── Listen ────────────────────────────────────────────────
  // Production binds to loopback so the API is reachable only through nginx
  // and Next.js on the same host. Set BACKEND_HOST to override.
  const port = process.env.BACKEND_PORT ?? process.env.PORT ?? 3000;
  const host = process.env.BACKEND_HOST?.trim() || (production ? '127.0.0.1' : undefined);
  if (host) await app.listen(port, host);
  else await app.listen(port);

  const shownHost = host ?? 'localhost';
  console.log(`Application running at : http://${shownHost}:${port}`);
  if (!production) console.log(`Swagger UI available at: http://${shownHost}:${port}/docs`);

  // ── Webpack HMR ───────────────────────────────────────────
  // Accepts the updated module and disposes the old app instance
  // cleanly before the new one takes over. No-op outside of
  // webpack --watch (e.g. in production builds).
  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(() => app.close());
  }
}

function setupSwagger(app: NestExpressApplication) {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Next.js · NestJS · Oracle API')
    .setDescription(
      'REST API documentation for the NestJS + Oracle development stack.\n\n' +
        '**Areas:** Auth · Users · Roles · Audits\n\n' +
        'Sign in with `POST /auth/login`, then click **Authorize** and paste the access token to call protected routes. ' +
        'Some routes also need a permission (for example `users.manage` or `audits.view`); a missing one returns 403.',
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
    .addTag('auth', 'Sign in, token refresh, sign out and the current identity')
    .addTag('users', 'User accounts (requires users.manage)')
    .addTag('roles', 'Roles, permissions and role assignment (requires roles.manage)')
    .addTag('audits', 'Audit log of sign-ins and user changes (requires audits.view)')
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
}

bootstrap();
