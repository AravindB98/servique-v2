import { useCallback, useEffect, useState } from 'react';
import { get, post, money, dt } from '../api/client';
import { Badge, Empty, ErrorMsg, Section, useFlash } from '../components/ui';

interface Order {
  id: string; status: string; paymentStatus: string; priceCents: number;
  scheduledAt: string; address: string;
  service: { name: string };
  agent: { name: string } | null;
  feedback: { rating: number } | null;
}

export default function MyOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [feedbackFor, setFeedbackFor] = useState<string | null>(null);

  const load = useCallback(() => {
    get('/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function act(path: string, ok: string) {
    setError(null);
    try {
      await post(path);
      setFlash(ok);
      load();
    } catch (e: any) { setError(e.message); }
  }

  async function sendFeedback(orderId: string) {
    setError(null);
    try {
      await post('/quality/feedback', { orderId, rating, comment: comment || undefined });
      setFeedbackFor(null); setComment(''); setRating(5);
      setFlash('Thanks for your feedback!');
      load();
    } catch (e: any) { setError(e.message); }
  }

  return (
    <Section title="My Orders">
      {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
      <ErrorMsg error={error} />
      {orders.length === 0 ? <Empty text="No orders yet — book your first service!" /> : (
        <table>
          <thead><tr><th>Service</th><th>Scheduled</th><th>Status</th><th>Payment</th><th>Agent</th><th /></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><b>{o.service.name}</b><br /><span className="muted">{money(o.priceCents)} · {o.address}</span></td>
                <td>{dt(o.scheduledAt)}</td>
                <td><Badge value={o.status} /></td>
                <td><Badge value={o.paymentStatus} /></td>
                <td>{o.agent?.name ?? '—'}</td>
                <td>
                  <div className="row">
                    {o.paymentStatus === 'UNPAID' && o.status !== 'CANCELLED' && (
                      <button className="sm" onClick={() => act(`/orders/${o.id}/pay`, 'Payment successful.')}>Pay</button>
                    )}
                    {['PENDING', 'ASSIGNED'].includes(o.status) && (
                      <button className="danger sm" onClick={() => act(`/orders/${o.id}/cancel`, 'Order cancelled.')}>Cancel</button>
                    )}
                    {o.status === 'COMPLETED' && !o.feedback && (
                      <button className="ghost sm" onClick={() => setFeedbackFor(o.id)}>Rate</button>
                    )}
                    {o.feedback && <span className="muted">{'★'.repeat(o.feedback.rating)}</span>}
                  </div>
                  {feedbackFor === o.id && (
                    <div className="row" style={{ marginTop: 8 }}>
                      <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                      </select>
                      <input placeholder="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
                      <button className="sm" onClick={() => sendFeedback(o.id)}>Send</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}
