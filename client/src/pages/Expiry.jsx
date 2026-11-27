import { useEffect, useState } from 'react';
import { api, qs } from '../api.js';
import { Alert } from '../components/ui.jsx';

function status(batch) {
  if (batch.days_left === null) return { label: 'No expiry', tone: '' };
  if (batch.days_left < 0) return { label: `Expired ${-batch.days_left} day(s) ago`, tone: 'danger' };
  if (batch.days_left <= 30) return { label: `${batch.days_left} day(s) left`, tone: 'warn' };
  return { label: `${batch.days_left} days left`, tone: 'ok' };
}

export default function Expiry() {
  const [days, setDays] = useState('30');
  const [batches, setBatches] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setBatches(null);
    api(`/stock/batches${qs({ days })}`).then(setBatches).catch((e) => setError(e.message));
  }, [days]);

  return (
    <>
      <div className="row-between">
        <h1>Batches & Expiry</h1>
        <select value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="30">Expired or expiring in 30 days</option>
          <option value="60">Expired or expiring in 60 days</option>
          <option value="90">Expired or expiring in 90 days</option>
          <option value="">All batches in stock</option>
        </select>
      </div>
      <Alert>{error}</Alert>
      <div className="card">
        {!batches ? (
          <p className="muted">Loading...</p>
        ) : batches.length === 0 ? (
          <p className="muted">No batches in this range. Nothing is close to expiry.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Batch</th>
                  <th>Expiry date</th>
                  <th className="num">Quantity</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const s = status(b);
                  return (
                    <tr key={b.id}>
                      <td className="mono">{b.sku}</td>
                      <td>{b.product}</td>
                      <td className="mono">{b.batch_no}</td>
                      <td>{b.expiry_date || '-'}</td>
                      <td className="num">
                        {b.quantity} {b.unit}
                      </td>
                      <td>
                        <span className={`badge ${s.tone}`}>{s.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
