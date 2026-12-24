import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('API validation and health', () => {
  const app = createApp();

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('rejects invalid GSTIN when GST is enabled', async () => {
    const res = await request(app).put('/api/settings').send({
      name: 'Test Shop',
      phone: '',
      addr: '',
      gst: true,
      incl: false,
      gstin: 'BAD',
      pre: 'INV-',
      paper: 'A4',
      upi: '',
      foot: 'Thanks',
      ocash: 0,
      obank: 0,
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Enter the 15-character GSTIN to charge GST.');
  });

  it('rejects credit bill without customer name', async () => {
    const res = await request(app).post('/api/invoices').send({
      lines: [
        {
          id: 1,
          name: 'Consulting',
          price: 150000,
          unit: 'hour',
          gst: 18,
          hsn: '',
          qty: 1,
        },
      ],
      name: '',
      phone: '',
      gstin: '',
      state: '',
      disc: '',
      pay: 'Credit',
      adv: '',
      advacc: 'Cash',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Enter the customer name for a credit bill.');
  });

  it('rejects entry when GST >= amount', async () => {
    const res = await request(app).post('/api/entries').send({
      kind: 'Expense',
      date: '2026-05-01',
      cat: 'Rent',
      party: 'Landlord',
      amt: 10000,
      gst: 10000,
      acc: 'Bank',
      note: '',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('GST must be less than the amount.');
  });

  it('returns 404 for unknown route', async () => {
    const res = await request(app).get('/api/unknown-endpoint');
    expect(res.status).toBe(404);
  });
});
