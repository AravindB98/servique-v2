import { useEffect, useState } from 'react';
import { get, money } from '../api/client';
import { ErrorMsg, Section, Empty } from '../components/ui';

interface Stats {
  orders: Record<string, number>;
  revenueCents: number;
  feedback: { average: number | null; count: number };
  audits: { average: number | null; count: number };
  lowStock: Array<{ id: string; name: string; quantity: number; reorderThreshold: number }>;
  activeUsers: number;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    get('/stats').then(setStats).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorMsg error={error} />;
  if (!stats) return <p className="muted">Loading…</p>;

  const cards: Array<[string, string | number]> = [
    ['Revenue (paid)', money(stats.revenueCents)],
    ['Pending', stats.orders.PENDING ?? 0],
    ['In progress', (stats.orders.ASSIGNED ?? 0) + (stats.orders.IN_PROGRESS ?? 0)],
    ['Completed', stats.orders.COMPLETED ?? 0],
    ['Cancelled', stats.orders.CANCELLED ?? 0],
    ['Avg. rating', stats.feedback.average ? `${stats.feedback.average.toFixed(1)} ★` : '—'],
    ['Avg. audit score', stats.audits.average ? `${stats.audits.average.toFixed(1)} ★` : '—'],
    ['Active users', stats.activeUsers]
  ];

  return (
    <>
      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        {cards.map(([label, value]) => (
          <div className="card stat" key={label}>
            <div className="num">{value}</div>
            <div className="lbl">{label}</div>
          </div>
        ))}
      </div>
      <Section title="Low stock alerts">
        {stats.lowStock.length === 0 ? <Empty text="All items sufficiently stocked." /> : (
          <table>
            <thead><tr><th>Item</th><th>Quantity</th><th>Reorder threshold</th></tr></thead>
            <tbody>
              {stats.lowStock.map((i) => (
                <tr key={i.id}><td><b>{i.name}</b></td><td>{i.quantity}</td><td>{i.reorderThreshold}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
