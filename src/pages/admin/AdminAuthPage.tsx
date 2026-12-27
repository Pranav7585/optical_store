import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, ShieldCheck, KeyRound, Lock } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useStaffAuth } from '../../context/AuthContext';

export function AdminAuthPage({ forceSetup = false }: { forceSetup?: boolean }) {
  const { staff, needsSetup, loading, refresh } = useStaffAuth();
  const navigate = useNavigate();

  const [setupKey, setSetupKey] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950 text-sm text-slate-300">
        Verifying session...
      </div>
    );
  }

  if (staff) {
    return <Navigate to="/admin" replace />;
  }

  const isSetupMode = needsSetup || forceSetup;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/auth/staff/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await refresh();
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/auth/staff/setup', {
        method: 'POST',
        body: JSON.stringify({ setupKey, name, email, phone, password }),
      });
      await refresh();
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Owner setup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-sky-300">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-navy-900">Khatter Optical Admin</h1>
            <p className="text-xs text-slate-500">
              {isSetupMode ? 'First-time secure owner setup' : 'Authorized staff sign-in'}
            </p>
          </div>
        </div>

        {isSetupMode ? (
          <>
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-accent-50 p-3 text-xs text-navy-900">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />
              <p>
                No staff accounts exist yet. Enter the <code className="font-mono font-semibold">INITIAL_OWNER_SETUP_KEY</code> configured in Netlify Environment Variables (or local <code className="font-mono">.env</code>) to create the first owner account. No default password is shipped.
              </p>
            </div>

            {error && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

            <form onSubmit={handleSetup} className="mt-5 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-700">Owner Setup Key *</label>
                <input
                  required
                  type="password"
                  value={setupKey}
                  onChange={(e) => setSetupKey(e.target.value)}
                  placeholder="Matches INITIAL_OWNER_SETUP_KEY"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Owner Full Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Owner Email *</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Phone (optional)</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Strong Password (min 10 chars) *</label>
                <input
                  required
                  type="password"
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Creating Owner Account...' : 'Create First Owner Account'}
              </button>
            </form>
          </>
        ) : (
          <>
            {error && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700">Staff Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          </>
        )}

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <Link to="/" className="text-xs font-medium text-slate-500 hover:text-navy-900">
            ← Return to storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
