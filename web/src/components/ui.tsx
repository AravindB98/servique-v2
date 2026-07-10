import { useEffect, useState, type ReactNode } from 'react';

export const Badge = ({ value }: { value: string }) => (
  <span className={`badge ${value}`}>{value.replace('_', ' ')}</span>
);

export function ErrorMsg({ error }: { error: string | null }) {
  return error ? <div className="error">{error}</div> : null;
}

export function useFlash(): [string | null, (m: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  return [msg, setMsg];
}

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="panel">
      <div className="spread" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="muted" style={{ textAlign: 'center', padding: '18px 0' }}>{text}</p>;
}
