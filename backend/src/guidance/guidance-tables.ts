/** Each table's owner in the university database. */
const SOURCE_OWNERS = {
  CITY_TOWN: 'ORACLE',
  CIVIL_STATUS: 'ORACLE',
  COLLEGE: 'ORACLE',
  COMENT: 'ORACLE',
  CURIQ: 'ORACLE',
  DEGREE: 'ORACLE',
  DEG_HIST: 'ORACLE',
  DEG_NOW: 'ORACLE',
  GRADE: 'ORACLE',
  NATION: 'ORACLE',
  PACAD: 'ORACLE',
  PROVINCE: 'ORACLE',
  REFERAL: 'ORACLE',
  REF_REASON: 'ORACLE',
  RELIGION: 'ORACLE',
  SLU: 'ORACLE',
  STUDENT: 'ORACLE',
  STUD_COM: 'ORACLE',
  SUBJECT: 'ORACLE',
  S_COURSE: 'ORACLE',
  UNIT: 'ORACLE',
  REF_BASIS: 'RHODYL',
  REF_BASISREF: 'RHODYL',
  REF_GIV: 'RHODYL',
  REF_OTHERREMARKS: 'RHODYL',
  REF_REASONREF: 'RHODYL',
  REF_REASON_G: 'RHODYL',
  REF_RECOMMDREF: 'RHODYL',
  REF_RECOMMEND: 'RHODYL',
  REF_REF: 'RHODYL',
  REF_OTHERREMARKS_SUBMIT: 'CHRISTIAN',
} as const;

export type GuidanceTable = keyof typeof SOURCE_OWNERS;

export const GUIDANCE_TABLES = Object.keys(SOURCE_OWNERS) as GuidanceTable[];

/** Schema names cannot be bind values, so only plain Oracle identifiers may reach the SQL. */
function schemaName(value: string, source: string): string {
  const name = value.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_$#]{0,29}$/.test(name)) throw new Error(`Invalid schema name "${value}" in ${source}.`);
  return name;
}

function tableOverrides(): Map<string, string> {
  const overrides = new Map<string, string>();
  for (const entry of (process.env.GUIDANCE_TABLE_SCHEMAS ?? '').split(',')) {
    if (!entry.trim()) continue;
    const [table, schema = ''] = entry.split('=');
    const name = table.trim().toUpperCase();
    if (!GUIDANCE_TABLES.includes(name as GuidanceTable)) {
      throw new Error(`Unknown table "${table.trim()}" in GUIDANCE_TABLE_SCHEMAS.`);
    }
    overrides.set(name, schemaName(schema, 'GUIDANCE_TABLE_SCHEMAS'));
  }
  return overrides;
}

/**
 * The name to use for a table in SQL. The first schema found wins:
 *  1. `schema`, for a single query
 *  2. GUIDANCE_TABLE_SCHEMAS, for a single table (REFERAL=ORACLE,REF_REF=RHODYL)
 *  3. GUIDANCE_SCHEMA_ORACLE, _RHODYL or _CHRISTIAN, for all tables of that source owner
 *  4. in production, the source owner itself (ORACLE, RHODYL or CHRISTIAN)
 *  5. otherwise none: the connected user's own schema
 */
export function guidanceTable(table: GuidanceTable, schema?: string): string {
  const sourceOwner = SOURCE_OWNERS[table];
  const groupVariable = `GUIDANCE_SCHEMA_${sourceOwner}`;
  const group = process.env[groupVariable]?.trim() || (process.env.NODE_ENV === 'production' ? sourceOwner : undefined);
  const owner =
    schema !== undefined
      ? schemaName(schema, 'the query')
      : (tableOverrides().get(table) ?? (group ? schemaName(group, groupVariable) : undefined));
  return owner ? `"${owner}"."${table}"` : `"${table}"`;
}
