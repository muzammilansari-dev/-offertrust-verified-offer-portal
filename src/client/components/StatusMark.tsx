import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  CompanyVerificationStatus,
  FraudReportStatus,
  OfferStatus,
} from '../../shared/types.js';
import {
  companyVerificationLabel,
  fraudStatusLabel,
  offerStatusLabel,
} from '../lib/format.js';

export function OfferStatusMark({ status }: { status: OfferStatus }) {
  const styles: Record<OfferStatus, string> = {
    DRAFT: 'border-slate-300 bg-slate-100 text-slate-700',
    ISSUED: 'border-teal-700/25 bg-teal-50 text-teal-800',
    ACCEPTED: 'border-emerald-700/25 bg-emerald-50 text-emerald-800',
    DECLINED: 'border-slate-300 bg-slate-100 text-slate-700',
    EXPIRED: 'border-amber-600/30 bg-amber-50 text-amber-800',
    REVOKED: 'border-red-600/30 bg-red-50 text-red-800',
  };

  const icons: Record<OfferStatus, typeof Clock> = {
    DRAFT: FileEdit,
    ISSUED: ShieldCheck,
    ACCEPTED: CheckCircle2,
    DECLINED: XCircle,
    EXPIRED: Clock,
    REVOKED: Ban,
  };

  const Icon = icons[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{offerStatusLabel(status)}</span>
    </span>
  );
}

export function DomainTrustMark({ status }: { status: CompanyVerificationStatus }) {
  const styles: Record<CompanyVerificationStatus, string> = {
    VERIFIED_DOMAIN: 'border-emerald-700/25 bg-emerald-50 text-emerald-800',
    PENDING_REVIEW: 'border-amber-600/30 bg-amber-50 text-amber-800',
    UNVERIFIED: 'border-amber-600/30 bg-amber-50 text-amber-800',
    SUSPENDED: 'border-red-600/30 bg-red-50 text-red-800',
  };

  const Icon =
    status === 'VERIFIED_DOMAIN'
      ? ShieldCheck
      : status === 'SUSPENDED'
      ? Ban
      : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{companyVerificationLabel(status)}</span>
    </span>
  );
}

export function FraudStatusMark({ status }: { status: FraudReportStatus }) {
  const styles: Record<FraudReportStatus, string> = {
    OPEN: 'border-amber-600/30 bg-amber-50 text-amber-800',
    INVESTIGATING: 'border-teal-700/25 bg-teal-50 text-teal-800',
    CONFIRMED_FRAUD: 'border-red-600/30 bg-red-50 text-red-800',
    DISMISSED: 'border-slate-300 bg-slate-100 text-slate-700',
  };

  const Icon =
    status === 'CONFIRMED_FRAUD'
      ? ShieldAlert
      : status === 'DISMISSED'
      ? CheckCircle2
      : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{fraudStatusLabel(status)}</span>
    </span>
  );
}
