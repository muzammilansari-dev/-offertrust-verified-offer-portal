import { Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { UserPublicProfile, UserRole } from '../../shared/types.js';
import { apiRequest, ApiError } from '../lib/api.js';
import { roleLabel } from '../lib/format.js';

interface AuthModalProps {
  isOpen: boolean;
  demoAccounts: UserPublicProfile[];
  demoModeEnabled: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserPublicProfile) => void;
}

export function AuthModal({
  isOpen,
  demoAccounts,
  demoModeEnabled,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'CANDIDATE' | 'RECRUITER'>('CANDIDATE');
  const [companyName, setCompanyName] = useState('');
  const [companyDomain, setCompanyDomain] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ user: UserPublicProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.user);
        onClose();
      } else {
        const res = await apiRequest<{ user: UserPublicProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            password,
            role,
            companyName: role === 'RECRUITER' ? companyName : undefined,
            companyDomain: role === 'RECRUITER' ? companyDomain : undefined,
          }),
        });
        onAuthenticated(res.user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoRole: UserRole) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ user: UserPublicProfile }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role: demoRole }),
      });
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to switch demo account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-semibold text-slate-900">
              {mode === 'login' ? 'Sign in to OfferTrust' : 'Create an OfferTrust Account'}
            </h2>
            <p className="text-xs text-slate-500">
              Authenticated HttpOnly sessions with role-based access control
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close sign in dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-12">
          <div className="md:col-span-7">
            <div className="mb-4 flex gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Account Role
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRole('CANDIDATE')}
                        className={`rounded-md border px-3 py-2 text-xs font-medium ${
                          role === 'CANDIDATE'
                            ? 'border-teal-700 bg-teal-50 text-teal-900'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Candidate
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole('RECRUITER')}
                        className={`rounded-md border px-3 py-2 text-xs font-medium ${
                          role === 'RECRUITER'
                            ? 'border-teal-700 bg-teal-50 text-teal-900'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Recruiter
                      </button>
                    </div>
                  </div>
                  {role === 'RECRUITER' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Company Name
                        </label>
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Acme Corp"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Corporate Domain
                        </label>
                        <input
                          type="text"
                          required
                          value={companyDomain}
                          onChange={(e) => setCompanyDomain(e.target.value)}
                          placeholder="acme.com"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                {mode === 'login' ? (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>{loading ? 'Creating account...' : 'Create Account'}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="border-t border-slate-200 pt-5 md:col-span-5 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              <span>Instant Reviewer Demo Roles</span>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-slate-600">
              Switch directly into any seeded role with pre-populated offers, comparisons, and fraud cases.
            </p>

            {demoModeEnabled ? (
              <div className="space-y-2.5">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(acc.role)}
                    className="flex w-full items-center gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-colors hover:border-teal-700/40 hover:bg-teal-50/40 disabled:opacity-60"
                  >
                    {acc.avatarUrl ? (
                      <img
                        src={acc.avatarUrl}
                        alt={acc.fullName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 shrink-0 rounded-md object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-200 text-xs font-semibold text-slate-700">
                        {acc.fullName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {acc.fullName}
                      </div>
                      <div className="truncate text-[11px] text-slate-600">
                        {roleLabel(acc.role)}
                        {acc.companyName ? ` · ${acc.companyName}` : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                Demo sign-in is disabled in this production deployment. Use standard credentials.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
