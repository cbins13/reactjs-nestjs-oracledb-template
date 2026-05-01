import { setSeederFactory } from 'typeorm-extension';
import * as bcrypt from 'bcrypt';
import { User } from '../../users/entities/user.entity';

export const UserFactory = setSeederFactory(User, (faker) => {
  const user = new User();
  user.username = faker.internet.username().toLowerCase();
  user.password = bcrypt.hashSync('Password1!', 10);
  user.displayname = faker.person.fullName();
  user.userstatus = 'ACTIVE';
  user.archived = 0;
  return user;
});
