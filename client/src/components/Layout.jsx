import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const LINKS = [
  { to: '/', label: 'Dashboard' },
  { to: '/products', label: 'Products' },
  { to: '/stock', label: 'Stock In / Out' },
  { to: '/expiry', label: 'Batches & Expiry' },
  { to: '/masters', label: 'Categories & Suppliers' },
  { to: '/assistant', label: 'Assistant' },
  { to: '/users', label: 'Users', roles: ['admin'] },
];

export default function Layout({ children }) {
  const { user, logout, can } = useAuth();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          Stock<span>Flow</span>
        </div>
        <nav>
          {LINKS.filter((l) => !l.roles || can(...l.roles)).map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <div>
            <strong>{user.name}</strong>
            <span className={`badge role-${user.role}`}>{user.role}</span>
          </div>
          <button className="btn small ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
