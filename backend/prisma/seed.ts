import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_PRODUCTS = [
  ['Website design', 25000, 'job'],
  ['Monthly service', 8000, 'month'],
  ['Software setup', 15000, 'job'],
  ['Annual maintenance', 12000, 'year'],
  ['Consulting', 1500, 'hour'],
  ['Training session', 3000, 'day'],
] as const;

async function main() {
  await prisma.businessSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: 'Your business name',
      phone: '',
      addr: '',
      gst: false,
      incl: false,
      gstin: '',
      pre: 'INV-',
      paper: 'A4',
      upi: '',
      foot: 'Thank you for your business',
      ocashPaise: 0,
      obankPaise: 0,
    },
  });

  await prisma.invoiceSequence.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, nextNumber: 1 },
  });

  const existingCount = await prisma.product.count();
  if (existingCount === 0) {
    for (const [name, priceRupees, unit] of DEFAULT_PRODUCTS) {
      await prisma.product.create({
        data: {
          name,
          pricePaise: Math.round(priceRupees * 100),
          unit,
          gstRate: 18,
          hsn: '',
        },
      });
    }
  }

  console.log('Development seed complete.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
