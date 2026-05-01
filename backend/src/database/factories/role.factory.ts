import { setSeederFactory } from 'typeorm-extension';
import { Role } from '../../roles/entities/role.entity';

export const RoleFactory = setSeederFactory(Role, (faker) => {
  const role = new Role();
  role.code = faker.string.alphanumeric({ length: { min: 4, max: 10 } }).toUpperCase();
  role.name = faker.person.jobTitle();
  role.status = 'ACTIVE';
  return role;
});
