import {
  amt,
  due,
  n2,
  paid,
  summaryRows,
  when,
  words,
  type InvoiceDTO,
  type PaperFormat,
} from '@office-billing/shared';

interface ReceiptProps {
  bill: InvoiceDTO;
  paper: PaperFormat;
}

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <p>
      {label}
      {value}
    </p>
  );
}

export function Receipt({ bill, paper }: ReceiptProps) {
  const s = bill.shop;
  const a4 = paper === 'A4';
  const q = bill.cust;
  const D = due(bill);
  const title = bill.off ? 'Cancelled bill' : bill.gst ? 'Tax invoice' : 'Bill';
  const showDueBlock = D !== 0 || bill.pays.length > 1 || bill.pay === 'Credit';
  const rows = summaryRows(bill, n2);

  const me = (
    <>
      <h3>{s.name}</h3>
      <Line label="" value={s.addr} />
      <Line label="Phone " value={s.phone} />
      {bill.gst && <Line label="GSTIN " value={s.gstin} />}
    </>
  );

  const toName = q.name || (a4 ? 'Walk-in customer' : '');
  const to = (
    <>
      <Line label={a4 ? '' : 'Customer: '} value={toName} />
      <Line label="Phone " value={q.phone} />
      {bill.gst && <Line label="GSTIN " value={q.gstin} />}
      {bill.inter && <Line label="Place of supply: " value={q.state} />}
    </>
  );

  const meta = (
    <>
      <p>
        <b>{title}</b>
      </p>
      <p>No. {bill.no}</p>
      <p>{when(bill.at)}</p>
    </>
  );

  const itemHeaders = a4 ? (
    <tr>
      <th>Item</th>
      {bill.gst && <th>HSN/SAC</th>}
      <th>Quantity</th>
      <th>Rate</th>
      {bill.gst && <th>GST</th>}
      <th>Amount</th>
    </tr>
  ) : (
    <tr>
      <th>Item</th>
      <th>Qty</th>
      <th>Rate</th>
      <th>Amount</th>
    </tr>
  );

  const itemRows = bill.items.map((item, idx) => (
    <tr key={idx}>
      <td>{item.name}</td>
      {a4 && bill.gst && <td>{item.hsn}</td>}
      <td>
        {+item.qty}
        {a4 ? ' ' + item.unit : ''}
      </td>
      <td>&nbsp;{n2(item.price)}</td>
      {a4 && bill.gst && <td>{item.gst}%</td>}
      <td>&nbsp;{n2(amt(item))}</td>
    </tr>
  ));

  const sumTableBody = (
    <tbody>
      {rows.map(([label, val], idx) => (
        <tr key={idx}>
          <td>{label}</td>
          <td>{val}</td>
        </tr>
      ))}
      <tr className="big">
        <td>Total</td>
        <td>₹{n2(bill.total)}</td>
      </tr>
      <tr>
        <td>Payment</td>
        <td>{bill.pay}</td>
      </tr>
      {showDueBlock && (
        <>
          <tr>
            <td>Received</td>
            <td>{n2(paid(bill))}</td>
          </tr>
          <tr>
            <td>Balance due</td>
            <td>{n2(D)}</td>
          </tr>
        </>
      )}
    </tbody>
  );

  if (a4) {
    return (
      <div className="rc a4">
        <div className="two">
          <div>{me}</div>
          <div>{meta}</div>
        </div>
        <hr />
        <div className="two">
          <div>
            <p>
              <b>Bill to</b>
            </p>
            {to}
          </div>
          <div />
        </div>
        <table className="it">
          <thead>{itemHeaders}</thead>
          <tbody>{itemRows}</tbody>
        </table>
        <table className="sumt">{sumTableBody}</table>
        <p style={{ marginTop: 12 }}>
          Amount in words: rupees {words(bill.total / 100)} only
        </p>
        <Line label="Pay to: " value={s.upi} />
        <div className="sign">
          For {s.name}
          <br />
          <br />
          <br />
          Authorised signature
        </div>
        <hr />
        <Line label="" value={s.foot} />
      </div>
    );
  }

  return (
    <div className="rc" style={paper === '58' ? { fontSize: '11px' } : undefined}>
      {me}
      <hr />
      {meta}
      {to}
      <hr />
      <table>
        <thead>{itemHeaders}</thead>
        <tbody>{itemRows}</tbody>
      </table>
      <hr />
      <table>{sumTableBody}</table>
      <hr />
      <Line label="Pay to: " value={s.upi} />
      <Line label="" value={s.foot} />
    </div>
  );
}
