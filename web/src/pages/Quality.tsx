import { useCallback, useEffect, useState } from 'react';
import { get, post, dt } from '../api/client';
import { Empty, ErrorMsg, Section, useFlash } from '../components/ui';

interface Fb { id: string; rating: number; comment: string | null; createdAt: string; customer: { name: string }; order: { id: string; service: { name: string } }; }
interface Audit { id: string; qualityRating: number; remarks: string | null; createdAt: string; auditor: { name: string }; order: { id: string; service: { name: string } }; }
interface Order { id: string; status: string; service: { name: string }; customer: { name: string }; audit: unknown | null; }

export default function Quality() {
  const [feedback, setFeedback] = useState<Fb[]>([]);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [completed, setCompleted] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();
  const [form, setForm] = useState<Record<string, { rating: number; remarks: string }>>({});

  const load = useCallback(() => {
    get('/quality/feedback').then((d) => setFeedback(d.feedback)).catch((e) => setError(e.message));
    get('/quality/audits').then((d) => setAudits(d.audits)).catch(() => {});
    get('/orders?status=COMPLETED').then((d) => setCompleted(d.orders.filter((o: Order) => !o.audit))).catch(() => {});
  }, []);
  useEffect(load, [load]);

  async function audit(orderId: string) {
    const f = form[orderId] ?? { rating: 5, remarks: '' };
    setError(null);
    try {
      await post('/quality/audits', { orderId, qualityRating: f.rating, remarks: f.remarks || undefined });
      setFlash('Audit recorded.');
      load();
    } catch (e: any) { setError(e.message); }
  }

  return (
    <>
      <Section title={`Completed orders awaiting audit (${completed.length})`}>
        {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
        <ErrorMsg error={error} />
        {completed.length === 0 ? <Empty text="All caught up." /> : (
          <table>
            <thead><tr><th>Service</th><th>Customer</th><th>Rating</th><th>Remarks</th><th /></tr></thead>
            <tbody>
              {completed.map((o) => {
                const f = form[o.id] ?? { rating: 5, remarks: '' };
                return (
                  <tr key={o.id}>
                    <td><b>{o.service.name}</b></td>
                    <td>{o.customer.name}</td>
                    <td>
                      <select value={f.rating} onChange={(e) => setForm({ ...form, [o.id]: { ...f, rating: Number(e.target.value) } })}>
                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                      </select>
                    </td>
                    <td><input placeholder="Remarks…" value={f.remarks} onChange={(e) => setForm({ ...form, [o.id]: { ...f, remarks: e.target.value } })} /></td>
                    <td><button className="sm" onClick={() => audit(o.id)}>Record audit</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Section>
      <Section title="Customer feedback">
        {feedback.length === 0 ? <Empty text="No feedback yet." /> : (
          <table>
            <thead><tr><th>Service</th><th>Customer</th><th>Rating</th><th>Comment</th><th>When</th></tr></thead>
            <tbody>
              {feedback.map((f) => (
                <tr key={f.id}>
                  <td>{f.order.service.name}</td><td>{f.customer.name}</td>
                  <td>{'★'.repeat(f.rating)}</td><td>{f.comment ?? '—'}</td><td>{dt(f.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
      <Section title="Audit history">
        {audits.length === 0 ? <Empty text="No audits yet." /> : (
          <table>
            <thead><tr><th>Service</th><th>Auditor</th><th>Quality</th><th>Remarks</th><th>When</th></tr></thead>
            <tbody>
              {audits.map((a) => (
                <tr key={a.id}>
                  <td>{a.order.service.name}</td><td>{a.auditor.name}</td>
                  <td>{'★'.repeat(a.qualityRating)}</td><td>{a.remarks ?? '—'}</td><td>{dt(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
