import { useCallback, useEffect, useState } from 'react';
import { get, post, money, dt } from '../api/client';
import { Badge, Empty, ErrorMsg, Section, useFlash } from '../components/ui';

interface Order {
  id: string; status: string; paymentStatus: string; priceCents: number;
  scheduledAt: string; address: string;
  service: { name: string };
  customer: { name: string; phone: string | null };
  agent: { name: string } | null;
}

export default function Dispatch() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();

  const load = useCallback(() => {
    get('/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
    get('/users/agents').then((d) => setAgents(d.agents)).catch(() => {});
  }, []);
  useEffect(load, [load]);

  async function assign(orderId: string) {
    const agentId = choice[orderId];
    if (!agentId) return setError('Pick an agent first');
    setError(null);
    try {
      await post(`/orders/${orderId}/assign`, { agentId });
      setFlash('Agent assigned.');
      load();
    } catch (e: any) { setError(e.message); }
  }

  const pending = orders.filter((o) => o.status === 'PENDING');
  const active = orders.filter((o) => ['ASSIGNED', 'IN_PROGRESS'].includes(o.status));

  return (
    <>
      <Section title={`Awaiting assignment (${pending.length})`}>
        {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
        <ErrorMsg error={error} />
        {pending.length === 0 ? <Empty text="No orders waiting." /> : (
          <table>
            <thead><tr><th>Service</th><th>Customer</th><th>Scheduled</th><th>Payment</th><th>Assign to</th><th /></tr></thead>
            <tbody>
              {pending.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.service.name}</b><br /><span className="muted">{money(o.priceCents)} · {o.address}</span></td>
                  <td>{o.customer.name}{o.customer.phone ? <><br /><span className="muted">{o.customer.phone}</span></> : null}</td>
                  <td>{dt(o.scheduledAt)}</td>
                  <td><Badge value={o.paymentStatus} /></td>
                  <td>
                    <select value={choice[o.id] ?? ''} onChange={(e) => setChoice({ ...choice, [o.id]: e.target.value })}>
                      <option value="">Select agent…</option>
                      {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </td>
                  <td><button className="sm" onClick={() => assign(o.id)}>Assign</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
      <Section title={`In flight (${active.length})`}>
        {active.length === 0 ? <Empty text="Nothing in progress." /> : (
          <table>
            <thead><tr><th>Service</th><th>Customer</th><th>Agent</th><th>Scheduled</th><th>Status</th></tr></thead>
            <tbody>
              {active.map((o) => (
                <tr key={o.id}>
                  <td>{o.service.name}</td>
                  <td>{o.customer.name}</td>
                  <td>{o.agent?.name}</td>
                  <td>{dt(o.scheduledAt)}</td>
                  <td><Badge value={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
