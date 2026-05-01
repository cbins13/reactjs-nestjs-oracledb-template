"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.oraclePoolOptions = oraclePoolOptions;
function parsePositiveInt(value, fallback) {
    const n = parseInt(value ?? '', 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
}
function oraclePoolOptions() {
    const poolMax = parsePositiveInt(process.env.DB_POOL_MAX, 10);
    let poolMin = parsePositiveInt(process.env.DB_POOL_MIN, 2);
    if (poolMin > poolMax) {
        poolMin = poolMax;
    }
    const poolIncrement = parsePositiveInt(process.env.DB_POOL_INCREMENT, 2);
    const poolTimeout = parsePositiveInt(process.env.DB_POOL_TIMEOUT, 60);
    const extra = {
        poolMin,
        poolIncrement,
        poolTimeout,
    };
    if (process.env.DB_QUEUE_MAX?.trim()) {
        extra.queueMax = parsePositiveInt(process.env.DB_QUEUE_MAX, 500);
    }
    return {
        poolSize: poolMax,
        extra,
    };
}
//# sourceMappingURL=oracle-pool.js.map