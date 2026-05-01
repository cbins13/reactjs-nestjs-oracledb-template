import 'reflect-metadata';
import { runSeeder, runSeeders } from 'typeorm-extension';
import { AppDataSource } from '../../config/data-source';
import { ModuleCategoryFactory } from '../factories/module-category.factory';
import { RoleFactory } from '../factories/role.factory';
import { SysModuleFactory } from '../factories/sys-module.factory';
import { UserFactory } from '../factories/user.factory';
import { ModuleCategorySeeder } from './module-category.seeder';
import { RoleSeeder } from './role.seeder';
import { SysModuleSeeder } from './sys-module.seeder';
import { UserSeeder } from './user.seeder';

// Entry point when running: npm run seed:run
// Seeders run in FK-safe order:
//   ModuleCategory → SysModule (needs category IDs)
//   Role → (UserRole/RoleModule populated separately by business logic)
//   User (independent, uses factory)
async function main() {
  await AppDataSource.initialize();

  await runSeeders(AppDataSource, {
    // Factories must be registered so SeederFactoryManager can resolve them
    factories: [ModuleCategoryFactory, RoleFactory, SysModuleFactory, UserFactory],
    // Seeders run in the order listed
    seeds: [ModuleCategorySeeder, RoleSeeder, SysModuleSeeder, UserSeeder],
  });

  await AppDataSource.destroy();
  console.log('Seeding complete.');
}

main().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
