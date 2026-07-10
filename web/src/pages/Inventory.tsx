import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { get, post, dt } from '../api/client';
import { Badge, Empty, ErrorMsg, Section, useFlash } from '../components/ui';
import { useAuth } from '../context/AuthContext';

interface Item { id: string; name: string; unit: string; quantity: number; reorderThreshold: number; }
interface Req {
  id: string; quantity: number; status: string; note: string | null; createdAt: string;
  item: { name: string; unit: string; quantity: number };
  requestedBy: { name: string };
  decidedBy: { name: string } | null;
}

export default function Inventory() {
  const { user } = useAuth();
  const isInv = user?.role === 'INVENTORY_MANAGER' || user?.role === 'SYSTEM_ADMIN';
  const isMgr = user?.role === 'SERVICE_MANAGER' || user?.role === 'SYSTEM_ADMIN';

  const [items, setItems] = useState<Item[]>([]);
  const [requests, setRequests] = useState<Req[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();
  const [itemForm, setItemForm] = useState({ name: '', unit: 'pcs', quantity: '', threshold: '5' });
  const [reqForm, setReqForm] = useState({ itemId: '', quantity: '', note: '' });

  const load = useCallback(() => {
    get('/inventory/items').then((d) => setItems(d.items)).catch((e) => setError(e.message));
    get('/inventory/requests').then((d) => setRequests(d.requests)).catch(() => {});
  }, []);
  useEffect(load, [load]);

  async function addItem(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await post('/inventory/items', {
        name: itemForm.name, unit: itemForm.unit,
        quantity: Number(itemForm.quantity), reorderThreshold: Number(itemForm.threshold)
      });
      setItemForm({ name: '', unit: 'pcs', quantity: '', threshold: '5' });
      setFlash('Item added.');
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function requestStock(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await post('/inventory/requests', {
        itemId: reqForm.itemId, quantity: Number(reqForm.quantity), note: reqForm.note || undefined
      });
      setReqForm({ itemId: '', quantity: '', note: '' });
      setFlash('Request submitted.');
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function decide(id: string, action: 'approve' | 'reject') {
    setError(null);
    try {
      await post(`/inventory/requests/${id}/${action}`);
      setFlash(`Request ${action}d.`);
      load();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <>
      <Section title="Inventory">
        {flash && <div className="success" style={{ marginBottom: 12 }}>{flash}</div>}
        <ErrorMsg error={error} />
        {items.length === 0 ? <Empty text="No items." /> : (
          <table>
            <thead><tr><th>Item</th><th>In stock</th><th>Reorder at</th><th>Status</th></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td><b>{i.name}</b></td>
                  <td>{i.quantity} {i.unit}</td>
                  <td>{i.reorderThreshold} {i.unit}</td>
                  <td>{i.quantity <= i.reorderThreshold ? <span className="badge CANCELLED">LOW STOCK</span> : <span className="badge COMPLETED">OK</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {isInv && (
          <form className="row" style={{ marginTop: 14 }} onSubmit={addItem}>
            <input placeholder="Item name" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} required />
            <input placeholder="Unit" style={{ width: 90 }} value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} />
            <input placeholder="Qty" type="number" min="0" style={{ width: 90 }} value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })} required />
            <input placeholder="Reorder at" type="number" min="0" style={{ width: 110 }} value={itemForm.threshold} onChange={(e) => setItemForm({ ...itemForm, threshold: e.target.value })} />
            <button className="sm">Add item</button>
          </form>
        )}
      </Section>

      {isMgr && (
        <Section title="Request stock">
          <form className="row" onSubmit={requestStock}>
            <select value={reqForm.itemId} onChange={(e) => setReqForm({ ...reqForm, itemId: e.target.value })} required>
              <option value="">Select item…</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.quantity} {i.unit} available)</option>)}
            </select>
            <input placeholder="Qty" type="number" min="1" style={{ width: 90 }} value={reqForm.quantity} onChange={(e) => setReqForm({ ...reqForm, quantity: e.target.value })} required />
            <input placeholder="Note (optional)" value={reqForm.note} onChange={(e) => setReqForm({ ...reqForm, note: e.target.value })} />
            <button className="sm">Submit request</button>
          </form>
        </Section>
      )}

      <Section title="Stock requests">
        {requests.length === 0 ? <Empty text="No requests." /> : (
          <table>
            <thead><tr><th>Item</th><th>Qty</th><th>Requested by</th><th>When</th><th>Status</th>{isInv && <th />}</tr></thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.item.name}</b>{r.note && <><br /><span className="muted">{r.note}</span></>}</td>
                  <td>{r.quantity} {r.item.unit}</td>
                  <td>{r.requestedBy.name}</td>
                  <td>{dt(r.createdAt)}</td>
                  <td><Badge value={r.status} />{r.decidedBy && <><br /><span className="muted">by {r.decidedBy.name}</span></>}</td>
                  {isInv && (
                    <td>
                      {r.status === 'PENDING' && (
                        <div className="row">
                          <button className="sm" onClick={() => decide(r.id, 'approve')}>Approve</button>
                          <button className="danger sm" onClick={() => decide(r.id, 'reject')}>Reject</button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
