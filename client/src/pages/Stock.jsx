import { useCallback, useEffect, useState } from 'react';
import { api, dateTime, qs } from '../api.js';
import { Alert, Field, Pager } from '../components/ui.jsx';
import Scanner from '../components/Scanner.jsx';

export default function Stock() {
  const [type, setType] = useState('IN'); // which form is shown: IN or OUT
  const [products, setProducts] = useState([]);
  const [product, setProduct] = useState(null); // the selected product
  const [sku, setSku] = useState('');
  const [scanning, setScanning] = useState(false);
  const [form, setForm] = useState({ quantity: '', batch_no: '', expiry_date: '', note: '' });
  const [message, setMessage] = useState(null); // { kind, text }
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [historyType, setHistoryType] = useState('');
  const [page, setPage] = useState(1);

  const loadHistory = useCallback(() => {
    api(`/stock/movements${qs({ type: historyType, page, limit: 10 })}`).then(setHistory).catch(() => {});
  }, [historyType, page]);

  useEffect(loadHistory, [loadHistory]);
  useEffect(() => {
    api('/products?limit=100').then((d) => setProducts(d.items)).catch(() => {});
  }, []);

  // Find a product by SKU: typed by hand, by a USB barcode scanner, or from the camera.
  async function findBySku(value, { keepMessage = false } = {}) {
    const code = String(value || '').trim();
    if (!code) return;
    try {
      const found = await api(`/products/sku/${encodeURIComponent(code)}`);
      setProduct(found);
      setSku(found.sku);
      if (!keepMessage) setMessage(null);
    } catch (e) {
      setProduct(null);
      setMessage({ kind: 'error', text: e.message });
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!product) return setMessage({ kind: 'error', text: 'Select a product first' });
    setBusy(true);
    try {
      const body = { product_id: product.id, quantity: Number(form.quantity), note: form.note };
      if (type === 'IN') {
        await api('/stock/in', {
          method: 'POST',
          body: { ...body, batch_no: form.batch_no, expiry_date: form.expiry_date || null },
        });
        setMessage({ kind: 'success', text: `Received ${form.quantity} ${product.unit} of ${product.name} into batch ${form.batch_no}.` });
      } else {
        const res = await api('/stock/out', { method: 'POST', body });
        const picked = res.picked.map((p) => `${p.quantity} from batch ${p.batch_no}`).join(', ');
        setMessage({ kind: 'success', text: `Issued ${form.quantity} ${product.unit} of ${product.name}: ${picked}.` });
      }
      setForm({ quantity: '', batch_no: '', expiry_date: '', note: '' });
      await findBySku(product.sku, { keepMessage: true }); // refresh the quantity shown
      setPage(1);
      loadHistory();
    } catch (err) {
      setMessage({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Stock In / Out</h1>
      <div className="grid-2">
        <div className="card">
          <div className="tabs">
            <button className={type === 'IN' ? 'active' : ''} onClick={() => setType('IN')}>
              Stock In (receive)
            </button>
            <button className={type === 'OUT' ? 'active' : ''} onClick={() => setType('OUT')}>
              Stock Out (issue)
            </button>
          </div>

          <Field label="Product">
            <select
              value={product?.id || ''}
              onChange={(e) => {
                const chosen = products.find((p) => p.id === Number(e.target.value));
                if (chosen) findBySku(chosen.sku);
                else setProduct(null);
              }}
            >
              <option value="">Choose a product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="sku-row">
            <input
              placeholder="...or type / scan a SKU and press Enter"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), findBySku(sku))}
            />
            <button type="button" className="btn" onClick={() => findBySku(sku)}>
              Find
            </button>
            <button type="button" className="btn" onClick={() => setScanning(true)}>
              Scan
            </button>
          </div>

          {product && (
            <div className="selected">
              <strong>{product.name}</strong>
              <span>
                In stock: {product.quantity} {product.unit} · rack {product.location || '-'}
              </span>
            </div>
          )}

          <form onSubmit={submit} className="form-stack">
            <Field label={`Quantity${product ? ` (${product.unit})` : ''}`}>
              <input type="number" min="1" step="1" value={form.quantity} onChange={set('quantity')} required />
            </Field>
            {type === 'IN' ? (
              <>
                <Field label="Batch number">
                  <input value={form.batch_no} onChange={set('batch_no')} required />
                </Field>
                <Field label="Expiry date (optional)">
                  <input type="date" value={form.expiry_date} onChange={set('expiry_date')} />
                </Field>
              </>
            ) : (
              <p className="muted span-2">
                Batches are picked automatically, earliest expiry first (FEFO).
              </p>
            )}
            <Field label="Note (optional)">
              <input value={form.note} onChange={set('note')} placeholder="PO number, order number..." />
            </Field>
            <div className="form-actions">
              <button className={`btn ${type === 'IN' ? 'primary' : 'danger'}`} disabled={busy}>
                {busy ? 'Saving...' : type === 'IN' ? 'Receive stock' : 'Issue stock'}
              </button>
            </div>
          </form>
          {message && <Alert kind={message.kind}>{message.text}</Alert>}
        </div>

        <div className="card">
          <div className="row-between">
            <h3>Movement history</h3>
            <select
              value={historyType}
              onChange={(e) => {
                setHistoryType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="IN">Stock in</option>
              <option value="OUT">Stock out</option>
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Product</th>
                  <th>Batch</th>
                  <th className="num">Qty</th>
                  <th>By</th>
                </tr>
              </thead>
              <tbody>
                {history.items.map((m) => (
                  <tr key={m.id} title={m.note || ''}>
                    <td className="nowrap">{dateTime(m.created_at)}</td>
                    <td>{m.product}</td>
                    <td className="mono">{m.batch_no || '-'}</td>
                    <td className="num">
                      <span className={`badge ${m.type === 'IN' ? 'ok' : 'danger'}`}>
                        {m.type === 'IN' ? '+' : '-'}
                        {m.quantity}
                      </span>
                    </td>
                    <td>{m.user_name || '-'}</td>
                  </tr>
                ))}
                {history.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted empty">
                      No movements yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager page={history.page} pages={history.pages} total={history.total} onPage={setPage} />
        </div>
      </div>

      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onScan={(code) => {
            setScanning(false);
            setSku(code);
            findBySku(code);
          }}
        />
      )}
    </>
  );
}
