import fs from "node:fs";
import path from "node:path";
import { validateTestImportPayload } from "../src/lib/test-import-validator";
import { upsertSeedTest } from "../src/lib/test-service";
import { prisma } from "../src/lib/prisma";

export async function runSeed(): Promise<{ seededSlugs: string[] }> {
  const dataDir = path.resolve(process.cwd(), "data", "tests");
  const fileNames = fs
    .readdirSync(dataDir)
    .filter((file) => file.endsWith(".json"))
    .sort();

  const seededSlugs: string[] = [];

  for (const fileName of fileNames) {
    const filePath = path.join(dataDir, fileName);
    const rawText = fs.readFileSync(filePath, "utf8");
    const parsedJson: unknown = JSON.parse(rawText);
    const validation = validateTestImportPayload(parsedJson);

    if (!validation.ok) {
      const details = validation.errors
        .map((err) => `  - [${err.path}] ${err.message}`)
        .join("\n");
      throw new Error(`Seed file "${fileName}" failed validation:\n${details}`);
    }

    const result = await upsertSeedTest(validation.data);
    seededSlugs.push(result.slug);
  }

  return { seededSlugs };
}

const isMainEntry =
  typeof process !== "undefined" &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(`${path.sep}seed.ts`);

if (isMainEntry) {
  runSeed()
    .then(async ({ seededSlugs }) => {
      console.log(`Seeded ${seededSlugs.length} IELTS Reading tests:`, seededSlugs);
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error("Prisma seed failed:", error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
