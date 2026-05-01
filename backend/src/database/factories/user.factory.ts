import { setSeederFactory } from 'typeorm-extension';
import { User } from '../../users/entities/user.entity';

export const UserFactory = setSeederFactory(User, (faker) => {
  const user = new User();
  // faker.internet.username() guarantees no spaces or special chars
  user.username = faker.internet.username().toLowerCase();
  // Placeholder hash — replace with bcrypt in production auth logic
  user.password = '$2b$10$placeholder.hash.for.seeded.user.data.only';
  user.displayname = faker.person.fullName();
  user.userstatus = 'ACTIVE';
  user.archived = 0;
  return user;
});
