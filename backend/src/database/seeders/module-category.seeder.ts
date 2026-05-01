import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { ModuleCategory } from '../../module-categories/entities/module-category.entity';

// Seeds the baseline MODULE_CATEGORY rows.
// Must run before SysModuleSeeder because sys-modules reference a category FK.
export class ModuleCategorySeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    const repo = dataSource.getRepository(ModuleCategory);

    const categories: Partial<ModuleCategory>[] = [
      { code: 'ADMIN', name: 'Administration', sortOrder: 1, status: 'ACTIVE' },
      { code: 'USER_MGT', name: 'User Management', sortOrder: 2, status: 'ACTIVE' },
      { code: 'SYSTEM', name: 'System', sortOrder: 3, status: 'ACTIVE' },
    ];

    for (const cat of categories) {
      const exists = await repo.findOne({ where: { code: cat.code } });
      if (!exists) {
        await repo.save(repo.create(cat));
      }
    }
  }
}
