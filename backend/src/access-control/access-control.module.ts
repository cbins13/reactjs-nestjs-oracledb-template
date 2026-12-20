import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessControlService } from './access-control.service';
import { ModelHasPermission } from './entities/model-has-permission.entity';
import { ModelHasRole } from './entities/model-has-role.entity';
import { Permission } from './entities/permission.entity';
import { RoleHasPermission } from './entities/role-has-permission.entity';
import { Role } from './entities/role.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Permission, Role, ModelHasPermission, ModelHasRole, RoleHasPermission])],
  providers: [AccessControlService],
  exports: [AccessControlService],
})
export class AccessControlModule {}
