import '../config/load-env';
import * as bcrypt from 'bcrypt';
import { GUARD_NAME, USER_MODEL_TYPE } from '../access-control/access-control.constants';
import { ModelHasRole } from '../access-control/entities/model-has-role.entity';
import { Role } from '../access-control/entities/role.entity';
import { Employee } from '../employees/employee.entity';
import { DEFAULT_ORGANIZATION_ID } from '../organizations/organization.constants';
import { User } from '../users/entities/user.entity';

// Example accounts for the Employee records page: username, name, role.
const ACCOUNTS = [
  ['employee.viewer', 'Employee Viewer', 'employee-viewer'],
  ['employee.admin', 'Employee Admin', 'employee-admin'],
] as const;

// Made-up records, added only when the table is empty.
const EMPLOYEES: Array<Pick<Employee, 'employeeNo' | 'name' | 'department' | 'status' | 'hiredOn'>> = [
  { employeeNo: 'E-0001', name: 'Maria Santos', department: 'Finance', status: 'ACTIVE', hiredOn: '2021-03-15' },
  { employeeNo: 'E-0002', name: 'Daniel Reyes', department: 'Engineering', status: 'ACTIVE', hiredOn: '2022-07-01' },
  { employeeNo: 'E-0003', name: 'Aisha Khan', department: 'Human Resources', status: 'ACTIVE', hiredOn: '2020-11-09' },
  { employeeNo: 'E-0004', name: 'Tom Becker', department: 'Engineering', status: 'INACTIVE', hiredOn: '2019-01-21' },
  { employeeNo: 'E-0005', name: 'Grace Lim', department: null, status: 'ACTIVE', hiredOn: '2024-05-06' },
];

/** npm run seed:employees. Safe to run again: existing accounts and records are left alone. */
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Example accounts are not for production.');
  const password = process.env.DATABASE_SEED_PASSWORD;
  if (!password || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set DATABASE_SEED_PASSWORD in .env to a password of 1 to 72 UTF-8 bytes.');
  }

  const { AppDataSource } = await import('../config/data-source');
  AppDataSource.setOptions({ logger: 'simple-console', logging: false });
  await AppDataSource.initialize();
  try {
    await AppDataSource.transaction(async (manager) => {
      for (const [username, displayname, roleName] of ACCOUNTS) {
        const role = await manager.findOneBy(Role, { name: roleName, guardName: GUARD_NAME });
        if (!role) throw new Error(`Role "${roleName}" not found. Run npm run migration:run first.`);
        if (await manager.existsBy(User, { username })) {
          console.log(`${username}: already exists, left unchanged`);
          continue;
        }
        const user = await manager.save(
          manager.create(User, { username, displayname, password: await bcrypt.hash(password, 10), userstatus: 'ACTIVE', archived: 0 }),
        );
        await manager.insert(ModelHasRole, { roleId: role.id, modelType: USER_MODEL_TYPE, modelId: user.id });
        console.log(`${username}: created with the ${roleName} role`);
      }

      if ((await manager.count(Employee)) > 0) {
        console.log('Employees: table is not empty, left unchanged');
      } else {
        await manager.save(EMPLOYEES.map((e) => manager.create(Employee, { ...e, organizationId: DEFAULT_ORGANIZATION_ID })));
        console.log(`Employees: added ${EMPLOYEES.length} example records`);
      }
    });
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Employee seeding failed.');
  process.exitCode = 1;
});
