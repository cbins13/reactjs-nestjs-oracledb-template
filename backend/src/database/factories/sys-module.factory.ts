import { setSeederFactory } from 'typeorm-extension';
import { SysModule } from '../../sys-modules/entities/sys-module.entity';

// moduleCategoryId must be provided as an override when calling factory.save() or factory.make():
//   factory.save({ moduleCategoryId: someId })
export const SysModuleFactory = setSeederFactory(SysModule, (faker) => {
  const mod = new SysModule();
  mod.code = faker.string.alphanumeric({ length: { min: 4, max: 10 } }).toUpperCase();
  mod.name = faker.commerce.productName();
  mod.route = `/${faker.lorem.word().toLowerCase()}`;
  mod.status = 'ACTIVE';
  return mod;
});
