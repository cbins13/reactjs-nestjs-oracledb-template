import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { User } from '../../users/entities/user.entity';

// Seeds 5 fake users using the UserFactory.
// Idempotency check skipped for factory-generated rows — re-running adds more users.
// For deterministic seeding (e.g. a fixed admin account), use explicit inserts.
export class UserSeeder implements Seeder {
  async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    const factory = factoryManager.get(User);
    await factory.saveMany(5);
  }
}
