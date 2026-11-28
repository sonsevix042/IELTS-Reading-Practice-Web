import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Dual-Provider Prisma Schema Parity (TC-01)", () => {
  it("keeps prisma/schema.prisma (postgresql) and prisma/schema.sqlite.prisma (sqlite) 100% synchronized", () => {
    const pgPath = path.resolve(process.cwd(), "prisma", "schema.prisma");
    const sqlitePath = path.resolve(
      process.cwd(),
      "prisma",
      "schema.sqlite.prisma",
    );

    const pgRaw = fs.readFileSync(pgPath, "utf8").replace(/\r\n/g, "\n");
    const sqliteRaw = fs.readFileSync(sqlitePath, "utf8").replace(/\r\n/g, "\n");

    expect(pgRaw).toContain('provider = "postgresql"');
    expect(pgRaw).not.toContain('provider = "sqlite"');

    expect(sqliteRaw).toContain('provider = "sqlite"');
    expect(sqliteRaw).not.toContain('provider = "postgresql"');

    const normalizedSqliteAsPg = sqliteRaw.replace(
      'provider = "sqlite"',
      'provider = "postgresql"',
    );
    expect(normalizedSqliteAsPg).toBe(pgRaw);
  });
});