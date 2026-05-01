"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const oracledb = require("oracledb");
const mode = (process.env.ORACLE_DRIVER_MODE ?? 'thin').toLowerCase();
if (mode === 'thick') {
    const libDir = process.env.ORACLE_CLIENT_LIB_DIR?.trim();
    if (!libDir) {
        throw new Error('ORACLE_DRIVER_MODE=thick requires ORACLE_CLIENT_LIB_DIR pointing at Oracle Instant Client libraries.');
    }
    try {
        oracledb.initOracleClient({ libDir });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        throw new Error(`Oracle thick mode initialization failed: ${message}`);
    }
}
else if (mode !== 'thin') {
    throw new Error(`Invalid ORACLE_DRIVER_MODE="${mode}". Use "thin" or "thick".`);
}
//# sourceMappingURL=oracle-thick.js.map