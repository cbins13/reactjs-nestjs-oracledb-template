import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { databaseConfig } from './config/database.config';
import { UsersModule } from './users/users.module';
import { RolesModule } from './roles/roles.module';
import { ModuleCategoriesModule } from './module-categories/module-categories.module';
import { SysModulesModule } from './sys-modules/sys-modules.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseConfig }),
    UsersModule,
    RolesModule,
    ModuleCategoriesModule,
    SysModulesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
