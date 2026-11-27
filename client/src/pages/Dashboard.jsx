import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, money } from '../api.js';
import { Alert } from '../components/ui.jsx';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <p className="muted">Loading dashboard...</p>;

  const stats = [
    { label: 'Products', value: data.products },
    { label: 'Units in stock', value: data.units.toLocaleString('en-IN') },
    { label: 'Stock value', value: money(data.stock_value) },
    { label: 'Low stock', value: data.low_stock, tone: data.low_stock ? 'warn' : '' },
    { label: 'Expiring in 30 days', value: data.expiring_soon, tone: data.expiring_soon ? 'warn' : '' },
    { label: 'Expired batches', value: data.expired, tone: data.expired ? 'danger' : '' },
  ];
  const daily = data.daily.map((d) => ({ ...d, day: d.day.slice(5) })); // "2026-11-27" -> "11-27"

  return (
    <>
      <h1>Dashboard</h1>
      <div className="stats">
        {stats.map((s) => (
          <div key={s.label} className={`card stat ${s.tone || ''}`}>
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Stock movement, last 14 days</h3>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="stock_in" name="Stock in" fill="#2f7d5b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="stock_out" name="Stock out" fill="#c8553d" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h3>Units by category</h3>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byCategory} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" fontSize={12} />
                <YAxis type="category" dataKey="category" fontSize={12} width={110} />
                <Tooltip />
                <Bar dataKey="units" name="Units" fill="#2a5d8f" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row-between">
          <h3>Low stock: reorder these first</h3>
          <Link to="/products?low=1" className="link">
            View all
          </Link>
        </div>
        {data.lowStock.length === 0 ? (
          <p className="muted">Nothing is low. All products are above their reorder level.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th className="num">In stock</th>
                  <th className="num">Reorder level</th>
                </tr>
              </thead>
              <tbody>
                {data.lowStock.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{p.sku}</td>
                    <td>{p.name}</td>
                    <td className="num">
                      <span className={`badge ${p.quantity === 0 ? 'danger' : 'warn'}`}>
                        {p.quantity} {p.unit}
                      </span>
                    </td>
                    <td className="num">{p.reorder_level}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
