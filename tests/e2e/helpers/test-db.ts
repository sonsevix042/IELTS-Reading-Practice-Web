import { execSync } from "node:child_process";

export const SQLITE_SCHEMA_PATH = "prisma/schema.sqlite.prisma";
export const TEST_DB_URL = "file:./test.db";

export const TEST_DB_ENV = {
  ...process.env,
  DATABASE_URL: TEST_DB_URL,
};

export function ensureTestDbSqliteClient() {
  execSync(`npx prisma generate --schema=${SQLITE_SCHEMA_PATH}`, {
    stdio: "pipe",
    env: TEST_DB_ENV,
  });
}

export function clearTestDbAttempts() {
  execSync(
    'npx tsx -e "import { PrismaClient } from \'@prisma/client\'; const p = new PrismaClient(); p.attempt.deleteMany().then(() => p.$disconnect());"',
    {
      stdio: "pipe",
      env: TEST_DB_ENV,
    },
  );
}

export function clearTestDbTests() {
  execSync(
    'npx tsx -e "import { PrismaClient } from \'@prisma/client\'; const p = new PrismaClient(); p.test.deleteMany().then(() => p.$disconnect());"',
    {
      stdio: "pipe",
      env: TEST_DB_ENV,
    },
  );
}

export function seedTestDb() {
  execSync("npx tsx prisma/seed.ts", {
    stdio: "pipe",
    env: TEST_DB_ENV,
  });
}
