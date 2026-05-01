import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { ModuleCategory } from '../../module-categories/entities/module-category.entity';
import { SysModule } from '../../sys-modules/entities/sys-module.entity';

// Seeds the baseline MODULE rows linked to their categories.
// Depends on ModuleCategorySeeder having run first.
export class SysModuleSeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    const categoryRepo = dataSource.getRepository(ModuleCategory);
    const moduleRepo = dataSource.getRepository(SysModule);

    const adminCat = await categoryRepo.findOne({ where: { code: 'ADMIN' } });
    const userMgtCat = await categoryRepo.findOne({ where: { code: 'USER_MGT' } });
    const systemCat = await categoryRepo.findOne({ where: { code: 'SYSTEM' } });

    if (!adminCat || !userMgtCat || !systemCat) {
      throw new Error(
        'SysModuleSeeder: required ModuleCategory rows are missing. Run ModuleCategorySeeder first.',
      );
    }

    const modules: Partial<SysModule>[] = [
      {
        code: 'DASHBOARD',
        name: 'Dashboard',
        route: '/dashboard',
        status: 'ACTIVE',
        moduleCategoryId: adminCat.id,
      },
      {
        code: 'USER_LIST',
        name: 'Users',
        route: '/users',
        status: 'ACTIVE',
        moduleCategoryId: userMgtCat.id,
      },
      {
        code: 'ROLE_LIST',
        name: 'Roles',
        route: '/roles',
        status: 'ACTIVE',
        moduleCategoryId: userMgtCat.id,
      },
      {
        code: 'MOD_CATEGORY',
        name: 'Module Categories',
        route: '/module-categories',
        status: 'ACTIVE',
        moduleCategoryId: systemCat.id,
      },
      {
        code: 'SYS_MODULES',
        name: 'System Modules',
        route: '/sys-modules',
        status: 'ACTIVE',
        moduleCategoryId: systemCat.id,
      },
    ];

    for (const mod of modules) {
      const exists = await moduleRepo.findOne({ where: { code: mod.code } });
      if (!exists) {
        await moduleRepo.save(moduleRepo.create(mod));
      }
    }
  }
}
