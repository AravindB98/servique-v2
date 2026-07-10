import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Catalog from './pages/Catalog';
import MyOrders from './pages/MyOrders';
import Dispatch from './pages/Dispatch';
import AgentJobs from './pages/AgentJobs';
import ManageServices from './pages/ManageServices';
import Inventory from './pages/Inventory';
import Quality from './pages/Quality';
import AdminUsers from './pages/AdminUsers';
import Dashboard from './pages/Dashboard';

const NAV: Record<string, Array<[string, string]>> = {
  CUSTOMER: [['/services', 'Book a Service'], ['/orders', 'My Orders']],
  SUPERVISOR: [['/dashboard', 'Dashboard'], ['/dispatch', 'Dispatch']],
  SERVICE_AGENT: [['/jobs', 'My Jobs']],
  SERVICE_MANAGER: [['/dashboard', 'Dashboard'], ['/manage-services', 'Services'], ['/inventory', 'Inventory']],
  INVENTORY_MANAGER: [['/inventory', 'Inventory']],
  QUALITY_AUDITOR: [['/dashboard', 'Dashboard'], ['/quality', 'Quality']],
  SYSTEM_ADMIN: [['/dashboard', 'Dashboard'], ['/admin/users', 'Users'], ['/dispatch', 'Dispatch'], ['/manage-services', 'Services'], ['/inventory', 'Inventory'], ['/quality', 'Quality']]
};

export default function App() {
  const { user, loading, logout } = useAuth();

  if (loading) return <div className="auth-wrap"><p className="muted">Loading…</p></div>;
  if (!user) return <Login />;

  const links = NAV[user.role] ?? [];
  const home = links[0]?.[0] ?? '/services';

  return (
    <>
      <header className="topbar">
        <div className="brand">Servi<span>Que</span></div>
        <nav>
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="userchip">
          <b>{user.name}</b>
          {user.role.replace(/_/g, ' ').toLowerCase()}
        </div>
        <button className="ghost sm" onClick={logout}>Sign out</button>
      </header>
      <main className="container">
        <Routes>
          <Route path="/services" element={<Catalog />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/dispatch" element={<Dispatch />} />
          <Route path="/jobs" element={<AgentJobs />} />
          <Route path="/manage-services" element={<ManageServices />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/quality" element={<Quality />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Routes>
      </main>
    </>
  );
}
