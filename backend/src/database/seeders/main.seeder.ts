import 'reflect-metadata';
import { runSeeders } from 'typeorm-extension';
import { AppDataSource } from '../../config/data-source';
import { UserFactory } from '../factories/user.factory';
import { UserSeeder } from './user.seeder';

// Entry point when running: npm run seed:run
async function main() {
  await AppDataSource.initialize();

  await runSeeders(AppDataSource, {
    factories: [UserFactory],
    seeds: [UserSeeder],
  });

  await AppDataSource.destroy();
  console.log('Seeding complete.');
}

main().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
