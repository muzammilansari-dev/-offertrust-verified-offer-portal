import {
  Ban,
  Building2,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  CompanyRecord,
  CompanyVerificationStatus,
  FraudReportRecord,
  FraudReportStatus,
  IntegrityCheckResult,
  OfferRecord,
  UserPublicProfile,
} from '../../shared/types.js';
import { apiRequest, ApiError } from '../lib/api.js';
import {
  calculateFirstYearTotal,
  formatCurrency,
  formatIsoDateTime,
  fraudReasonLabel,
} from '../lib/format.js';
import { DomainTrustMark, FraudStatusMark, OfferStatusMark } from './StatusMark.js';

interface EnrichedOffer extends OfferRecord {
  integrity: IntegrityCheckResult | null;
}

interface VerifierAdminWorkspaceProps {
  user: UserPublicProfile;
  onInspectPublic: (verificationId: string) => void;
}

export function VerifierAdminWorkspace({
  user,
  onInspectPublic,
}: VerifierAdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'reports' | 'companies' | 'ledger'>('reports');
  const [reports, setReports] = useState<FraudReportRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [offers, setOffers] = useState<EnrichedOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Report resolution modal
  const [reviewTarget, setReviewTarget] = useState<FraudReportRecord | null>(null);
  const [reviewStatus, setReviewStatus] = useState<Exclude<FraudReportStatus, 'OPEN'>>(
    'INVESTIGATING'
  );
  const [reviewNotes, setReviewNotes] = useState('');
  const [revokeLinked, setRevokeLinked] = useState(false);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [repRes, compRes, offRes] = await Promise.all([
        apiRequest<{ reports: FraudReportRecord[] }>('/api/reports'),
        apiRequest<{ companies: CompanyRecord[] }>('/api/companies'),
        apiRequest<{ offers: EnrichedOffer[] }>('/api/offers'),
      ]);
      setReports(repRes.reports);
      setCompanies(compRes.companies);
      setOffers(offRes.offers);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load Trust & Safety data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [user.id]);

  function openReviewModal(report: FraudReportRecord) {
    setReviewTarget(report);
    setReviewStatus(
      report.status === 'OPEN' ? 'INVESTIGATING' : (report.status as Exclude<FraudReportStatus, 'OPEN'>)
    );
    setReviewNotes(report.resolutionNotes || '');
    setRevokeLinked(false);
  }

  async function handleSaveReportReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/api/reports/${reviewTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: reviewStatus,
          resolutionNotes: reviewNotes,
          revokeLinkedOffer: revokeLinked,
        }),
      });
      setReviewTarget(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update report.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCompanyStatusChange(
    companyId: string,
    verificationStatus: CompanyVerificationStatus
  ) {
    setError(null);
    try {
      await apiRequest(`/api/companies/${companyId}/verification`, {
        method: 'PATCH',
        body: JSON.stringify({
          verificationStatus,
          notes: `Updated by Verifier Admin (${user.fullName}).`,
        }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update company verification.');
    }
  }

  const openReportCount = reports.filter(
    (r) => r.status === 'OPEN' || r.status === 'INVESTIGATING'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-6 py-4">
        <div className="flex items-center gap-3.5">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-md border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-slate-100 text-sm font-semibold text-slate-700">
              {user.fullName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold text-slate-900">Trust & Safety Verifier Console</h1>
            <p className="text-xs text-slate-600">
              {user.fullName} · Domain Registry Authority & Fraud Adjudication
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              activeTab === 'reports'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Fraud Queue ({openReportCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('companies')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              activeTab === 'companies'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Domain Registry ({companies.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              activeTab === 'ledger'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Offer Audit Ledger ({offers.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 animate-pulse rounded bg-slate-100" />
          ))}
        </div>
      ) : activeTab === 'reports' ? (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Suspicious & Fraudulent Offer Investigations
              </h2>
              <p className="text-xs text-slate-500">
                Adjudicate candidate reports and revoke compromised offers
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Verification ID</th>
                  <th className="px-5 py-3 font-medium">Claimed Employer</th>
                  <th className="px-5 py-3 font-medium">Reporter & Category</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">
                      {r.verificationId}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {r.reportedCompanyName}
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-slate-900">{r.reporterName}</div>
                      <div className="text-[11px] text-slate-500">
                        {fraudReasonLabel(r.reasonCategory)}
                      </div>
                    </td>
                    <td className="max-w-sm px-5 py-3 text-slate-600">
                      <p className="line-clamp-2">{r.description}</p>
                    </td>
                    <td className="px-5 py-3">
                      <FraudStatusMark status={r.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openReviewModal(r)}
                        className="rounded border border-slate-300 px-3 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
                      >
                        Review Case
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : activeTab === 'companies' ? (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Corporate Domain Verification Authority
              </h2>
              <p className="text-xs text-slate-500">
                Approve verified corporate domains or suspend suspicious entities
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Organization</th>
                  <th className="px-5 py-3 font-medium">Domain</th>
                  <th className="px-5 py-3 font-medium">Industry / HQ</th>
                  <th className="px-5 py-3 font-medium">Trust Status</th>
                  <th className="px-5 py-3 text-right font-medium">Verification Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {companies.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        <span>{c.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-700">{c.domain}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {c.industry} · {c.headquarters}
                    </td>
                    <td className="px-5 py-3">
                      <DomainTrustMark status={c.verificationStatus} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {c.verificationStatus !== 'VERIFIED_DOMAIN' && (
                          <button
                            type="button"
                            onClick={() => handleCompanyStatusChange(c.id, 'VERIFIED_DOMAIN')}
                            className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-teal-800"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>Verify Domain</span>
                          </button>
                        )}
                        {c.verificationStatus !== 'SUSPENDED' && (
                          <button
                            type="button"
                            onClick={() => handleCompanyStatusChange(c.id, 'SUSPENDED')}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                          >
                            <Ban className="h-3 w-3" />
                            <span>Suspend</span>
                          </button>
                        )}
                        {c.verificationStatus === 'SUSPENDED' && (
                          <button
                            type="button"
                            onClick={() => handleCompanyStatusChange(c.id, 'UNVERIFIED')}
                            className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Restore Unverified
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Global Cryptographic Offer Audit Ledger
              </h2>
              <p className="text-xs text-slate-500">
                Live SHA-256 digest & HMAC verification status across all issued offers
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Verification ID</th>
                  <th className="px-5 py-3 font-medium">Employer & Domain</th>
                  <th className="px-5 py-3 font-medium">Candidate & Role</th>
                  <th className="px-5 py-3 text-right font-medium">Total Comp</th>
                  <th className="px-5 py-3 font-medium">Lifecycle</th>
                  <th className="px-5 py-3 font-medium">Cryptographic Seal</th>
                  <th className="px-5 py-3 text-right font-medium">Public Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {offers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">
                      {o.verificationId}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{o.companyName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{o.companyDomain}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{o.candidateName}</div>
                      <div className="text-[11px] text-slate-500">{o.jobTitle}</div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(
                        calculateFirstYearTotal(o.compensation),
                        o.compensation.currency
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <OfferStatusMark status={o.status} />
                    </td>
                    <td className="px-5 py-3">
                      {o.status === 'DRAFT' ? (
                        <span className="text-slate-500">Unsealed Draft</span>
                      ) : o.integrity?.valid ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Intact</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-red-700">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>Mismatch</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {o.status !== 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => onInspectPublic(o.verificationId)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Verify</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Fraud Case Review Modal */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Adjudicate Report · {reviewTarget.verificationId}
                </h2>
                <p className="text-xs text-slate-500">
                  Submitted {formatIsoDateTime(reviewTarget.createdAt)} by{' '}
                  {reviewTarget.reporterName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveReportReview} className="space-y-4 p-6">
              <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  {reviewTarget.reportedCompanyName} · {fraudReasonLabel(reviewTarget.reasonCategory)}
                </div>
                <p className="mt-1">{reviewTarget.description}</p>
                {reviewTarget.evidenceNotes && (
                  <p className="mt-1.5 text-slate-500">Evidence: {reviewTarget.evidenceNotes}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Determination Status
                </label>
                <select
                  value={reviewStatus}
                  onChange={(e) =>
                    setReviewStatus(e.target.value as Exclude<FraudReportStatus, 'OPEN'>)
                  }
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                >
                  <option value="INVESTIGATING">Investigating</option>
                  <option value="CONFIRMED_FRAUD">Confirmed Fraud</option>
                  <option value="DISMISSED">Dismissed (False Alarm)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Resolution Notes
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Document investigation findings and candidate guidance..."
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {reviewTarget.offerId && (
                <label className="flex items-center gap-2 text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={revokeLinked}
                    onChange={(e) => setRevokeLinked(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-red-700"
                  />
                  <span>Immediately revoke linked offer ({reviewTarget.verificationId})</span>
                </label>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="rounded border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Determination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
