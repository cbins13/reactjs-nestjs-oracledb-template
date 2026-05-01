"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("./config/oracle-thick");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const app_module_1 = require("./app.module");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
    }));
    app.enableCors({
        origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
        credentials: true,
    });
    const swaggerConfig = new swagger_1.DocumentBuilder()
        .setTitle('React · NestJS · Oracle API')
        .setDescription('REST API documentation for the React + NestJS + Oracle XE development stack.\n\n' +
        '**Entities:** Users · Roles · System Modules · Module Categories\n\n' +
        'Click **Authorize** and paste a Bearer JWT to access protected routes.')
        .setVersion('1.0')
        .addBearerAuth({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT access token',
    }, 'access-token')
        .addTag('health', 'Application liveness check')
        .addTag('users', 'User accounts and profile management')
        .addTag('roles', 'Role definitions and user-role assignments')
        .addTag('module-categories', 'Navigation module categories')
        .addTag('sys-modules', 'System / navigation modules and role-module permissions')
        .build();
    const document = swagger_1.SwaggerModule.createDocument(app, swaggerConfig);
    swagger_1.SwaggerModule.setup('docs', app, document, {
        swaggerOptions: {
            persistAuthorization: true,
            tagsSorter: 'alpha',
            operationsSorter: 'alpha',
            docExpansion: 'none',
            filter: true,
        },
        customSiteTitle: 'NestJS Oracle API Docs',
    });
    const port = process.env.BACKEND_PORT ?? process.env.PORT ?? 3000;
    await app.listen(port);
    console.log(`Application running at : http://localhost:${port}`);
    console.log(`Swagger UI available at: http://localhost:${port}/docs`);
    if (module.hot) {
        module.hot.accept();
        module.hot.dispose(() => app.close());
    }
}
bootstrap();
//# sourceMappingURL=main.js.map