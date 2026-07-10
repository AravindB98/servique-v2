import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { ErrorMsg } from '../components/ui';

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-box">
        <div className="brand" style={{ fontSize: '1.6rem', marginBottom: 8 }}>Servi<span>Que</span></div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="muted">Home &amp; personal services, booked in seconds.</p>
        <form className="stack" onSubmit={submit}>
          {mode === 'register' && (
            <label>Full name
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
            </label>
          )}
          <label>Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label>Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>
          <ErrorMsg error={error} />
          <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="muted" style={{ marginTop: 16 }}>
          {mode === 'login' ? (
            <>New here? <a href="#" onClick={(e) => { e.preventDefault(); setMode('register'); setError(null); }}>Create a customer account</a></>
          ) : (
            <>Already registered? <a href="#" onClick={(e) => { e.preventDefault(); setMode('login'); setError(null); }}>Sign in</a></>
          )}
        </p>
      </div>
    </div>
  );
}
