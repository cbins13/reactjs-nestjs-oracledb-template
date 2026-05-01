import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { Role } from '../../roles/entities/role.entity';

// Seeds the baseline ROLE rows.
export class RoleSeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    const repo = dataSource.getRepository(Role);

    const roles: Partial<Role>[] = [
      { code: 'ADMIN', name: 'Administrator', status: 'ACTIVE' },
      { code: 'USER', name: 'Standard User', status: 'ACTIVE' },
      { code: 'VIEWER', name: 'Read-Only Viewer', status: 'ACTIVE' },
    ];

    for (const role of roles) {
      const exists = await repo.findOne({ where: { code: role.code } });
      if (!exists) {
        await repo.save(repo.create(role));
      }
    }
  }
}
