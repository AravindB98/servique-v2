import { useEffect, useState, type FormEvent } from 'react';
import { get, post, money } from '../api/client';
import { ErrorMsg, useFlash } from '../components/ui';
import { useAuth } from '../context/AuthContext';

interface Service {
  id: string; name: string; description: string | null;
  priceCents: number; durationMins: number;
  category: { id: string; name: string };
  organization: { name: string } | null;
}

export default function Catalog() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [q, setQ] = useState('');
  const [booking, setBooking] = useState<Service | null>(null);
  const [scheduledAt, setScheduledAt] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();

  useEffect(() => { get('/catalog/categories').then((d) => setCategories(d.categories)); }, []);
  useEffect(() => {
    const params = new URLSearchParams();
    if (categoryId) params.set('categoryId', categoryId);
    if (q) params.set('q', q);
    get(`/catalog/services?${params}`).then((d) => setServices(d.services));
  }, [categoryId, q]);

  async function book(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await post('/orders', {
        serviceId: booking!.id,
        scheduledAt: new Date(scheduledAt).toISOString(),
        address, notes: notes || undefined
      });
      setBooking(null);
      setScheduledAt(''); setAddress(''); setNotes('');
      setFlash('Order placed! Track it under My Orders.');
    } catch (err: any) { setError(err.message); }
  }

  return (
    <>
      <div className="hero">
        <h1>Every home service, one platform</h1>
        <p>Salon at home, appliance repair, deep cleaning, pest control, car care and decor — vetted professionals, transparent pricing, doorstep delivery.</p>
      </div>
      {flash && <div className="success" style={{ marginBottom: 16 }}>{flash}</div>}
      <div className="row" style={{ marginBottom: 16 }}>
        <input placeholder="Search services…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="grid cols-3">
        {services.map((s) => (
          <div className="card" key={s.id}>
            <h3>{s.name}</h3>
            <div className="meta">{s.category.name}{s.organization ? ` · ${s.organization.name}` : ''}</div>
            {s.description && <div className="meta">{s.description}</div>}
            <div className="spread">
              <span className="price">{money(s.priceCents)}</span>
              <span className="meta">{s.durationMins} min</span>
            </div>
            {user?.role === 'CUSTOMER' && (
              <button onClick={() => { setBooking(s); setError(null); }}>Book now</button>
            )}
          </div>
        ))}
      </div>
      {booking && (
        <div className="panel" style={{ marginTop: 20 }}>
          <h2>Book: {booking.name} — {money(booking.priceCents)}</h2>
          <form className="stack" onSubmit={book}>
            <label>When
              <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required />
            </label>
            <label>Service address
              <input value={address} onChange={(e) => setAddress(e.target.value)} required minLength={5} placeholder="Street, city" />
            </label>
            <label>Notes (optional)
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </label>
            <ErrorMsg error={error} />
            <div className="row">
              <button>Confirm booking</button>
              <button type="button" className="ghost" onClick={() => setBooking(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
