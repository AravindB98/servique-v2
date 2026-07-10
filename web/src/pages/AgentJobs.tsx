import { useCallback, useEffect, useState } from 'react';
import { get, post, dt } from '../api/client';
import { Badge, Empty, ErrorMsg, Section, useFlash } from '../components/ui';

interface Order {
  id: string; status: string; scheduledAt: string; address: string; notes: string | null;
  service: { name: string; durationMins: number };
  customer: { name: string; phone: string | null };
}

export default function AgentJobs() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();

  const load = useCallback(() => {
    get('/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function act(id: string, action: 'start' | 'complete') {
    setError(null);
    try {
      await post(`/orders/${id}/${action}`);
      setFlash(action === 'start' ? 'Job started.' : 'Job completed — nice work!');
      load();
    } catch (e: any) { setError(e.message); }
  }

  const open = orders.filter((o) => ['ASSIGNED', 'IN_PROGRESS'].includes(o.status));
  const done = orders.filter((o) => o.status === 'COMPLETED');

  return (
    <>
      <Section title={`Active jobs (${open.length})`}>
        {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
        <ErrorMsg error={error} />
        {open.length === 0 ? <Empty text="No active jobs. Enjoy the break!" /> : (
          <div className="grid cols-3">
            {open.map((o) => (
              <div className="card" key={o.id}>
                <div className="spread"><h3>{o.service.name}</h3><Badge value={o.status} /></div>
                <div className="meta">{dt(o.scheduledAt)} · ~{o.service.durationMins} min</div>
                <div className="meta">{o.address}</div>
                <div className="meta">Customer: {o.customer.name}{o.customer.phone ? ` (${o.customer.phone})` : ''}</div>
                {o.notes && <div className="meta">Note: {o.notes}</div>}
                {o.status === 'ASSIGNED'
                  ? <button onClick={() => act(o.id, 'start')}>Start job</button>
                  : <button onClick={() => act(o.id, 'complete')}>Mark completed</button>}
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section title={`Completed (${done.length})`}>
        {done.length === 0 ? <Empty text="No completed jobs yet." /> : (
          <table>
            <thead><tr><th>Service</th><th>Customer</th><th>Scheduled</th></tr></thead>
            <tbody>{done.map((o) => <tr key={o.id}><td>{o.service.name}</td><td>{o.customer.name}</td><td>{dt(o.scheduledAt)}</td></tr>)}</tbody>
          </table>
        )}
      </Section>
    </>
  );
}
