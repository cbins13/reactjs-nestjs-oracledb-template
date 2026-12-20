import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditsModule } from '../audits/audits.module';
import { User } from '../users/entities/user.entity';
import { AccessControlService } from './access-control.service';
import { ModelHasPermission } from './entities/model-has-permission.entity';
import { ModelHasRole } from './entities/model-has-role.entity';
import { Permission } from './entities/permission.entity';
import { RoleHasPermission } from './entities/role-has-permission.entity';
import { Role } from './entities/role.entity';
import { PermissionsController, RolesController, UserRolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Permission, Role, ModelHasPermission, ModelHasRole, RoleHasPermission, User]),
    AuditsModule,
  ],
  controllers: [RolesController, PermissionsController, UserRolesController],
  providers: [AccessControlService, RolesService],
  exports: [AccessControlService, RolesService],
})
export class AccessControlModule {}
