import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api, money, qs } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Field, Modal, Pager } from '../components/ui.jsx';

const EMPTY = { sku: '', name: '', category_id: '', supplier_id: '', unit: 'pcs', price: '', reorder_level: 10, location: '' };

export default function Products() {
  const { can } = useAuth();
  const [params] = useSearchParams();
  const [list, setList] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [filters, setFilters] = useState({ search: '', category_id: '', low_stock: params.get('low') === '1' });
  const [search, setSearch] = useState(''); // what is typed; applied to filters after a short pause
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [editing, setEditing] = useState(null); // product being added or edited
  const [viewing, setViewing] = useState(null); // product whose details are open
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api(`/products${qs({ ...filters, page, limit: 10 })}`)
      .then((data) => {
        setList(data);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [filters, page]);

  useEffect(load, [load]);

  useEffect(() => {
    api('/categories').then(setCategories).catch(() => {});
    api('/suppliers').then(setSuppliers).catch(() => {});
  }, []);

  // Debounce: wait 300ms after the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => (f.search === search ? f : { ...f, search }));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  async function remove(product) {
    if (!window.confirm(`Delete "${product.name}"? Its batches and history are deleted too.`)) return;
    try {
      await api(`/products/${product.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <div className="row-between">
        <h1>Products</h1>
        {can('admin', 'manager') && (
          <button className="btn primary" onClick={() => setEditing(EMPTY)}>
            + Add product
          </button>
        )}
      </div>

      <div className="card filters">
        <input placeholder="Search name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={filters.category_id} onChange={(e) => setFilter('category_id', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={filters.low_stock} onChange={(e) => setFilter('low_stock', e.target.checked)} />
          Low stock only
        </label>
      </div>

      <Alert>{error}</Alert>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Product</th>
                <th>Category</th>
                <th>Location</th>
                <th className="num">Price</th>
                <th className="num">In stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.items.map((p) => (
                <tr key={p.id}>
                  <td className="mono">{p.sku}</td>
                  <td>
                    <button className="link" onClick={() => setViewing(p)}>
                      {p.name}
                    </button>
                  </td>
                  <td>{p.category || '-'}</td>
                  <td className="mono">{p.location || '-'}</td>
                  <td className="num">{money(p.price)}</td>
                  <td className="num">
                    <span className={`badge ${p.quantity === 0 ? 'danger' : p.quantity <= p.reorder_level ? 'warn' : 'ok'}`}>
                      {p.quantity} {p.unit}
                    </span>
                  </td>
                  <td className="actions">
                    {can('admin', 'manager') && (
                      <button className="btn small" onClick={() => setEditing(p)}>
                        Edit
                      </button>
                    )}
                    {can('admin') && (
                      <button className="btn small danger" onClick={() => remove(p)}>
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && list.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted empty">
                    No products match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager page={list.page} pages={list.pages} total={list.total} onPage={setPage} />
      </div>

      {editing && (
        <ProductForm
          product={editing}
          categories={categories}
          suppliers={suppliers}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
      {viewing && <ProductDetails id={viewing.id} onClose={() => setViewing(null)} />}
    </>
  );
}

function ProductForm({ product, categories, suppliers, onClose, onSaved }) {
  const [form, setForm] = useState({
    ...product,
    category_id: product.category_id || '',
    supplier_id: product.supplier_id || '',
    location: product.location || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...form, price: Number(form.price), reorder_level: Number(form.reorder_level) };
      if (product.id) await api(`/products/${product.id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={product.id ? 'Edit product' : 'Add product'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Alert>{error}</Alert>
        <Field label="SKU (barcode value)">
          <input value={form.sku} onChange={set('sku')} required />
        </Field>
        <Field label="Name">
          <input value={form.name} onChange={set('name')} required />
        </Field>
        <Field label="Category">
          <select value={form.category_id} onChange={set('category_id')}>
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Supplier">
          <select value={form.supplier_id} onChange={set('supplier_id')}>
            <option value="">None</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Unit (pcs, box, kg...)">
          <input value={form.unit} onChange={set('unit')} required />
        </Field>
        <Field label="Price (₹)">
          <input type="number" min="0" step="0.01" value={form.price} onChange={set('price')} required />
        </Field>
        <Field label="Reorder level">
          <input type="number" min="0" step="1" value={form.reorder_level} onChange={set('reorder_level')} required />
        </Field>
        <Field label="Rack location">
          <input value={form.location} onChange={set('location')} placeholder="A-01-02" />
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ProductDetails({ id, onClose }) {
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/products/${id}`).then(setProduct).catch((e) => setError(e.message));
  }, [id]);

  return (
    <Modal title="Product details" onClose={onClose}>
      <Alert>{error}</Alert>
      {product && (
        <>
          <div className="detail-head">
            <div>
              <h3>{product.name}</h3>
              <p className="muted">
                SKU <span className="mono">{product.sku}</span> · {product.category || 'No category'} ·{' '}
                {product.supplier || 'No supplier'}
              </p>
              <p>
                <strong>
                  {product.quantity} {product.unit}
                </strong>{' '}
                in stock · reorder at {product.reorder_level} · rack {product.location || '-'}
              </p>
            </div>
            {/* Print this code and stick it on the shelf; the Stock page can scan it. */}
            <div className="qr">
              <QRCodeSVG value={product.sku} size={96} />
              <span className="muted">Scan to select</span>
            </div>
          </div>
          <h4>Batches in stock (earliest expiry is issued first)</h4>
          {product.batches.length === 0 ? (
            <p className="muted">No stock in any batch.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Expiry</th>
                    <th className="num">Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {product.batches.map((b) => (
                    <tr key={b.id}>
                      <td className="mono">{b.batch_no}</td>
                      <td>{b.expiry_date || 'No expiry'}</td>
                      <td className="num">{b.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
