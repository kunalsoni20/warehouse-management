import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Alert, Field } from '../components/ui.jsx';

// Demo accounts created by the seed script, so reviewers can try each role quickly.
const DEMO = [
  { label: 'Admin', email: 'admin@wms.test' },
  { label: 'Manager', email: 'manager@wms.test' },
  { label: 'Staff', email: 'staff@wms.test' },
];
const DEMO_PASSWORD = 'Demo@123';

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <form className="card login-card" onSubmit={submit}>
        <Link to="/" className="link back-home">
          ← Back to home
        </Link>
        <div className="brand dark">
          Stock<span>Flow</span>
        </div>
        <p className="muted">Warehouse Management System</p>
        <h2>{mode === 'login' ? 'Log in' : 'Create account'}</h2>
        <Alert>{error}</Alert>

        {mode === 'register' && (
          <Field label="Full name">
            <input value={form.name} onChange={set('name')} required />
          </Field>
        )}
        <Field label="Email">
          <input type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
        </Field>
        <Field label="Password">
          <input type="password" value={form.password} onChange={set('password')} required minLength={6} />
        </Field>
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>

        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError('');
          }}
        >
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
        </button>

        {mode === 'login' && (
          <div className="demo-box">
            <span className="muted">Try a demo account:</span>
            <div>
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  className="btn small"
                  onClick={() => setForm({ ...form, email: d.email, password: DEMO_PASSWORD })}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
