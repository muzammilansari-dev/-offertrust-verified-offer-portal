import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileSearch,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  CompanyRecord,
  PublicVerificationResponse,
  SnapshotTamperCheckResponse,
  WorkMode,
} from '../../shared/types.js';
import { apiRequest, ApiError } from '../lib/api.js';
import {
  calculateFirstYearTotal,
  formatCurrency,
  formatIsoDateTime,
  formatShortDate,
} from '../lib/format.js';
import { DomainTrustMark, OfferStatusMark } from './StatusMark.js';

interface PublicVerifyViewProps {
  initialVerificationId?: string;
  onRequestSignIn: () => void;
}

const SAMPLE_LOOKUPS = [
  { id: 'OT-2026-NS8412', label: 'Verified Offer (NS8412)' },
  { id: 'OT-2026-AG9910', label: 'Unverified Domain (AG9910)' },
  { id: 'OT-2026-VB1180', label: 'Revoked Offer (VB1180)' },
  { id: 'OT-2026-FAKE99', label: 'Unknown ID (FAKE99)' },
];

export function PublicVerifyView({
  initialVerificationId = 'OT-2026-NS8412',
  onRequestSignIn,
}: PublicVerifyViewProps) {
  const [queryId, setQueryId] = useState(initialVerificationId);
  const [result, setResult] = useState<PublicVerificationResponse | null>(null);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Document tamper check fields
  const [checkCompany, setCheckCompany] = useState('');
  const [checkTitle, setCheckTitle] = useState('');
  const [checkBase, setCheckBase] = useState('0');
  const [checkBonus, setCheckBonus] = useState('0');
  const [checkEquity, setCheckEquity] = useState('0');
  const [checkSignOn, setCheckSignOn] = useState('0');
  const [checkJoining, setCheckJoining] = useState('');
  const [checkWorkMode, setCheckWorkMode] = useState<WorkMode>('HYBRID');
  const [tamperResult, setTamperResult] = useState<SnapshotTamperCheckResponse | null>(null);
  const [checkingTamper, setCheckingTamper] = useState(false);

  async function runVerificationLookup(idToLookup: string) {
    const trimmed = idToLookup.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setTamperResult(null);
    try {
      const data = await apiRequest<PublicVerificationResponse>(
        `/api/public/verify/${encodeURIComponent(trimmed)}`
      );
      setResult(data);
      if (data.found && data.offer) {
        setCheckCompany(data.offer.companyName);
        setCheckTitle(data.offer.jobTitle);
        setCheckBase(String(data.offer.compensation.baseSalary));
        setCheckBonus(String(data.offer.compensation.bonus));
        setCheckEquity(String(data.offer.compensation.equityValue));
        setCheckSignOn(String(data.offer.compensation.signOnBonus));
        setCheckJoining(data.offer.joiningDate);
        setCheckWorkMode(data.offer.workMode);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to verify offer right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runVerificationLookup(initialVerificationId);
    void apiRequest<{ companies: CompanyRecord[] }>('/api/public/registry')
      .then((res) => setCompanies(res.companies))
      .catch(() => undefined);
  }, [initialVerificationId]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    void runVerificationLookup(queryId);
  }

  async function handleRunTamperCheck(e: FormEvent) {
    e.preventDefault();
    if (!result?.offer) return;
    setCheckingTamper(true);
    try {
      const res = await apiRequest<SnapshotTamperCheckResponse>('/api/public/verify-integrity', {
        method: 'POST',
        body: JSON.stringify({
          verificationId: result.offer.verificationId,
          companyName: checkCompany,
          jobTitle: checkTitle,
          baseSalary: Number(checkBase),
          bonus: Number(checkBonus),
          equityValue: Number(checkEquity),
          signOnBonus: Number(checkSignOn),
          joiningDate: checkJoining,
          workMode: checkWorkMode,
        }),
      });
      setTamperResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tamper comparison failed.');
    } finally {
      setCheckingTamper(false);
    }
  }

  const verdictStyle = (() => {
    if (!result) return null;
    switch (result.verdict) {
      case 'AUTHENTIC_VERIFIED':
        return {
          container: 'border-emerald-200 bg-emerald-50/70 text-emerald-950',
          icon: <ShieldCheck className="h-6 w-6 text-emerald-700 shrink-0" />,
        };
      case 'AUTHENTIC_UNVERIFIED_DOMAIN':
      case 'EXPIRED':
        return {
          container: 'border-amber-200 bg-amber-50/80 text-amber-950',
          icon: <AlertTriangle className="h-6 w-6 text-amber-700 shrink-0" />,
        };
      case 'REVOKED':
      case 'TAMPER_DETECTED':
      case 'FRAUD_CONFIRMED':
      case 'NOT_FOUND':
        return {
          container: 'border-red-200 bg-red-50/80 text-red-950',
          icon: <ShieldAlert className="h-6 w-6 text-red-700 shrink-0" />,
        };
    }
  })();

  return (
    <div className="space-y-10">
      {/* Hero Split */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7 lg:p-8">
          <div>
            <p className="text-xs font-medium text-teal-800">
              Public Offer Verification Registry · SHA-256 Tamper Detection
            </p>
            <h1 className="mt-2 max-w-xl text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance] sm:text-4xl">
              Verify any job offer before you sign
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Confirm employer domain ownership, inspect cryptographically sealed compensation
              terms, and detect silent post-issuance modifications or fraudulent offer letters in
              seconds.
            </p>

            <form onSubmit={handleSearchSubmit} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <label htmlFor="verification-lookup" className="sr-only">
                Offer Verification ID or Token
              </label>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="verification-lookup"
                  type="text"
                  value={queryId}
                  onChange={(e) => setQueryId(e.target.value)}
                  placeholder="Enter Verification ID (e.g. OT-2026-NS8412)"
                  className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-3 pl-10 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {loading ? 'Verifying...' : 'Verify Offer'}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Test records:</span>
              {SAMPLE_LOOKUPS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setQueryId(sample.id);
                    void runVerificationLookup(sample.id);
                  }}
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    queryId.toUpperCase() === sample.id
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span>Cryptographic SHA-256 Digest</span>
              <span aria-hidden="true">·</span>
              <span>Verified Corporate Domains</span>
              <span aria-hidden="true">·</span>
              <span>Immutable Audit History</span>
            </div>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="font-medium text-teal-800 hover:underline whitespace-nowrap"
            >
              Open Candidate or Recruiter Portal
            </button>
          </div>
        </div>

        <div className="relative min-h-[260px] overflow-hidden rounded-lg border border-slate-200 bg-slate-900 lg:col-span-5">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/offertrust_hero_architecture_1795944544069.jpg"
              alt="Modern verified enterprise corporate atrium"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-800 p-8 text-slate-300">
              <Building2 className="h-12 w-12" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
          <div className="absolute right-0 bottom-0 left-0 p-6 text-white">
            <div className="text-xs font-medium text-slate-300">
              OfferTrust Seal Protocol
            </div>
            <p className="mt-1 text-base font-semibold leading-snug">
              Every issued offer generates an immutable content hash locked to the employer domain.
            </p>
            <div className="mt-3 flex items-center gap-3 font-mono text-xs text-slate-300 tabular-nums">
              <span>{companies.filter((c) => c.verificationStatus === 'VERIFIED_DOMAIN').length} Verified Employers</span>
              <span aria-hidden="true">·</span>
              <span>Zero Silent Edits</span>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Verification Dossier Result */}
      {result && verdictStyle && (
        <section className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 lg:p-8">
          <div className={`flex items-start gap-3.5 rounded-md border p-4 ${verdictStyle.container}`}>
            {verdictStyle.icon}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{result.verdictHeadline}</h2>
                {result.offer && (
                  <span className="font-mono text-xs font-medium tabular-nums">
                    {result.offer.verificationId}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm opacity-90">{result.verdictDetail}</p>
            </div>
          </div>

          {result.found && result.offer && result.integrity && (
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Left: Structured Offer Terms */}
              <div className="space-y-6 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      {result.offer.companyName} · {result.offer.companyDomain}
                    </div>
                    <h3 className="mt-1 text-xl font-bold text-slate-900">
                      {result.offer.jobTitle}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span>{result.offer.department}</span>
                      <span aria-hidden="true">·</span>
                      <span>{result.offer.location}</span>
                      <span aria-hidden="true">·</span>
                      <span>{result.offer.workMode}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <DomainTrustMark status={result.offer.companyVerificationStatus} />
                    <OfferStatusMark status={result.offer.status} />
                  </div>
                </div>

                {result.fraudAlertCount > 0 && (
                  <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                    <span>
                      <strong>{result.fraudAlertCount} community fraud report(s)</strong> have been
                      filed against this Verification ID. Verify directly with the employer&apos;s
                      official domain before taking action.
                    </span>
                  </div>
                )}

                <div>
                  <h4 className="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Verified Compensation Breakdown
                  </h4>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
                      <div className="text-xs text-slate-500">Base Salary</div>
                      <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(
                          result.offer.compensation.baseSalary,
                          result.offer.compensation.currency
                        )}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
                      <div className="text-xs text-slate-500">Target Bonus</div>
                      <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(
                          result.offer.compensation.bonus,
                          result.offer.compensation.currency
                        )}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
                      <div className="text-xs text-slate-500">Annual Equity</div>
                      <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(
                          result.offer.compensation.equityValue,
                          result.offer.compensation.currency
                        )}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-teal-50/60 p-3">
                      <div className="text-xs text-teal-800">First-Year Total</div>
                      <div className="mt-1 font-mono text-base font-semibold text-teal-900 tabular-nums">
                        {formatCurrency(
                          calculateFirstYearTotal(result.offer.compensation),
                          result.offer.compensation.currency
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 border-t border-slate-200 pt-4 text-sm sm:grid-cols-3">
                  <div>
                    <div className="text-xs text-slate-500">Recipient (Masked)</div>
                    <div className="mt-0.5 font-medium text-slate-900">
                      {result.offer.candidateNameMasked}
                    </div>
                    <div className="font-mono text-xs text-slate-500">
                      {result.offer.candidateEmailMasked}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Proposed Start Date</div>
                    <div className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                      {formatShortDate(result.offer.joiningDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Offer Valid Until</div>
                    <div className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                      {formatShortDate(result.offer.validUntil)}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Key Terms Summary
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {result.offer.termsSummary}
                  </p>
                </div>

                {/* Audit Trail */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="mb-2.5 text-xs font-semibold text-slate-500 uppercase">
                    Immutable Lifecycle Audit Trail
                  </div>
                  <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                    {result.offer.auditLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-col justify-between gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <span className="font-medium text-slate-900">{entry.summary}</span>
                          <span className="ml-2 text-slate-500">by {entry.actorName}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {formatIsoDateTime(entry.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Cryptographic Proof + Interactive Tamper Check */}
              <div className="space-y-5 lg:col-span-5">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Lock className="h-4 w-4 text-teal-700" />
                    <span>Cryptographic Verification Proof</span>
                  </div>

                  <dl className="mt-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">SHA-256 Digest Match</dt>
                      <dd className="flex items-center gap-1 font-medium text-slate-900">
                        {result.integrity.hashMatch ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                            <span>Verified</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5 text-red-700" />
                            <span>Mismatch</span>
                          </>
                        )}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Authority HMAC Signature</dt>
                      <dd className="flex items-center gap-1 font-medium text-slate-900">
                        {result.integrity.signatureMatch ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                            <span>Valid Seal</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5 text-red-700" />
                            <span>Invalid</span>
                          </>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Sealed Content Hash (SHA-256)</dt>
                      <dd className="mt-1 break-all rounded border border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-800">
                        {result.integrity.sealedHash}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Issued Timestamp</dt>
                      <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                        {formatIsoDateTime(result.offer.issuedAt)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Interactive Document Field Tamper Detector */}
                <form
                  onSubmit={handleRunTamperCheck}
                  className="rounded-md border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <FileSearch className="h-4 w-4 text-teal-700" />
                    <span>Check PDF / Email Fields for Tampering</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Edit any figure below (for example, lower the base salary) to test how OfferTrust
                    detects post-issuance document alteration.
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div className="col-span-2">
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Job Title on Your Letter
                      </label>
                      <input
                        type="text"
                        value={checkTitle}
                        onChange={(e) => setCheckTitle(e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Base Salary
                      </label>
                      <input
                        type="number"
                        value={checkBase}
                        onChange={(e) => setCheckBase(e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Bonus
                      </label>
                      <input
                        type="number"
                        value={checkBonus}
                        onChange={(e) => setCheckBonus(e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Joining Date
                      </label>
                      <input
                        type="date"
                        value={checkJoining}
                        onChange={(e) => setCheckJoining(e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Work Mode
                      </label>
                      <select
                        value={checkWorkMode}
                        onChange={(e) => setCheckWorkMode(e.target.value as WorkMode)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="REMOTE">REMOTE</option>
                        <option value="HYBRID">HYBRID</option>
                        <option value="ONSITE">ONSITE</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={checkingTamper}
                    className="mt-3 w-full rounded border border-slate-300 bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                  >
                    {checkingTamper ? 'Checking Hash...' : 'Run Integrity Check'}
                  </button>

                  {tamperResult && (
                    <div
                      className={`mt-3 rounded border p-3 text-xs ${
                        tamperResult.matches
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-red-200 bg-red-50 text-red-900'
                      }`}
                    >
                      {tamperResult.matches ? (
                        <div className="font-medium">
                          All submitted fields match the sealed cryptographic hash identically.
                        </div>
                      ) : (
                        <div>
                          <div className="font-semibold">
                            Tampering Detected: {tamperResult.mismatchedFields.length} field(s) do
                            not match the official sealed offer.
                          </div>
                          <ul className="mt-2 space-y-1">
                            {tamperResult.mismatchedFields.map((m) => (
                              <li key={m.field} className="font-mono text-[11px]">
                                {m.field}: Official "{m.officialValue}" vs Submitted "
                                {m.submittedValue}"
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </form>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Public Employer Domain Registry */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Employer Domain Verification Registry
            </h2>
            <p className="text-xs text-slate-500">
              Verify whether an offer sender domain belongs to an audited corporate signatory
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {companies.length} Registered Organizations
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-6 py-3">Employer</th>
                <th className="px-6 py-3">Official Domain</th>
                <th className="px-6 py-3">Industry</th>
                <th className="px-6 py-3">Headquarters</th>
                <th className="px-6 py-3">Verification Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {companies.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-medium text-slate-900">{c.name}</td>
                  <td className="px-6 py-3 font-mono text-slate-700">{c.domain}</td>
                  <td className="px-6 py-3 text-slate-600">{c.industry}</td>
                  <td className="px-6 py-3 text-slate-600">{c.headquarters}</td>
                  <td className="px-6 py-3">
                    <DomainTrustMark status={c.verificationStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
