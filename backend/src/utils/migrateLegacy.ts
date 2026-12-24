import fs from 'node:fs/promises';
import path from 'node:path';
import { backupPayloadSchema } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { restoreBackup } from '../services/backupService.js';

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: tsx src/utils/migrateLegacy.ts <path-to-backup.json>');
    process.exit(1);
  }

  const raw = await fs.readFile(path.resolve(filePath), 'utf8');
  const parsed = backupPayloadSchema.parse(JSON.parse(raw));
  const result = await restoreBackup(parsed);

  console.log(
    `Migration complete: ${result.billsCount} bills, ${result.productsCount} products, ${result.entriesCount} entries.`
  );
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
