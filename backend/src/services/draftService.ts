import type { DraftCart } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { mapDraftToDTO } from '../utils/mappers.js';

export async function getDraft(): Promise<DraftCart> {
  const draft = await prisma.draftBill.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: '',
      phone: '',
      gstin: '',
      state: '',
      disc: '',
      pay: 'Bank transfer',
      adv: '',
      advacc: 'Cash',
    },
    include: { items: true },
  });
  return mapDraftToDTO(draft);
}

export async function saveDraft(cart: DraftCart): Promise<DraftCart> {
  const existingProducts = await prisma.product.findMany({ select: { id: true } });
  const validProductIds = new Set(existingProducts.map((p) => p.id));

  const updated = await prisma.$transaction(async (tx) => {
    await tx.draftBill.upsert({
      where: { id: 1 },
      update: {
        name: cart.name,
        phone: cart.phone,
        gstin: cart.gstin,
        state: cart.state,
        disc: cart.disc,
        pay: cart.pay,
        adv: cart.adv,
        advacc: cart.advacc,
      },
      create: {
        id: 1,
        name: cart.name,
        phone: cart.phone,
        gstin: cart.gstin,
        state: cart.state,
        disc: cart.disc,
        pay: cart.pay,
        adv: cart.adv,
        advacc: cart.advacc,
      },
    });

    await tx.draftBillItem.deleteMany({ where: { draftId: 1 } });

    if (cart.lines.length > 0) {
      await tx.draftBillItem.createMany({
        data: cart.lines.map((line, index) => ({
          draftId: 1,
          productId: validProductIds.has(line.id) ? line.id : null,
          name: line.name,
          pricePaise: line.price,
          qty: line.qty,
          unit: line.unit,
          gstRate: line.gst,
          hsn: line.hsn,
          sortOrder: index,
        })),
      });
    }

    return tx.draftBill.findUniqueOrThrow({
      where: { id: 1 },
      include: { items: true },
    });
  });

  return mapDraftToDTO(updated);
}

export async function clearDraft(): Promise<DraftCart> {
  return saveDraft({
    lines: [],
    name: '',
    phone: '',
    gstin: '',
    state: '',
    disc: '',
    pay: 'Bank transfer',
    adv: '',
    advacc: 'Cash',
  });
}
