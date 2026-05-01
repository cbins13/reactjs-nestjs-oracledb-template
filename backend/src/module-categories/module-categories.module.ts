import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ModuleCategoriesService } from './module-categories.service';
import { ModuleCategoriesController } from './module-categories.controller';
import { ModuleCategory } from './entities/module-category.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ModuleCategory])],
  controllers: [ModuleCategoriesController],
  providers: [ModuleCategoriesService],
  exports: [ModuleCategoriesService],
})
export class ModuleCategoriesModule {}
