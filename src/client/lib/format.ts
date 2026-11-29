import type {
  CompanyVerificationStatus,
  CompensationBreakdown,
  FraudReasonCategory,
  FraudReportStatus,
  OfferStatus,
  UserRole,
} from '../../shared/types.js';

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString('en-US')}`;
  }
}

export function calculateFirstYearTotal(comp: CompensationBreakdown): number {
  const baseAnnual = comp.payFrequency === 'MONTHLY' ? comp.baseSalary * 12 : comp.baseSalary;
  return baseAnnual + comp.bonus + comp.equityValue + comp.signOnBonus;
}

export function formatIsoDateTime(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const dt = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'CANDIDATE':
      return 'Candidate';
    case 'RECRUITER':
      return 'Recruiter';
    case 'VERIFIER_ADMIN':
      return 'Verifier Admin';
  }
}

export function offerStatusLabel(status: OfferStatus): string {
  switch (status) {
    case 'DRAFT':
      return 'Draft';
    case 'ISSUED':
      return 'Issued';
    case 'ACCEPTED':
      return 'Accepted';
    case 'DECLINED':
      return 'Declined';
    case 'EXPIRED':
      return 'Expired';
    case 'REVOKED':
      return 'Revoked';
  }
}

export function companyVerificationLabel(status: CompanyVerificationStatus): string {
  switch (status) {
    case 'VERIFIED_DOMAIN':
      return 'Verified Domain';
    case 'PENDING_REVIEW':
      return 'Pending Review';
    case 'UNVERIFIED':
      return 'Unverified Domain';
    case 'SUSPENDED':
      return 'Suspended';
  }
}

export function fraudStatusLabel(status: FraudReportStatus): string {
  switch (status) {
    case 'OPEN':
      return 'Open';
    case 'INVESTIGATING':
      return 'Investigating';
    case 'CONFIRMED_FRAUD':
      return 'Confirmed Fraud';
    case 'DISMISSED':
      return 'Dismissed';
  }
}

export function fraudReasonLabel(cat: FraudReasonCategory): string {
  switch (cat) {
    case 'UPFRONT_FEE_OR_WIRE':
      return 'Upfront Fee / Wire Request';
    case 'DOMAIN_IMPERSONATION':
      return 'Domain Impersonation';
    case 'UNEXPECTED_OFFER_NO_INTERVIEW':
      return 'Unsolicited Offer Without Interview';
    case 'TERM_TAMPERING':
      return 'Post-Issuance Term Discrepancy';
    case 'SENSITIVE_DOCUMENT_PHISHING':
      return 'Sensitive Document Phishing';
    case 'OTHER':
      return 'Other Suspicious Conduct';
  }
}
