import { useEffect, useState } from 'react';
import type { UserPublicProfile, UserRole } from './shared/types.js';
import { AuthModal } from './client/components/AuthModal.js';
import { CandidateWorkspace } from './client/components/CandidateWorkspace.js';
import { PublicVerifyView } from './client/components/PublicVerifyView.js';
import { RecruiterWorkspace } from './client/components/RecruiterWorkspace.js';
import { VerifierAdminWorkspace } from './client/components/VerifierAdminWorkspace.js';
import { apiRequest } from './client/lib/api.js';
import { roleLabel } from './client/lib/format.js';

type ActiveSection = 'verify' | 'candidate' | 'recruiter' | 'verifier';

export default function App() {
  const [user, setUser] = useState<UserPublicProfile | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<UserPublicProfile[]>([]);
  const [demoModeEnabled, setDemoModeEnabled] = useState(true);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [activeSection, setActiveSection] = useState<ActiveSection>('verify');
  const [publicLookupId, setPublicLookupId] = useState('OT-2026-NS8412');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    async function hydrateSession() {
      try {
        const me = await apiRequest<{
          user: UserPublicProfile | null;
          demoModeEnabled: boolean;
        }>('/api/auth/me');
        setUser(me.user);
        setDemoModeEnabled(me.demoModeEnabled);

        if (me.demoModeEnabled) {
          const demoRes = await apiRequest<{ accounts: UserPublicProfile[] }>(
            '/api/auth/demo-accounts'
          );
          setDemoAccounts(demoRes.accounts);
        }
      } catch {
        // remain unauthenticated
      } finally {
        setAuthLoaded(true);
      }
    }
    void hydrateSession();
  }, []);

  function navigateToSection(section: ActiveSection) {
    if (section === 'verify') {
      setActiveSection('verify');
      return;
    }

    const requiredRole: Record<Exclude<ActiveSection, 'verify'>, UserRole> = {
      candidate: 'CANDIDATE',
      recruiter: 'RECRUITER',
      verifier: 'VERIFIER_ADMIN',
    };

    if (!user || user.role !== requiredRole[section]) {
      setActiveSection(section);
      return;
    }

    setActiveSection(section);
  }

  function handleAuthenticated(authenticatedUser: UserPublicProfile) {
    setUser(authenticatedUser);
    if (authenticatedUser.role === 'CANDIDATE') {
      setActiveSection('candidate');
    } else if (authenticatedUser.role === 'RECRUITER') {
      setActiveSection('recruiter');
    } else {
      setActiveSection('verifier');
    }
  }

  async function handleSignOut() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setActiveSection('verify');
    }
  }

  async function handleQuickSwitchRole(role: UserRole) {
    if (!demoModeEnabled) {
      setAuthModalOpen(true);
      return;
    }
    const res = await apiRequest<{ user: UserPublicProfile }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    handleAuthenticated(res.user);
  }

  function handleInspectPublic(verificationId: string) {
    setPublicLookupId(verificationId);
    setActiveSection('verify');
  }

  function renderRoleGate(expectedRole: UserRole, workspaceTitle: string, description: string) {
    return (
      <section className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">{workspaceTitle}</h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        {user && user.role !== expectedRole && (
          <p className="mt-3 text-xs text-amber-800">
            Currently signed in as <strong>{user.fullName}</strong> ({roleLabel(user.role)}).
            Sign in with a {roleLabel(expectedRole)} account to access this workspace.
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {demoModeEnabled && (
            <button
              type="button"
              onClick={() => void handleQuickSwitchRole(expectedRole)}
              className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800"
            >
              Continue as Demo {roleLabel(expectedRole)}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            Sign In / Switch Account
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('verify')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            OfferTrust
          </button>

          {/* Zone 2: 4 concise single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm font-medium md:flex"
          >
            {(
              [
                { id: 'verify', label: 'Verify Offer' },
                { id: 'candidate', label: 'Candidate' },
                { id: 'recruiter', label: 'Recruiter' },
                { id: 'verifier', label: 'Trust Console' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSection(item.id)}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === item.id
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {user.fullName} · {roleLabel(user.role)}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-6 py-2 text-xs font-medium md:hidden">
          {(
            [
              { id: 'verify', label: 'Verify Offer' },
              { id: 'candidate', label: 'Candidate' },
              { id: 'recruiter', label: 'Recruiter' },
              { id: 'verifier', label: 'Trust Console' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateToSection(item.id)}
              className={`whitespace-nowrap shrink-0 ${
                activeSection === item.id ? 'font-semibold text-teal-800' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
        {!authLoaded ? (
          <div className="space-y-4">
            <div className="h-64 animate-pulse rounded-lg bg-slate-200/70" />
            <div className="h-48 animate-pulse rounded-lg bg-slate-200/70" />
          </div>
        ) : activeSection === 'verify' ? (
          <PublicVerifyView
            initialVerificationId={publicLookupId}
            onRequestSignIn={() => setAuthModalOpen(true)}
          />
        ) : activeSection === 'candidate' ? (
          user?.role === 'CANDIDATE' ? (
            <CandidateWorkspace user={user} onInspectPublic={handleInspectPublic} />
          ) : (
            renderRoleGate(
              'CANDIDATE',
              'Candidate Offer Vault',
              'View verified offers addressed to your email, compare compensation breakdowns side by side, respond with audited timestamps, and report suspicious offers.'
            )
          )
        ) : activeSection === 'recruiter' ? (
          user?.role === 'RECRUITER' ? (
            <RecruiterWorkspace user={user} onInspectPublic={handleInspectPublic} />
          ) : (
            renderRoleGate(
              'RECRUITER',
              'Recruiter Issuance Console',
              'Create structured employment offers, seal compensation terms with SHA-256 digests, and manage offer issuance or formal revocations.'
            )
          )
        ) : user?.role === 'VERIFIER_ADMIN' ? (
          <VerifierAdminWorkspace user={user} onInspectPublic={handleInspectPublic} />
        ) : (
          renderRoleGate(
            'VERIFIER_ADMIN',
            'Trust & Safety Verifier Console',
            'Adjudicate candidate fraud reports, verify corporate domain ownership, and audit cryptographic offer seals across the platform.'
          )
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-slate-700">OfferTrust</span>
            <span aria-hidden="true">·</span>
            <span>Transparent &amp; Verified Recruitment Offer Portal</span>
          </div>
          <div className="flex items-center gap-4">
            {user && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="font-medium text-slate-700 hover:text-slate-900 hover:underline"
              >
                Sign Out
              </button>
            )}
            <span>SHA-256 Cryptographic Offer Verification</span>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        demoAccounts={demoAccounts}
        demoModeEnabled={demoModeEnabled}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
