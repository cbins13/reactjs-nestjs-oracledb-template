import 'reflect-metadata';
import { ForbiddenException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { PERMISSIONS_KEY } from '../access-control/access-control.constants';
import { CreateEmployeeDto, UpdateEmployeeDto } from './employee.dto';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';

const employee = {
  id: 5, organizationId: 'org-a', employeeNo: 'E-0001', name: 'Maria Santos', department: 'Finance', status: 'INACTIVE', hiredOn: '2026-01-05',
};
const body = { employeeNo: 'E-0001', name: 'Maria Santos', status: 'ACTIVE', hiredOn: '2026-01-05' };

/** User 1 is in org-a (which owns the employee); user 2 is in org-b. */
function setup() {
  const repo = {
    findOneBy: jest.fn((where: Record<string, unknown>) =>
      Promise.resolve(Object.entries(where).every(([k, v]) => employee[k as keyof typeof employee] === v) ? { ...employee } : null)),
    create: jest.fn((e: object) => ({ ...e })),
    save: jest.fn((e: Record<string, unknown>) => Promise.resolve({ id: 6, ...e })),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const organizations: Record<number, string> = { 1: 'org-a', 2: 'org-b' };
  const users = {
    findOneBy: jest.fn(({ id }: { id: number }) => Promise.resolve(organizations[id] ? { id, organizationId: organizations[id] } : null)),
  };
  const audits = { log: jest.fn().mockResolvedValue(undefined) };
  return { service: new EmployeesService(repo as never, users as never, audits as never), repo, audits };
}

function parse<T>(metatype: new () => T, value: object): Promise<T> {
  const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
  return pipe.transform(value, { type: 'body', metatype });
}

describe('EmployeesController permissions', () => {
  const required = (method: keyof EmployeesController) =>
    Reflect.getMetadata(PERMISSIONS_KEY, EmployeesController.prototype[method]) ?? Reflect.getMetadata(PERMISSIONS_KEY, EmployeesController);

  it.each([
    ['list', 'employees.view'],
    ['findOne', 'employees.view'],
    ['create', 'employees.create'],
    ['update', 'employees.update'],
    ['remove', 'employees.delete'],
  ] as const)('%s requires %s', (method, permission) => {
    expect(required(method)).toEqual([permission]);
  });
});

describe('EmployeesService organization limit', () => {
  it('hides, and refuses to change or delete, an employee of another organization', async () => {
    const { service, repo } = setup();
    await expect(service.findOne(5, { userId: 2 })).rejects.toThrow(NotFoundException);
    await expect(service.update(5, { name: 'X' }, { userId: 2 })).rejects.toThrow(NotFoundException);
    await expect(service.remove(5, { userId: 2 })).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('creates the employee in the organization of the signed-in user', async () => {
    const { service } = setup();
    await expect(service.create(body, { userId: 2 })).resolves.toMatchObject({ organizationId: 'org-b' });
  });

  it('refuses a duplicate number in the same organization', async () => {
    const { service } = setup();
    await expect(service.create(body, { userId: 1 })).rejects.toThrow('already in use');
  });

  it('refuses a request with no known user', async () => {
    const { service } = setup();
    await expect(service.findOne(5, {})).rejects.toThrow(ForbiddenException);
  });
});

describe('Employee changes', () => {
  it('changes and audits only the fields that were sent', async () => {
    const { service, repo, audits } = setup();
    await service.update(5, await parse(UpdateEmployeeDto, { department: 'HR' }), { userId: 1 });
    expect(repo.save.mock.calls[0][0]).toMatchObject({ ...employee, department: 'HR' });
    expect(audits.log.mock.calls[0][1]).toMatchObject({ event: 'updated', oldValues: { department: 'Finance' }, newValues: { department: 'HR' } });
  });

  it.each([
    ['an impossible date', { ...body, hiredOn: '2026-02-30' }],
    ['a chosen organization', { ...body, organizationId: 'org-b' }],
    ['an unknown status', { ...body, status: 'RETIRED' }],
  ])('rejects %s', async (_label, value) => {
    await expect(parse(CreateEmployeeDto, value)).rejects.toThrow();
  });
});
