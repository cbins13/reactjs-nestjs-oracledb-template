import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { databaseConfig } from './config/database.config';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { AccessControlModule } from './access-control/access-control.module';
import { PermissionsGuard } from './access-control/guards/permissions.guard';
import { SettingsModule } from './settings/settings.module';
import { AuditsModule } from './audits/audits.module';
import { UsersModule } from './users/users.module';
import { EmployeesModule } from './employees/employees.module';
import { HealthServicesUnitModule } from './health-services-unit/health-services-unit.module';
import { GuidanceModule } from './guidance/guidance.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    TypeOrmModule.forRootAsync({ useFactory: databaseConfig }),
    DatabaseModule,
    UsersModule,
    EmployeesModule,
    HealthServicesUnitModule,
    GuidanceModule,
    AccessControlModule,
    SettingsModule,
    AuditsModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // Registered after JwtAuthGuard so request.user is populated.
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
