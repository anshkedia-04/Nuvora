import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, KeyRound } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useAuthStore } from '../store/authStore';
import { getApiErrorMessage } from '../services/api';

const DEMO_ACCOUNTS = [
  { name: 'Ansh Kedia', email: 'ansh@ajaia.demo', tint: 'bg-[#EDE9FE] hover:bg-[#E4DDFC]' },
  { name: 'Priya Sharma', email: 'priya@ajaia.demo', tint: 'bg-[#E5F5EA] hover:bg-[#D8EFE0]' },
  { name: 'Rahul Mehta', email: 'rahul@ajaia.demo', tint: 'bg-[#FBF3DC] hover:bg-[#F7ECC8]' },
];
const DEMO_PASSWORD = 'AjaiaDemo123!';

export function LoginPage() {
  const navigate = useNavigate();
  const { user, token, login, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (token && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back to Nuvora');
      navigate('/');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid email or password'));
    }
  };

  const handleDemoFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setErrorMsg(null);
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#EAF2FF] px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#141517]">
            Sign in to your workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">Create. Collaborate. Get Work Done.</p>
        </div>

        <div className="rounded-3xl border border-white bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@ajaia.demo"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#141517] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
              {!isLoading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <KeyRound className="h-3.5 w-3.5 text-[#141517]" />
              <span>Demo accounts (password: {DEMO_PASSWORD})</span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => handleDemoFill(acc.email)}
                  className={`rounded-xl px-3 py-2 text-left transition-colors ${acc.tint}`}
                >
                  <p className="truncate text-xs font-semibold text-[#141517]">{acc.name}</p>
                  <p className="truncate text-[11px] text-slate-600">{acc.email}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-[#141517] underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
