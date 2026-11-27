import { execSync } from "node:child_process";

export const TEST_DB_ENV = {
  ...process.env,
  DATABASE_URL: "file:./test.db",
};

export function clearTestDbAttempts() {
  execSync(
    'npx tsx -e "import { PrismaClient } from \'@prisma/client\'; const p = new PrismaClient(); p.attempt.deleteMany().then(() => p.$disconnect());"',
    {
      stdio: "pipe",
      env: TEST_DB_ENV,
    },
  );
}
