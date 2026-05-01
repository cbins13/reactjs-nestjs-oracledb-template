import { setSeederFactory } from 'typeorm-extension';
import { ModuleCategory } from '../../module-categories/entities/module-category.entity';

export const ModuleCategoryFactory = setSeederFactory(
  ModuleCategory,
  (faker) => {
    const category = new ModuleCategory();
    category.code = faker.string.alphanumeric({ length: { min: 4, max: 8 } }).toUpperCase();
    category.name = faker.commerce.department();
    category.sortOrder = faker.number.int({ min: 1, max: 100 });
    category.status = 'ACTIVE';
    return category;
  },
);
