import type { AccountType } from '@office-billing/shared';
import { getCashBookData } from './summaryService.js';

function csvCell(value: string): string {
  return '"' + String(value).replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"';
}

export async function exportCashBookCsv(
  from = '',
  to = '',
  acc: AccountType | '' = ''
): Promise<string> {
  const k = await getCashBookData(from, to, acc);
  const lines = [
    'Date,Details,Account,In,Out,Balance',
    `,Opening balance,,,,${(k.start / 100).toFixed(2)}`,
    ...k.rows.map((m) =>
      [
        m.d,
        csvCell(m.text),
        m.acc,
        m.amt > 0 ? (m.amt / 100).toFixed(2) : '',
        m.amt < 0 ? (-m.amt / 100).toFixed(2) : '',
        (m.bal / 100).toFixed(2),
      ].join(',')
    ),
  ];
  return '\ufeff' + lines.join('\r\n');
}
