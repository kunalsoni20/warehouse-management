import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Stock from './pages/Stock.jsx';
import Expiry from './pages/Expiry.jsx';
import Masters from './pages/Masters.jsx';
import Assistant from './pages/Assistant.jsx';
import Users from './pages/Users.jsx';
import { AboutPage, ContactPage, FeaturesPage, HomePage, HowToUsePage, SiteLayout } from './site/Site.jsx';

export default function App() {
  const { user, loading, can } = useAuth();
  if (loading) return <div className="center-screen">Loading...</div>;

  // Not logged in: show the public website (Home, Features, About, Contact) and the login page.
  if (!user) {
    return (
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/how-to-use" element={<HowToUsePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/products" element={<Products />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/expiry" element={<Expiry />} />
        <Route path="/masters" element={<Masters />} />
        <Route path="/assistant" element={<Assistant />} />
        {can('admin') && <Route path="/users" element={<Users />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
