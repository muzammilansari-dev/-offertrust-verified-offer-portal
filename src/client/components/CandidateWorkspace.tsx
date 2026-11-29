import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Flag,
  Lock,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  FraudReasonCategory,
  FraudReportRecord,
  IntegrityCheckResult,
  OfferRecord,
  UserPublicProfile,
} from '../../shared/types.js';
import { apiRequest, ApiError } from '../lib/api.js';
import {
  calculateFirstYearTotal,
  formatCurrency,
  formatIsoDateTime,
  formatShortDate,
  fraudReasonLabel,
} from '../lib/format.js';
import { DomainTrustMark, FraudStatusMark, OfferStatusMark } from './StatusMark.js';

interface EnrichedOffer extends OfferRecord {
  integrity: IntegrityCheckResult | null;
}

interface CandidateWorkspaceProps {
  user: UserPublicProfile;
  onInspectPublic: (verificationId: string) => void;
}

export function CandidateWorkspace({ user, onInspectPublic }: CandidateWorkspaceProps) {
  const [offers, setOffers] = useState<EnrichedOffer[]>([]);
  const [reports, setReports] = useState<FraudReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'ISSUED' | 'ACCEPTED' | 'CLOSED'>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Decision modal / inline note
  const [decisionNote, setDecisionNote] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // Report modal
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportVerificationId, setReportVerificationId] = useState('');
  const [reportCompany, setReportCompany] = useState('');
  const [reportCategory, setReportCategory] = useState<FraudReasonCategory>('UPFRONT_FEE_OR_WIRE');
  const [reportDesc, setReportDesc] = useState('');
  const [reportEvidence, setReportEvidence] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [offersRes, reportsRes] = await Promise.all([
        apiRequest<{ offers: EnrichedOffer[] }>('/api/offers'),
        apiRequest<{ reports: FraudReportRecord[] }>('/api/reports'),
      ]);
      setOffers(offersRes.offers);
      setReports(reportsRes.reports);
      if (offersRes.offers.length > 0 && !selectedId) {
        setSelectedId(offersRes.offers[0].id);
        setCompareIds(offersRes.offers.slice(0, 2).map((o) => o.id));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load candidate offers.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [user.id]);

  const filteredOffers = useMemo(() => {
    return offers.filter((o) => {
      if (filter === 'ISSUED') return o.status === 'ISSUED';
      if (filter === 'ACCEPTED') return o.status === 'ACCEPTED';
      if (filter === 'CLOSED') {
        return o.status === 'DECLINED' || o.status === 'REVOKED' || o.status === 'EXPIRED';
      }
      return true;
    });
  }, [offers, filter]);

  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedId) || filteredOffers[0] || null,
    [offers, filteredOffers, selectedId]
  );

  const comparedOffers = useMemo(
    () => offers.filter((o) => compareIds.includes(o.id)),
    [offers, compareIds]
  );

  function toggleCompare(offerId: string) {
    setCompareIds((prev) =>
      prev.includes(offerId) ? prev.filter((id) => id !== offerId) : [...prev, offerId].slice(0, 4)
    );
  }

  async function handleRespond(offerId: string, decision: 'ACCEPTED' | 'DECLINED') {
    setSubmittingDecision(true);
    setError(null);
    try {
      await apiRequest(`/api/offers/${offerId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision, note: decisionNote.trim() || undefined }),
      });
      setDecisionNote('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to record offer response.');
    } finally {
      setSubmittingDecision(false);
    }
  }

  function openReportForOffer(offer?: EnrichedOffer) {
    setReportVerificationId(offer?.verificationId || '');
    setReportCompany(offer?.companyName || '');
    setReportCategory(
      offer?.companyVerificationStatus === 'UNVERIFIED'
        ? 'UPFRONT_FEE_OR_WIRE'
        : 'DOMAIN_IMPERSONATION'
    );
    setReportDesc('');
    setReportEvidence('');
    setReportModalOpen(true);
  }

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault();
    setSubmittingReport(true);
    setError(null);
    try {
      await apiRequest('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          verificationId: reportVerificationId,
          reportedCompanyName: reportCompany,
          reasonCategory: reportCategory,
          description: reportDesc,
          evidenceNotes: reportEvidence || undefined,
        }),
      });
      setReportModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit fraud report.');
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header strip */}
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
            <h1 className="text-lg font-bold text-slate-900">Candidate Offer Vault</h1>
            <p className="text-xs text-slate-600">
              {user.fullName} · <span className="font-mono">{user.email}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCompare((v) => !v)}
            disabled={compareIds.length < 2}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              showCompare
                ? 'border-teal-700 bg-teal-50 text-teal-900'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>Compare Offers ({compareIds.length})</span>
          </button>
          <button
            type="button"
            onClick={() => openReportForOffer()}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800 transition-colors hover:bg-red-100 whitespace-nowrap"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Report Suspicious Offer</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Side-by-Side Comparison Matrix */}
      {showCompare && comparedOffers.length >= 2 && (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Side-by-Side Offer Comparison Matrix
              </h2>
              <p className="text-xs text-slate-500">
                Compare total first-year compensation, domain verification status, and work terms
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCompare(false)}
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Close comparison matrix"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-44 px-5 py-3 font-medium text-slate-500">Term</th>
                  {comparedOffers.map((o) => (
                    <th key={o.id} className="px-5 py-3 font-semibold text-slate-900">
                      <div>{o.companyName}</div>
                      <div className="font-normal text-slate-500">{o.jobTitle}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Domain Verification</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5">
                      <DomainTrustMark status={o.companyVerificationStatus} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Offer Status</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5">
                      <OfferStatusMark status={o.status} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Base Salary</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5 font-mono text-slate-900 tabular-nums">
                      {formatCurrency(o.compensation.baseSalary, o.compensation.currency)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Annual Bonus</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5 font-mono text-slate-900 tabular-nums">
                      {formatCurrency(o.compensation.bonus, o.compensation.currency)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Annual Equity</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5 font-mono text-slate-900 tabular-nums">
                      {formatCurrency(o.compensation.equityValue, o.compensation.currency)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Sign-On Bonus</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5 font-mono text-slate-900 tabular-nums">
                      {formatCurrency(o.compensation.signOnBonus, o.compensation.currency)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-teal-50/40">
                  <td className="px-5 py-2.5 font-semibold text-teal-900">First-Year Total</td>
                  {comparedOffers.map((o) => (
                    <td
                      key={o.id}
                      className="px-5 py-2.5 font-mono text-sm font-bold text-teal-900 tabular-nums"
                    >
                      {formatCurrency(calculateFirstYearTotal(o.compensation), o.compensation.currency)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Location & Mode</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5 text-slate-800">
                      {o.location} · {o.workMode}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-600">Joining / Deadline</td>
                  {comparedOffers.map((o) => (
                    <td key={o.id} className="px-5 py-2.5 font-mono text-slate-700 tabular-nums">
                      Start {formatShortDate(o.joiningDate)} · Due {formatShortDate(o.validUntil)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Main Master-Detail Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left List */}
        <div className="rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'ISSUED', label: 'Action Needed' },
                  { id: 'ACCEPTED', label: 'Accepted' },
                  { id: 'CLOSED', label: 'Closed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-20 animate-pulse rounded-md bg-slate-100" />
              ))}
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-900">No offers in this view</p>
              <p className="mt-1 text-xs text-slate-500">
                Offers issued to {user.email} will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredOffers.map((offer) => {
                const isSelected = selectedOffer?.id === offer.id;
                const isCompared = compareIds.includes(offer.id);
                return (
                  <div
                    key={offer.id}
                    className={`p-4 transition-colors ${
                      isSelected ? 'bg-teal-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedId(offer.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="truncate font-medium text-slate-700">
                            {offer.companyName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{offer.verificationId}</span>
                        </div>
                        <div className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                          {offer.jobTitle}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <OfferStatusMark status={offer.status} />
                          <DomainTrustMark status={offer.companyVerificationStatus} />
                        </div>
                      </button>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(
                            calculateFirstYearTotal(offer.compensation),
                            offer.compensation.currency
                          )}
                        </span>
                        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                          <input
                            type="checkbox"
                            checked={isCompared}
                            onChange={() => toggleCompare(offer.id)}
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-teal-700"
                          />
                          <span>Compare</span>
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Inspector */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7">
          {!selectedOffer ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Select an offer on the left to inspect its cryptographic seal and terms.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-800">{selectedOffer.companyName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{selectedOffer.companyDomain}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{selectedOffer.verificationId}</span>
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {selectedOffer.jobTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {selectedOffer.department} · {selectedOffer.location} · {selectedOffer.workMode}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <DomainTrustMark status={selectedOffer.companyVerificationStatus} />
                  <OfferStatusMark status={selectedOffer.status} />
                </div>
              </div>

              {selectedOffer.companyVerificationStatus !== 'VERIFIED_DOMAIN' && (
                <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <span className="font-semibold">Unverified Employer Domain Warning:</span> This
                    offer originated from <span className="font-mono">{selectedOffer.companyDomain}</span>,
                    which has not passed domain verification. Never pay upfront fees, deposits, or
                    share banking credentials.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-slate-200 p-3">
                  <div className="text-xs text-slate-500">Base Salary</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(
                      selectedOffer.compensation.baseSalary,
                      selectedOffer.compensation.currency
                    )}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 p-3">
                  <div className="text-xs text-slate-500">Bonus</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(
                      selectedOffer.compensation.bonus,
                      selectedOffer.compensation.currency
                    )}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 p-3">
                  <div className="text-xs text-slate-500">Annual Equity</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(
                      selectedOffer.compensation.equityValue,
                      selectedOffer.compensation.currency
                    )}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-teal-50/50 p-3">
                  <div className="text-xs text-teal-800">First-Year Total</div>
                  <div className="mt-1 font-mono text-sm font-bold text-teal-900 tabular-nums">
                    {formatCurrency(
                      calculateFirstYearTotal(selectedOffer.compensation),
                      selectedOffer.compensation.currency
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-200 pt-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">Recruiter Contact</span>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {selectedOffer.recruiterName}
                  </div>
                  <div className="font-mono text-slate-500">{selectedOffer.recruiterEmail}</div>
                </div>
                <div>
                  <span className="text-slate-500">Proposed Start Date</span>
                  <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {formatShortDate(selectedOffer.joiningDate)}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Offer Valid Until</span>
                  <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {formatShortDate(selectedOffer.validUntil)}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase">Offer Terms</div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {selectedOffer.termsSummary}
                </p>
              </div>

              {selectedOffer.integrity && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    {selectedOffer.integrity.valid ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-red-700" />
                    )}
                    <span className="font-medium text-slate-900">
                      {selectedOffer.integrity.valid
                        ? 'Cryptographic SHA-256 seal intact'
                        : 'Integrity warning detected'}
                    </span>
                    <span className="hidden font-mono text-slate-500 sm:inline">
                      ({selectedOffer.contentHash?.slice(0, 14)}...)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectPublic(selectedOffer.verificationId)}
                    className="font-medium text-teal-800 hover:underline whitespace-nowrap"
                  >
                    Open Public Proof
                  </button>
                </div>
              )}

              {/* Candidate Decision Controls */}
              {selectedOffer.status === 'ISSUED' && (
                <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-semibold text-slate-900">
                    Respond to This Offer
                  </div>
                  <input
                    type="text"
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Optional note for the recruiter (e.g. confirmed start date)"
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={submittingDecision}
                        onClick={() => handleRespond(selectedOffer.id, 'ACCEPTED')}
                        className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Accept Offer</span>
                      </button>
                      <button
                        type="button"
                        disabled={submittingDecision}
                        onClick={() => handleRespond(selectedOffer.id, 'DECLINED')}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Decline Offer</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => openReportForOffer(selectedOffer)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>Report Suspicious Offer</span>
                    </button>
                  </div>
                </div>
              )}

              {selectedOffer.respondedAt && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                  <span className="font-medium text-slate-900">
                    Responded ({selectedOffer.status})
                  </span>{' '}
                  on{' '}
                  <span className="font-mono tabular-nums">
                    {formatIsoDateTime(selectedOffer.respondedAt)}
                  </span>
                  {selectedOffer.candidateResponseNote && (
                    <span className="mt-1 block text-slate-600">
                      Note: &ldquo;{selectedOffer.candidateResponseNote}&rdquo;
                    </span>
                  )}
                </div>
              )}

              {selectedOffer.status === 'REVOKED' && (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                  <span className="font-semibold">Revoked</span> on{' '}
                  <span className="font-mono tabular-nums">
                    {formatIsoDateTime(selectedOffer.revokedAt)}
                  </span>
                  {selectedOffer.revocationReason && (
                    <span className="mt-1 block">Reason: {selectedOffer.revocationReason}</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Candidate's Submitted Fraud Reports */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              My Fraud & Suspicious Offer Reports
            </h2>
            <p className="text-xs text-slate-500">
              Track Trust & Safety investigations for offers you flagged
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {reports.length} Report(s)
          </span>
        </div>

        {reports.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            You have not submitted any suspicious offer reports.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-medium">Verification ID</th>
                  <th className="px-6 py-3 font-medium">Company Claimed</th>
                  <th className="px-6 py-3 font-medium">Category</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Reviewer Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-3 font-mono font-medium text-slate-900">
                      {r.verificationId}
                    </td>
                    <td className="px-6 py-3 text-slate-800">{r.reportedCompanyName}</td>
                    <td className="px-6 py-3 text-slate-600">
                      {fraudReasonLabel(r.reasonCategory)}
                    </td>
                    <td className="px-6 py-3">
                      <FraudStatusMark status={r.status} />
                    </td>
                    <td className="max-w-md px-6 py-3 text-slate-600">
                      {r.resolutionNotes || 'Awaiting Trust & Safety review'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Report Modal */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-red-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Report Suspicious or Fraudulent Offer
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Verification ID / Ref
                  </label>
                  <input
                    type="text"
                    required
                    value={reportVerificationId}
                    onChange={(e) => setReportVerificationId(e.target.value)}
                    placeholder="OT-2026-XXXXXX"
                    className="w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Claimed Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={reportCompany}
                    onChange={(e) => setReportCompany(e.target.value)}
                    placeholder="Company name on letter"
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Fraud Indicator Category
                </label>
                <select
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value as FraudReasonCategory)}
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                >
                  <option value="UPFRONT_FEE_OR_WIRE">Upfront Fee / Wire Request</option>
                  <option value="DOMAIN_IMPERSONATION">Domain Impersonation / Spoofed Email</option>
                  <option value="UNEXPECTED_OFFER_NO_INTERVIEW">
                    Unsolicited Offer Without Interview
                  </option>
                  <option value="TERM_TAMPERING">Post-Issuance Term Discrepancy</option>
                  <option value="SENSITIVE_DOCUMENT_PHISHING">
                    Sensitive Document Phishing (SSN / Bank)
                  </option>
                  <option value="OTHER">Other Suspicious Conduct</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Incident Description
                </label>
                <textarea
                  required
                  minLength={12}
                  rows={3}
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  placeholder="Explain what happened, sender email domain, or suspicious clauses..."
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Evidence Notes (Optional)
                </label>
                <input
                  type="text"
                  value={reportEvidence}
                  onChange={(e) => setReportEvidence(e.target.value)}
                  placeholder="Sender domain, requested amount, or discrepancy details"
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="rounded border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Fraud Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
