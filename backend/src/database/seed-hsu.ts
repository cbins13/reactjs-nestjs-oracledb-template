import '../config/load-env';
import * as bcrypt from 'bcrypt';
import { copyFile, readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { BIND_OUT, BLOB, NUMBER } from 'oracledb';
import { EntityManager } from 'typeorm';
import { GUARD_NAME, USER_MODEL_TYPE } from '../access-control/access-control.constants';
import { ModelHasRole } from '../access-control/entities/model-has-role.entity';
import { Role } from '../access-control/entities/role.entity';
import { User } from '../users/entities/user.entity';

const MEDIA_DIR = resolve(__dirname, '../../database/seed-media');
const ADMIN = { username: 'hsu.admin', displayname: 'HSU Administrator', role: 'hsu-admin' };

// Doctors list rows: last name, first name, middle initial, specialization (the four HSU staff types).
const STAFF: Array<[string, string, string | null, string]> = [
  ['Dela Cruz', 'Ricardo', 'M', 'PHYSICIAN'],
  ['Villanueva', 'Angelica', 'S', 'PHYSICIAN'],
  ['Mendoza', 'Patricia', 'L', 'DENTIST'],
  ['Ramos', 'Joaquin', null, 'DENTIST'],
  ['Bautista', 'Eleanor', 'R', 'HSU HEAD'],
  ['Garcia', 'Maricel', 'T', 'NURSE'],
  ['Aquino', 'Paolo', 'D', 'NURSE'],
];

const ANNOUNCEMENTS = [
  'Welcome to the Health Services Unit. Please take a queue number and wait for your number to be called.',
  'Clinic hours: Monday to Friday, 8:00 AM to 5:00 PM. Dental services are by appointment in the afternoon.',
  'Please wear a mask if you have a cough or colds, and wash your hands before entering the clinic.',
  'Flu vaccination for employees and students starts next week. Bring your ID.',
];

const IMAGES: Array<[name: string, file: string]> = [
  ['Welcome', 'hsu-welcome.png'],
  ['Clinic hours', 'hsu-hours.png'],
  ['Dental services', 'hsu-dental.png'],
  ['Handwashing reminder', 'hsu-hygiene.png'],
];
const IMAGE_PLAYLIST = 'Sample image playlist';
const VIDEO_PLAYLIST = 'Sample video playlist';

const log = (message: string) => console.log(message);

async function seedAdmin(manager: EntityManager, password: string) {
  const role = await manager.findOneBy(Role, { name: ADMIN.role, guardName: GUARD_NAME });
  if (!role) throw new Error(`Role "${ADMIN.role}" not found. Run npm run migration:run first.`);
  if (await manager.existsBy(User, { username: ADMIN.username })) return log(`${ADMIN.username}: already exists, left unchanged`);
  const user = await manager.save(
    manager.create(User, {
      username: ADMIN.username,
      displayname: ADMIN.displayname,
      password: await bcrypt.hash(password, 10),
      userstatus: 'ACTIVE',
      archived: 0,
    }),
  );
  await manager.insert(ModelHasRole, { roleId: role.id, modelType: USER_MODEL_TYPE, modelId: user.id });
  log(`${ADMIN.username}: created with the ${ADMIN.role} role`);
}

async function seedStaff(manager: EntityManager) {
  let added = 0;
  for (const [last, first, middle, specialization] of STAFF) {
    const rows = await manager.query(
      'SELECT ID FROM CLINIC_DOCTORS_LIST WHERE LAST_NAME = :1 AND FIRST_NAME = :2 AND SPECIALIZATION = :3',
      [last, first, specialization],
    );
    if (rows.length) continue;
    await manager.query(
      'INSERT INTO CLINIC_DOCTORS_LIST (FIRST_NAME, LAST_NAME, MIDDLE_INITIAL, SPECIALIZATION) VALUES (:1, :2, :3, :4)',
      [first, last, middle, specialization],
    );
    added += 1;
  }
  log(`Doctors list: added ${added} of ${STAFF.length} staff records`);
}

async function seedAnnouncements(manager: EntityManager) {
  let added = 0;
  for (const [index, text] of ANNOUNCEMENTS.entries()) {
    const rows = await manager.query('SELECT ITEM_ID FROM CLINICQUEUE_MARQUEE_ITEMS WHERE TEXT = :1', [text]);
    if (rows.length) continue;
    await manager.query('INSERT INTO CLINICQUEUE_MARQUEE_ITEMS (TEXT, DISPLAY_ORDER, IS_ACTIVE) VALUES (:1, :2, 1)', [text, index + 1]);
    added += 1;
  }
  log(`Announcements: added ${added} of ${ANNOUNCEMENTS.length}`);
}

/** Inserts a playlist when it is missing, and activates it only if no other playlist of that kind is active. */
async function ensurePlaylist(manager: EntityManager, header: string, name: string): Promise<number> {
  const [existing] = await manager.query(`SELECT PLAYLIST_ID AS ID FROM ${header} WHERE PLAYLIST_NAME = :1`, [name]);
  if (existing) return existing.ID;
  const [active] = await manager.query(`SELECT PLAYLIST_ID FROM ${header} WHERE IS_ACTIVE = 1 FETCH FIRST 1 ROW ONLY`);
  const [[id]]: number[][] = await manager.query(
    `INSERT INTO ${header} (PLAYLIST_NAME, IS_ACTIVE) VALUES (:1, :2) RETURNING PLAYLIST_ID INTO :3`,
    [name, active ? 0 : 1, { type: NUMBER, dir: BIND_OUT }],
  );
  return id;
}

async function seedImages(manager: EntityManager) {
  const playlistId = await ensurePlaylist(manager, 'CQ_HERO_PLS', IMAGE_PLAYLIST);
  let added = 0;
  for (const [index, [name, file]] of IMAGES.entries()) {
    let [row] = await manager.query('SELECT IMAGE_ID AS ID FROM CLINICQUEUE_HERO_IMAGES WHERE IMAGE_NAME = :1', [name]);
    if (!row) {
      const buffer = await readFile(join(MEDIA_DIR, 'images', file));
      const [[id]]: number[][] = await manager.query(
        'INSERT INTO CLINICQUEUE_HERO_IMAGES (IMAGE_NAME, MIME_TYPE, IMAGE_BLOB) VALUES (:1, :2, :3) RETURNING IMAGE_ID INTO :4',
        [name, 'image/png', { type: BLOB, val: buffer }, { type: NUMBER, dir: BIND_OUT }],
      );
      row = { ID: id };
      added += 1;
    }
    const linked = await manager.query('SELECT ITEM_ID FROM CQ_HERO_PL_ITEMS WHERE PLAYLIST_ID = :1 AND IMAGE_ID = :2', [playlistId, row.ID]);
    if (!linked.length) {
      await manager.query('INSERT INTO CQ_HERO_PL_ITEMS (PLAYLIST_ID, IMAGE_ID, DISPLAY_ORDER, IS_ACTIVE) VALUES (:1, :2, :3, 1)', [
        playlistId,
        row.ID,
        index + 1,
      ]);
    }
  }
  log(`Images: uploaded ${added} of ${IMAGES.length}, playlist "${IMAGE_PLAYLIST}"`);
}

/** Videos live on disk: copy the sample clips into HSU_VIDEO_DIR, then register them like the content admin page does. */
async function seedVideos(manager: EntityManager) {
  const directory = process.env.HSU_VIDEO_DIR?.trim();
  const sourceDir = join(MEDIA_DIR, 'videos');
  const clips = (await readdir(sourceDir).catch(() => [])).filter((f) => /\.(mp4|webm)$/i.test(f)).sort();
  if (!clips.length) return log(`Videos: no clips in ${sourceDir}, skipped`);
  if (!directory) return log('Videos: set HSU_VIDEO_DIR in .env to a folder on this machine, then run this again. Skipped');

  const playlistId = await ensurePlaylist(manager, 'CLINIC_QUEUE_VIDEO_PLS', VIDEO_PLAYLIST);
  let added = 0;
  for (const file of clips) {
    const target = join(directory, file);
    if (!(await stat(target).catch(() => null))) await copyFile(join(sourceDir, file), target);
    const name = file.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    let [row] = await manager.query('SELECT VIDEO_ID AS ID FROM CLINIC_QUEUE_VIDEOS WHERE UPPER(FILE_NAME) = UPPER(:1)', [file]);
    if (!row) {
      const size = (await stat(target)).size;
      const mime = extname(file).toLowerCase() === '.mp4' ? 'video/mp4' : 'video/webm';
      const [[id]]: number[][] = await manager.query(
        `INSERT INTO CLINIC_QUEUE_VIDEOS (VIDEO_NAME, FILE_NAME, VIDEO_URL, MIME_TYPE, FILE_SIZE)
         VALUES (:1, :2, :3, :4, :5) RETURNING VIDEO_ID INTO :6`,
        [name, file, `pending:${file}`, mime, size, { type: NUMBER, dir: BIND_OUT }],
      );
      await manager.query('UPDATE CLINIC_QUEUE_VIDEOS SET VIDEO_URL = :1 WHERE VIDEO_ID = :2', [`/clinicQueue/content/video/${id}`, id]);
      row = { ID: id };
      added += 1;
    }
    await manager.query(
      `INSERT INTO CQ_VIDEO_PLS_ITEMS (PLAYLIST_ID, VIDEO_ID, DISPLAY_ORDER)
       SELECT :1, :2, (SELECT NVL(MAX(DISPLAY_ORDER), 0) + 1 FROM CQ_VIDEO_PLS_ITEMS WHERE PLAYLIST_ID = :3) FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM CQ_VIDEO_PLS_ITEMS WHERE PLAYLIST_ID = :4 AND VIDEO_ID = :5)`,
      [playlistId, row.ID, playlistId, playlistId, row.ID],
    );
  }
  log(`Videos: registered ${added} of ${clips.length}, playlist "${VIDEO_PLAYLIST}"`);
}

/** npm run seed:hsu. Safe to run again: anything that already exists is left alone. */
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Example data is not for production.');
  const password = process.env.DATABASE_SEED_PASSWORD;
  if (!password || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set DATABASE_SEED_PASSWORD in .env to a password of 1 to 72 UTF-8 bytes.');
  }

  const { AppDataSource } = await import('../config/data-source');
  AppDataSource.setOptions({ logger: 'simple-console', logging: false });
  await AppDataSource.initialize();
  try {
    await AppDataSource.transaction(async (manager) => {
      await seedAdmin(manager, password);
      await seedStaff(manager);
      await seedAnnouncements(manager);
      await seedImages(manager);
      await seedVideos(manager);
    });
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'HSU seeding failed.');
  process.exitCode = 1;
});
