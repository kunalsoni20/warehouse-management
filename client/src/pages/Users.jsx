import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert } from '../components/ui.jsx';

// Admin-only page: change a user's role or remove the account.
export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  const load = () => api('/users').then(setUsers).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  async function run(action) {
    try {
      await action();
      setError('');
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <h1>Users</h1>
      <Alert>{error}</Alert>
      <div className="card">
        <p className="muted">
          Staff can view everything and record stock in/out. Managers can also add and edit products, categories and
          suppliers. Admins can also delete records and manage users.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    {u.id === me.id ? (
                      <span className={`badge role-${u.role}`}>{u.role} (you)</span>
                    ) : (
                      <select
                        value={u.role}
                        onChange={(e) => run(() => api(`/users/${u.id}/role`, { method: 'PUT', body: { role: e.target.value } }))}
                      >
                        <option value="staff">staff</option>
                        <option value="manager">manager</option>
                        <option value="admin">admin</option>
                      </select>
                    )}
                  </td>
                  <td className="actions">
                    {u.id !== me.id && (
                      <button
                        className="btn small danger"
                        onClick={() =>
                          window.confirm(`Delete the account of ${u.name}?`) &&
                          run(() => api(`/users/${u.id}`, { method: 'DELETE' }))
                        }
                      >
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
    </>
  );
}
