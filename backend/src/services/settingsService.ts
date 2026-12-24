import type { ShopSettings } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { mapSettingsToDTO } from '../utils/mappers.js';

export async function ensureSettings() {
  return prisma.businessSettings.upsert({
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
}

export async function getSettings(): Promise<ShopSettings> {
  const s = await ensureSettings();
  return mapSettingsToDTO(s);
}

export async function updateSettings(data: ShopSettings): Promise<ShopSettings> {
  const ocashPaise = Math.round((Number(data.ocash) || 0) * 100);
  const obankPaise = Math.round((Number(data.obank) || 0) * 100);

  const s = await prisma.businessSettings.upsert({
    where: { id: 1 },
    update: {
      name: data.name,
      phone: data.phone,
      addr: data.addr,
      gst: data.gst,
      incl: data.incl,
      gstin: data.gstin,
      pre: data.pre,
      paper: data.paper,
      upi: data.upi,
      foot: data.foot,
      ocashPaise,
      obankPaise,
    },
    create: {
      id: 1,
      name: data.name,
      phone: data.phone,
      addr: data.addr,
      gst: data.gst,
      incl: data.incl,
      gstin: data.gstin,
      pre: data.pre,
      paper: data.paper,
      upi: data.upi,
      foot: data.foot,
      ocashPaise,
      obankPaise,
    },
  });

  return mapSettingsToDTO(s);
}
