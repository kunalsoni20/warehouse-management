import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Field, Modal } from '../components/ui.jsx';

export default function Masters() {
  return (
    <>
      <h1>Categories & Suppliers</h1>
      <div className="grid-2">
        <Categories />
        <Suppliers />
      </div>
    </>
  );
}

function Categories() {
  const { can } = useAuth();
  const [items, setItems] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const load = () => api('/categories').then(setItems).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  // Run an API call, then reload the list; show the error if it fails.
  async function run(action) {
    try {
      await action();
      setError('');
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  function add(e) {
    e.preventDefault();
    run(async () => {
      await api('/categories', { method: 'POST', body: { name } });
      setName('');
    });
  }

  function rename(cat) {
    const next = window.prompt('New name', cat.name);
    if (next && next.trim() !== cat.name) run(() => api(`/categories/${cat.id}`, { method: 'PUT', body: { name: next } }));
  }

  function remove(cat) {
    if (window.confirm(`Delete category "${cat.name}"? Its products are kept without a category.`)) {
      run(() => api(`/categories/${cat.id}`, { method: 'DELETE' }));
    }
  }

  return (
    <div className="card">
      <h3>Categories</h3>
      <Alert>{error}</Alert>
      {can('admin', 'manager') && (
        <form className="sku-row" onSubmit={add}>
          <input placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} required />
          <button className="btn primary">Add</button>
        </form>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th className="num">Products</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td className="num">{c.product_count}</td>
                <td className="actions">
                  {can('admin', 'manager') && (
                    <button className="btn small" onClick={() => rename(c)}>
                      Rename
                    </button>
                  )}
                  {can('admin') && (
                    <button className="btn small danger" onClick={() => remove(c)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const EMPTY = { name: '', phone: '', email: '', address: '' };

function Suppliers() {
  const { can } = useAuth();
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/suppliers').then(setItems).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  async function remove(s) {
    if (!window.confirm(`Delete supplier "${s.name}"?`)) return;
    try {
      await api(`/suppliers/${s.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="card">
      <div className="row-between">
        <h3>Suppliers</h3>
        {can('admin', 'manager') && (
          <button className="btn primary small" onClick={() => setEditing(EMPTY)}>
            + Add supplier
          </button>
        )}
      </div>
      <Alert>{error}</Alert>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th className="num">Products</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id}>
                <td>
                  {s.name}
                  <div className="muted small-text">{s.address}</div>
                </td>
                <td>
                  {s.phone || '-'}
                  <div className="muted small-text">{s.email}</div>
                </td>
                <td className="num">{s.product_count}</td>
                <td className="actions">
                  {can('admin', 'manager') && (
                    <button className="btn small" onClick={() => setEditing(s)}>
                      Edit
                    </button>
                  )}
                  {can('admin') && (
                    <button className="btn small danger" onClick={() => remove(s)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <SupplierForm
          supplier={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function SupplierForm({ supplier, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: supplier.name,
    phone: supplier.phone || '',
    email: supplier.email || '',
    address: supplier.address || '',
  });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    try {
      if (supplier.id) await api(`/suppliers/${supplier.id}`, { method: 'PUT', body: form });
      else await api('/suppliers', { method: 'POST', body: form });
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Modal title={supplier.id ? 'Edit supplier' : 'Add supplier'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Alert>{error}</Alert>
        <Field label="Name">
          <input value={form.name} onChange={set('name')} required />
        </Field>
        <Field label="Phone">
          <input value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Email">
          <input type="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Address">
          <input value={form.address} onChange={set('address')} />
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}
