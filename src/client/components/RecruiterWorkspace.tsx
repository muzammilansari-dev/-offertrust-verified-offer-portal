import {
  Ban,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  CompanyRecord,
  IntegrityCheckResult,
  OfferRecord,
  UserPublicProfile,
  WorkMode,
} from '../../shared/types.js';
import { apiRequest, ApiError } from '../lib/api.js';
import {
  calculateFirstYearTotal,
  formatCurrency,
  formatShortDate,
} from '../lib/format.js';
import { DomainTrustMark, OfferStatusMark } from './StatusMark.js';

interface EnrichedOffer extends OfferRecord {
  integrity: IntegrityCheckResult | null;
}

interface RecruiterWorkspaceProps {
  user: UserPublicProfile;
  onInspectPublic: (verificationId: string) => void;
}

function defaultDatePlus(days: number): string {
  const dt = new Date(Date.now() + days * 86400000);
  return dt.toISOString().slice(0, 10);
}

export function RecruiterWorkspace({ user, onInspectPublic }: RecruiterWorkspaceProps) {
  const [offers, setOffers] = useState<EnrichedOffer[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [baseSalary, setBaseSalary] = useState('175000');
  const [bonus, setBonus] = useState('20000');
  const [equityValue, setEquityValue] = useState('30000');
  const [signOnBonus, setSignOnBonus] = useState('10000');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'SGD'>('USD');
  const [location, setLocation] = useState('San Francisco, CA');
  const [workMode, setWorkMode] = useState<WorkMode>('HYBRID');
  const [joiningDate, setJoiningDate] = useState(defaultDatePlus(30));
  const [validUntil, setValidUntil] = useState(defaultDatePlus(14));
  const [termsSummary, setTermsSummary] = useState(
    'Full-time exempt role with standard 4-year equity vesting schedule, comprehensive health benefits, and 401(k) match.'
  );
  const [submitting, setSubmitting] = useState(false);

  // Revoke modal
  const [revokeTarget, setRevokeTarget] = useState<EnrichedOffer | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [offersRes, compRes] = await Promise.all([
        apiRequest<{ offers: EnrichedOffer[] }>('/api/offers'),
        apiRequest<{ companies: CompanyRecord[] }>('/api/companies'),
      ]);
      setOffers(offersRes.offers);
      setCompanies(compRes.companies);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load recruiter offers.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [user.id]);

  const myCompany = useMemo(
    () => companies.find((c) => c.id === user.companyId) || null,
    [companies, user.companyId]
  );

  const filteredOffers = useMemo(() => {
    return offers.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          o.candidateName.toLowerCase().includes(q) ||
          o.candidateEmail.toLowerCase().includes(q) ||
          o.jobTitle.toLowerCase().includes(q) ||
          o.verificationId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [offers, statusFilter, search]);

  function openCreateModal() {
    setEditingOfferId(null);
    setCandidateName('');
    setCandidateEmail('');
    setJobTitle('');
    setDepartment('Engineering');
    setBaseSalary('175000');
    setBonus('20000');
    setEquityValue('30000');
    setSignOnBonus('10000');
    setCurrency('USD');
    setLocation('San Francisco, CA');
    setWorkMode('HYBRID');
    setJoiningDate(defaultDatePlus(30));
    setValidUntil(defaultDatePlus(14));
    setTermsSummary(
      'Full-time exempt role with standard 4-year equity vesting schedule, comprehensive health benefits, and 401(k) match.'
    );
    setFormOpen(true);
  }

  function openEditDraftModal(offer: EnrichedOffer) {
    setEditingOfferId(offer.id);
    setCandidateName(offer.candidateName);
    setCandidateEmail(offer.candidateEmail);
    setJobTitle(offer.jobTitle);
    setDepartment(offer.department);
    setBaseSalary(String(offer.compensation.baseSalary));
    setBonus(String(offer.compensation.bonus));
    setEquityValue(String(offer.compensation.equityValue));
    setSignOnBonus(String(offer.compensation.signOnBonus));
    setCurrency(offer.compensation.currency as typeof currency);
    setLocation(offer.location);
    setWorkMode(offer.workMode);
    setJoiningDate(offer.joiningDate);
    setValidUntil(offer.validUntil);
    setTermsSummary(offer.termsSummary);
    setFormOpen(true);
  }

  async function submitOffer(e: FormEvent, issueImmediately: boolean) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        candidateName,
        candidateEmail,
        jobTitle,
        department,
        compensation: {
          baseSalary: Number(baseSalary),
          bonus: Number(bonus),
          equityValue: Number(equityValue),
          signOnBonus: Number(signOnBonus),
          currency,
          payFrequency: 'ANNUAL',
        },
        location,
        workMode,
        joiningDate,
        validUntil,
        termsSummary,
      };

      if (editingOfferId) {
        await apiRequest(`/api/offers/${editingOfferId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (issueImmediately) {
          await apiRequest(`/api/offers/${editingOfferId}/issue`, { method: 'POST' });
        }
      } else {
        await apiRequest('/api/offers', {
          method: 'POST',
          body: JSON.stringify({ ...payload, issueImmediately }),
        });
      }

      setFormOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save offer.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleIssueDraft(offerId: string) {
    setError(null);
    try {
      await apiRequest(`/api/offers/${offerId}/issue`, { method: 'POST' });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to issue offer.');
    }
  }

  async function handleConfirmRevoke(e: FormEvent) {
    e.preventDefault();
    if (!revokeTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/api/offers/${revokeTarget.id}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: revokeReason }),
      });
      setRevokeTarget(null);
      setRevokeReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke offer.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyId(id: string) {
    void navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">Recruiter Issuance Console</h1>
              {myCompany && <DomainTrustMark status={myCompany.verificationStatus} />}
            </div>
            <p className="text-xs text-slate-600">
              {user.fullName} · {myCompany?.name || user.companyName || 'Employer'} (
              <span className="font-mono">{myCompany?.domain || user.email.split('@')[1]}</span>)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create Verified Offer</span>
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
          {['ALL', 'DRAFT', 'ISSUED', 'ACCEPTED', 'DECLINED', 'REVOKED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'ALL' ? 'All Offers' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search candidate, role, or OT-ID..."
          className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none sm:w-64"
        />
      </div>

      {/* Offers Ledger Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : filteredOffers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">No offers match your filter</p>
            <p className="mt-1 text-xs text-slate-500">
              Create a new structured offer to seal terms with a SHA-256 verification digest.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
            >
              Create First Offer
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Verification ID</th>
                  <th className="px-5 py-3 font-medium">Candidate</th>
                  <th className="px-5 py-3 font-medium">Role & Mode</th>
                  <th className="px-5 py-3 text-right font-medium">First-Year Comp</th>
                  <th className="px-5 py-3 font-medium">Valid Until</th>
                  <th className="px-5 py-3 font-medium">Lifecycle</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOffers.map((offer) => (
                  <tr key={offer.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-medium text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{offer.verificationId}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyId(offer.verificationId)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Copy Verification ID"
                        >
                          {copiedId === offer.verificationId ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{offer.candidateName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {offer.candidateEmail}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{offer.jobTitle}</div>
                      <div className="text-[11px] text-slate-500">
                        {offer.location} · {offer.workMode}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(
                        calculateFirstYearTotal(offer.compensation),
                        offer.compensation.currency
                      )}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-700 tabular-nums">
                      {formatShortDate(offer.validUntil)}
                    </td>
                    <td className="px-5 py-3">
                      <OfferStatusMark status={offer.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {offer.status === 'DRAFT' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditDraftModal(offer)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleIssueDraft(offer.id)}
                              className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-teal-800"
                            >
                              <Send className="h-3 w-3" />
                              <span>Seal & Issue</span>
                            </button>
                          </>
                        )}
                        {offer.status !== 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => onInspectPublic(offer.verificationId)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Proof</span>
                          </button>
                        )}
                        {(offer.status === 'ISSUED' || offer.status === 'ACCEPTED') && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokeTarget(offer);
                              setRevokeReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                          >
                            <Ban className="h-3 w-3" />
                            <span>Revoke</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit Draft Offer Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {editingOfferId ? 'Edit Draft Offer' : 'Create Structured Verified Offer'}
                </h2>
                <p className="text-xs text-slate-500">
                  Once issued, core compensation and role terms are cryptographically locked
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form className="space-y-4 p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Candidate Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="Ananya Sharma"
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Candidate Email
                  </label>
                  <input
                    type="email"
                    required
                    value={candidateEmail}
                    onChange={(e) => setCandidateEmail(e.target.value)}
                    placeholder="candidate@example.com"
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Job Title
                  </label>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Senior Distributed Systems Engineer"
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Compensation Breakdown
                  </span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as typeof currency)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="INR">INR</option>
                    <option value="CAD">CAD</option>
                    <option value="SGD">SGD</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Annual Base</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={baseSalary}
                      onChange={(e) => setBaseSalary(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Target Bonus</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={bonus}
                      onChange={(e) => setBonus(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Annual Equity</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={equityValue}
                      onChange={(e) => setEquityValue(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-600">Sign-On Bonus</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={signOnBonus}
                      onChange={(e) => setSignOnBonus(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">Location</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Work Mode</label>
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="HYBRID">HYBRID</option>
                    <option value="REMOTE">REMOTE</option>
                    <option value="ONSITE">ONSITE</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    required
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Offer Valid Until
                  </label>
                  <input
                    type="date"
                    required
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Key Terms Summary
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={2}
                    value={termsSummary}
                    onChange={(e) => setTermsSummary(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => void submitOffer(e, false)}
                  className="rounded border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => void submitOffer(e, true)}
                  className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Sealing...' : 'Seal & Issue Offer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revoke Offer Modal */}
      {revokeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Revoke Offer {revokeTarget.verificationId}
              </h2>
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmRevoke} className="space-y-4 p-6">
              <p className="text-xs text-slate-600">
                Revocation is permanently logged in the public verification record and audit trail
                for {revokeTarget.candidateName}.
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Formal Revocation Reason
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="Provide an auditable reason (e.g. role requisition closed or compliance issue)"
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="rounded border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-60"
                >
                  Confirm Revocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
