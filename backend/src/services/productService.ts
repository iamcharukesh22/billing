import type { ProductDTO } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { mapProductToDTO } from '../utils/mappers.js';

export async function listProducts(search?: string): Promise<ProductDTO[]> {
  const products = await prisma.product.findMany({
    orderBy: { id: 'asc' },
  });

  const q = (search || '').trim().toLowerCase();
  if (!q) {
    return products.map(mapProductToDTO);
  }

  return products
    .filter((p) => (/^\d+$/.test(q) && p.id === Number(q)) || p.name.toLowerCase().includes(q))
    .map(mapProductToDTO);
}

export async function getProductById(id: number): Promise<ProductDTO> {
  const p = await prisma.product.findUnique({ where: { id } });
  if (!p) throw new AppError(404, 'Product not found');
  return mapProductToDTO(p);
}

export async function createProduct(input: Omit<ProductDTO, 'id'>): Promise<ProductDTO> {
  const p = await prisma.product.create({
    data: {
      name: input.name,
      pricePaise: input.price,
      unit: input.unit,
      gstRate: input.gst,
      hsn: input.hsn,
    },
  });
  return mapProductToDTO(p);
}

export async function updateProduct(id: number, input: Omit<ProductDTO, 'id'>): Promise<ProductDTO> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Product not found');

  const p = await prisma.product.update({
    where: { id },
    data: {
      name: input.name,
      pricePaise: input.price,
      unit: input.unit,
      gstRate: input.gst,
      hsn: input.hsn,
    },
  });
  return mapProductToDTO(p);
}

export async function deleteProduct(id: number): Promise<void> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Product not found');
  await prisma.product.delete({ where: { id } });
}
