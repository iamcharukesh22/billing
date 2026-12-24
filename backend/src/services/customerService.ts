import type { CustomerDTO } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { mapCustomerToDTO } from '../utils/mappers.js';

export async function listCustomers(search?: string): Promise<CustomerDTO[]> {
  const q = (search || '').trim();
  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q, mode: 'insensitive' } },
          ],
        }
      : undefined,
    orderBy: { id: 'desc' },
  });
  return customers.map(mapCustomerToDTO);
}

export async function getCustomerById(id: number): Promise<CustomerDTO> {
  const c = await prisma.customer.findUnique({ where: { id } });
  if (!c) throw new AppError(404, 'Customer not found');
  return mapCustomerToDTO(c);
}
