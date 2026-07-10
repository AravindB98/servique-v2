import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { get, post, del } from '../api/client';
import { Empty, ErrorMsg, Section, useFlash } from '../components/ui';

const ROLES = ['CUSTOMER', 'SUPERVISOR', 'SERVICE_MANAGER', 'SERVICE_AGENT', 'INVENTORY_MANAGER', 'QUALITY_AUDITOR', 'SYSTEM_ADMIN'];

interface User {
  id: string; email: string; name: string; role: string; isActive: boolean;
  organization: { name: string } | null;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'SERVICE_AGENT', organizationId: '' });

  const load = useCallback(() => {
    get('/users').then((d) => setUsers(d.users)).catch((e) => setError(e.message));
    get('/catalog/organizations').then((d) => setOrgs(d.organizations));
  }, []);
  useEffect(load, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await post('/users', {
        name: form.name, email: form.email, password: form.password, role: form.role,
        organizationId: form.organizationId || undefined
      });
      setForm({ name: '', email: '', password: '', role: 'SERVICE_AGENT', organizationId: '' });
      setFlash('User created.');
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function deactivate(id: string) {
    setError(null);
    try {
      await del(`/users/${id}`);
      setFlash('User deactivated.');
      load();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <>
      <Section title="Create staff account">
        {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
        <ErrorMsg error={error} />
        <form className="row" onSubmit={create}>
          <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input placeholder="Password (min 8)" type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {ROLES.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
          </select>
          <select value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })}>
            <option value="">No organization</option>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <button className="sm">Create</button>
        </form>
      </Section>
      <Section title={`Users (${users.length})`}>
        {users.length === 0 ? <Empty text="No users." /> : (
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Organization</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.name}</b></td>
                  <td>{u.email}</td>
                  <td>{u.role.replace(/_/g, ' ')}</td>
                  <td>{u.organization?.name ?? '—'}</td>
                  <td>{u.isActive ? <span className="badge COMPLETED">ACTIVE</span> : <span className="badge CANCELLED">INACTIVE</span>}</td>
                  <td>{u.isActive && <button className="danger sm" onClick={() => deactivate(u.id)}>Deactivate</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
