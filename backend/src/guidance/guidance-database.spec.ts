import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { guidanceDatabaseConfig } from '../config/guidance-database.config';
import { GuidanceDatabase } from './guidance-database';

const SETTINGS = { HOST: 'records.example', SERVICE: 'uni', USER: 'guidance', PASSWORD: 'secret' };

function configure(settings: Record<string, string>) {
  for (const [name, value] of Object.entries(settings)) process.env[`GUIDANCE_DATABASE_${name}`] = value;
}

describe('Guidance Office connection', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { ...original };
    for (const key of Object.keys(process.env)) if (key.startsWith('GUIDANCE_')) delete process.env[key];
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => {
    process.env = original;
  });

  const app = () => ({ query: jest.fn().mockResolvedValue(['app']), transaction: jest.fn() });
  const create = (own = app()) => {
    const db = new GuidanceDatabase(own as unknown as DataSource);
    const log = jest.spyOn(db['logger'], 'error').mockImplementation();
    jest.spyOn(db['logger'], 'log').mockImplementation();
    return { db, own, log };
  };

  it('shares the application connection when nothing is set', async () => {
    const { db, own } = create();
    const initialize = jest.spyOn(DataSource.prototype, 'initialize');
    await expect(db.query('SELECT 1', ['x'])).resolves.toEqual(['app']);
    expect(own.query).toHaveBeenCalledWith('SELECT 1', ['x']);
    expect(initialize).not.toHaveBeenCalled();
  });

  it('refuses incomplete settings instead of using another database', () => {
    configure({ HOST: 'records.example', USER: 'guidance' });
    expect(() => create()).toThrow('GUIDANCE_DATABASE_SERVICE, GUIDANCE_DATABASE_PASSWORD');
    configure({ ...SETTINGS, PORT: 'abc' });
    expect(() => create()).toThrow('must be a number');
  });

  it('does not apply ORACLE_TARGET_VERSION, migrations or entities', () => {
    process.env.ORACLE_TARGET_VERSION = '12.2';
    configure(SETTINGS);
    const options = guidanceDatabaseConfig()!;
    expect(options.extra).not.toHaveProperty('sessionCallback');
    expect(options).toMatchObject({ username: 'guidance', password: 'secret', synchronize: false });
    expect(options).not.toHaveProperty('migrations');
    expect(options).not.toHaveProperty('entities');
  });

  it('uses the separate connection for queries and transactions', async () => {
    configure(SETTINGS);
    const { db, own } = create();
    const initialize = jest.spyOn(DataSource.prototype, 'initialize').mockResolvedValue(undefined as never);
    jest.spyOn(DataSource.prototype, 'query').mockResolvedValue(['university']);
    jest.spyOn(DataSource.prototype, 'transaction').mockResolvedValue('done');
    await expect(Promise.all([db.query('A'), db.query('B'), db.run(jest.fn())])).resolves.toEqual([['university'], ['university'], 'done']);
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(own.query).not.toHaveBeenCalled();
    expect(own.transaction).not.toHaveBeenCalled();
  });

  it('answers 503 while the database is down, then recovers', async () => {
    configure(SETTINGS);
    const { db, own } = create();
    jest.spyOn(DataSource.prototype, 'initialize').mockRejectedValueOnce(new Error('ORA-12541: no listener')).mockResolvedValue(undefined as never);
    const query = jest.spyOn(DataSource.prototype, 'query').mockResolvedValue([1]);
    await expect(db.query('A')).rejects.toThrow(ServiceUnavailableException);
    await expect(db.query('A')).resolves.toEqual([1]);

    query.mockRejectedValueOnce(new Error('ORA-03113: end-of-file on communication channel'));
    await expect(db.query('A')).rejects.toThrow(ServiceUnavailableException);
    expect(own.query).not.toHaveBeenCalled();
  });

  it('leaves ordinary query errors alone', async () => {
    configure(SETTINGS);
    const { db } = create();
    jest.spyOn(DataSource.prototype, 'initialize').mockResolvedValue(undefined as never);
    const query = jest.spyOn(DataSource.prototype, 'query');
    for (const message of ['ORA-00001: unique constraint violated', 'ORA-12899: value too large for column', 'ORA-00942: table or view does not exist']) {
      query.mockRejectedValueOnce(new Error(message));
      await expect(db.query('A')).rejects.toThrow(message);
    }
  });
});
