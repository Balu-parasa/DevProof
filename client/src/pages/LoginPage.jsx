import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password);
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9FF] px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="mb-8 inline-flex items-center gap-2.5 font-extrabold tracking-tight text-[#1E1147]">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6D3FE8] text-white shadow-sm">
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M5 10.5l3.2 3.2L15 6.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-lg">DevProof</span>
        </Link>

        <div className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-soft sm:p-8">
          <div className="mb-6 flex rounded-xl border border-[#E5DCFA] bg-[#F4F0FF] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login' ? 'bg-white text-[#1E1147] shadow-sm' : 'text-[#1E1147]/70 hover:text-[#1E1147]'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register' ? 'bg-white text-[#1E1147] shadow-sm' : 'text-[#1E1147]/70 hover:text-[#1E1147]'
              }`}
            >
              Create account
            </button>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E1147]">
            {mode === 'login' ? 'Welcome back' : 'Start proving your AI code'}
          </h1>
          <p className="mt-1 text-sm text-[#1E1147]/70">
            {mode === 'login'
              ? 'Sign in to view your entries and verification status.'
              : 'Create a free account to record, test, and verify AI-generated code.'}
          </p>

          {error && (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-[#1E1147]">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-[#E5DCFA] bg-white px-3.5 py-2.5 text-sm text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-[#1E1147]">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#E5DCFA] bg-white px-3.5 py-2.5 text-sm text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
