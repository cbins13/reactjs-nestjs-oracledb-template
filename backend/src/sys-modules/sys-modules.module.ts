import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysModulesService } from './sys-modules.service';
import { SysModulesController } from './sys-modules.controller';
import { SysModule } from './entities/sys-module.entity';
import { RoleModule } from './entities/role-module.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SysModule, RoleModule])],
  controllers: [SysModulesController],
  providers: [SysModulesService],
  exports: [SysModulesService],
})
export class SysModulesModule {}
