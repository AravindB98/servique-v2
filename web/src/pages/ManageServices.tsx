import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { get, post, patch, del, money } from '../api/client';
import { Empty, ErrorMsg, Section, useFlash } from '../components/ui';

interface Service {
  id: string; name: string; priceCents: number; durationMins: number; isActive: boolean;
  category: { id: string; name: string };
}

export default function ManageServices() {
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();
  const [form, setForm] = useState({ name: '', price: '', duration: '', categoryId: '', description: '' });
  const [newCategory, setNewCategory] = useState('');

  const load = useCallback(() => {
    get('/catalog/services').then((d) => setServices(d.services)).catch((e) => setError(e.message));
    get('/catalog/categories').then((d) => setCategories(d.categories));
  }, []);
  useEffect(load, [load]);

  async function addCategory(e: FormEvent) {
    e.preventDefault();
    try {
      await post('/catalog/categories', { name: newCategory });
      setNewCategory('');
      setFlash('Category added.');
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function addService(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await post('/catalog/services', {
        name: form.name,
        priceCents: Math.round(Number(form.price) * 100),
        durationMins: Number(form.duration),
        categoryId: form.categoryId,
        description: form.description || undefined
      });
      setForm({ name: '', price: '', duration: '', categoryId: '', description: '' });
      setFlash('Service added.');
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function toggle(s: Service) {
    try {
      if (s.isActive) await del(`/catalog/services/${s.id}`);
      else await patch(`/catalog/services/${s.id}`, { isActive: true });
      load();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <>
      <Section title="Add a service">
        {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
        <ErrorMsg error={error} />
        <form className="stack" style={{ maxWidth: 560 }} onSubmit={addService}>
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <div className="row">
            <label style={{ flex: 1 }}>Price ($)
              <input type="number" min="1" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </label>
            <label style={{ flex: 1 }}>Duration (min)
              <input type="number" min="5" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} required />
            </label>
            <label style={{ flex: 2 }}>Category
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
                <option value="">Select…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <label>Description<textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div><button>Add service</button></div>
        </form>
        <form className="row" style={{ marginTop: 14 }} onSubmit={addCategory}>
          <input placeholder="New category name…" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required />
          <button className="ghost">Add category</button>
        </form>
      </Section>
      <Section title="Service catalog">
        {services.length === 0 ? <Empty text="No services yet." /> : (
          <table>
            <thead><tr><th>Service</th><th>Category</th><th>Price</th><th>Duration</th><th /></tr></thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td><b>{s.name}</b></td>
                  <td>{s.category.name}</td>
                  <td>{money(s.priceCents)}</td>
                  <td>{s.durationMins} min</td>
                  <td><button className="danger sm" onClick={() => toggle(s)}>Deactivate</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
