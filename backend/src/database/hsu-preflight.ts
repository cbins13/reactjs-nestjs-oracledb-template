import { stat } from "node:fs/promises";
import type { Connection } from "oracledb";
import { inspectHsuSchema } from "../health-services-unit/hsu-preflight";
import { oracleTarget } from "../config/oracle-compat";

async function main() {
  const { AppDataSource } = await import("../config/data-source");
  AppDataSource.setOptions({ logger: "simple-console", logging: false });
  await AppDataSource.initialize();
  try {
    const runner = AppDataSource.createQueryRunner();
    try {
      const connection = (await runner.connect()) as Connection;
      const target = oracleTarget();
      const names = AppDataSource.migrations
        .map((migration) => migration.name ?? migration.constructor.name)
        .sort((a, b) => a.slice(-13).localeCompare(b.slice(-13)));
      const report = await inspectHsuSchema(runner, names);
      console.log(
        `Oracle ${connection.oracleServerVersionString}, database clock offset ${report.clockOffset ?? "unknown"}.`,
      );
      if (target && connection.oracleServerVersion < target.minServerVersion) {
        report.problems.push(
          `Oracle is older than ORACLE_TARGET_VERSION=${target.version}.`,
        );
      }
      const videoDirectory = process.env.HSU_VIDEO_DIR?.trim();
      if (videoDirectory) {
        const directory = await stat(videoDirectory).catch(() => null);
        if (!directory?.isDirectory())
          report.notes.push(
            "The configured HSU video directory is unavailable.",
          );
      } else if (report.videoSelected) {
        report.notes.push(
          "Video display is selected, but HSU_VIDEO_DIR is unset.",
        );
      }
      for (const problem of report.problems) console.error(problem);
      for (const note of report.notes) console.warn(note);
      console.log(
        report.problems.length
          ? "HSU database preflight blocked."
          : "HSU database preflight passed.",
      );
      if (report.problems.length) process.exitCode = 1;
    } finally {
      await runner.release();
    }
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error: unknown) => {
  const code =
    error instanceof Error
      ? error.message.match(/\b(?:ORA|NJS|DPI)-\d+\b/)?.[0]
      : undefined;
  console.error(
    `HSU preflight could not complete${code ? ` (${code})` : ""}. Check the Oracle client and application connection settings.`,
  );
  process.exitCode = 1;
});
