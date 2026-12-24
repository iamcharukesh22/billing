import { useEffect, useRef, useState } from 'react';
import { P, rs, type ProductDTO } from '@office-billing/shared';
import { useInvalidateAll, useProducts } from '../hooks/useBillingData.ts';
import { api } from '../services/api.ts';
import { useAppStore } from '../store/useAppStore.ts';

export function Services() {
  const { data: products = [] } = useProducts();
  const invalidateAll = useInvalidateAll();
  const { showNote } = useAppStore();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDTO | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [gst, setGst] = useState('18');
  const [hsn, setHsn] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (modalOpen && !dlg.open) dlg.showModal();
    if (!modalOpen && dlg.open) dlg.close();
  }, [modalOpen]);

  const openModal = (m: ProductDTO | null) => {
    setEditing(m);
    setName(m ? m.name : '');
    setPrice(m ? String(m.price / 100) : '');
    setUnit(m ? m.unit : 'pcs');
    setGst(m ? String(m.gst) : '18');
    setHsn(m ? m.hsn : '');
    setConfirmDel(false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      price: P(price),
      unit: unit.trim(),
      gst: Number(gst) || 0,
      hsn: hsn.trim(),
    };
    try {
      if (editing) {
        await api.updateProduct(editing.id, payload);
      } else {
        await api.createProduct(payload);
      }
      invalidateAll();
      setModalOpen(false);
    } catch {
      showNote('Could not save product.');
    }
  };

  const handleDelete = async () => {
    if (!editing) return;
    if (!confirmDel) {
      setConfirmDel(true);
      return;
    }
    try {
      await api.deleteProduct(editing.id);
      invalidateAll();
      setModalOpen(false);
    } catch {
      showNote('Could not delete product.');
    }
  };

  return (
    <>
      <section id="menu" data-page="">
        <div className="head">
          <div>
            <h2>Services and products</h2>
            <p className="mut">The names and prices here are samples. Change them to yours.</p>
          </div>
          <button className="go" id="add" type="button" onClick={() => openModal(null)}>
            Add product
          </button>
        </div>

        <div id="mlist">
          {products.length ? (
            products.map((m) => (
              <div className="rec" key={m.id}>
                <div>
                  <b>{m.name}</b>
                  <br />
                  <span className="mut">
                    No. {m.id}, GST {m.gst}%{m.hsn ? `, HSN ${m.hsn}` : ''}
                  </span>
                </div>
                <strong>
                  {rs(m.price)} <span className="mut">per {m.unit}</span>
                </strong>
                <button type="button" data-id={m.id} onClick={() => openModal(m)}>
                  Edit
                </button>
              </div>
            ))
          ) : (
            <p className="mut">No products yet. Add your first one.</p>
          )}
        </div>
      </section>

      <dialog id="dish" ref={dialogRef} onClose={() => setModalOpen(false)}>
        <form id="dform" onSubmit={handleSave}>
          <h2 id="dtitle">{editing ? 'Edit product' : 'Add product'}</h2>
          <label>
            Product or service name
            <input
              id="d-name"
              required
              maxLength={70}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Price in ₹
            <input
              id="d-price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <label>
            Unit
            <input
              id="d-unit"
              list="ul"
              required
              maxLength={10}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>
          <datalist id="ul">
            <option value="pcs" />
            <option value="kg" />
            <option value="m" />
            <option value="box" />
            <option value="hour" />
          </datalist>
          <label>
            GST rate, %
            <input
              id="d-gst"
              type="number"
              min="0"
              max="40"
              step="0.01"
              required
              value={gst}
              onChange={(e) => setGst(e.target.value)}
            />
          </label>
          <label>
            HSN or SAC code
            <input
              id="d-hsn"
              maxLength={8}
              value={hsn}
              onChange={(e) => setHsn(e.target.value)}
            />
          </label>
          <div className="row">
            <button className="go" type="submit">
              Save product
            </button>
            <button type="button" id="dx" onClick={() => setModalOpen(false)}>
              Close
            </button>
            <button
              type="button"
              id="ddel"
              className="bad"
              hidden={!editing}
              onClick={handleDelete}
            >
              {confirmDel ? 'Yes, delete' : 'Delete product'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
