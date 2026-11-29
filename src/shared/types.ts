export type UserRole = 'CANDIDATE' | 'RECRUITER' | 'VERIFIER_ADMIN';

export type OfferStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'REVOKED';

export type WorkMode = 'REMOTE' | 'HYBRID' | 'ONSITE';

export type CompanyVerificationStatus =
  | 'VERIFIED_DOMAIN'
  | 'PENDING_REVIEW'
  | 'UNVERIFIED'
  | 'SUSPENDED';

export type FraudReportStatus =
  | 'OPEN'
  | 'INVESTIGATING'
  | 'CONFIRMED_FRAUD'
  | 'DISMISSED';

export type FraudReasonCategory =
  | 'UPFRONT_FEE_OR_WIRE'
  | 'DOMAIN_IMPERSONATION'
  | 'UNEXPECTED_OFFER_NO_INTERVIEW'
  | 'TERM_TAMPERING'
  | 'SENSITIVE_DOCUMENT_PHISHING'
  | 'OTHER';

export interface CompensationBreakdown {
  baseSalary: number;
  bonus: number;
  equityValue: number;
  signOnBonus: number;
  currency: string;
  payFrequency: 'ANNUAL' | 'MONTHLY';
}

export interface UserPublicProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  companyId?: string;
  companyName?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface UserRecord extends UserPublicProfile {
  passwordHash: string;
  isDemoAccount?: boolean;
}

export interface CompanyRecord {
  id: string;
  name: string;
  domain: string;
  verificationStatus: CompanyVerificationStatus;
  verifiedAt?: string;
  verifiedBy?: string;
  industry: string;
  headquarters: string;
  notes?: string;
  createdAt: string;
}

export interface OfferAuditEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'SYSTEM';
  action:
    | 'CREATED_DRAFT'
    | 'UPDATED_DRAFT'
    | 'ISSUED'
    | 'ACCEPTED'
    | 'DECLINED'
    | 'REVOKED'
    | 'EXPIRED_AUTO'
    | 'FLAGGED_BY_REPORT';
  summary: string;
}

export interface OfferRecord {
  id: string;
  verificationId: string;
  verificationToken: string;
  companyId: string;
  companyName: string;
  companyDomain: string;
  companyVerificationStatus: CompanyVerificationStatus;
  recruiterId: string;
  recruiterName: string;
  recruiterEmail: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  department: string;
  compensation: CompensationBreakdown;
  location: string;
  workMode: WorkMode;
  joiningDate: string;
  validUntil: string;
  termsSummary: string;
  status: OfferStatus;
  issuedAt?: string;
  respondedAt?: string;
  candidateResponseNote?: string;
  revokedAt?: string;
  revocationReason?: string;
  contentHash?: string;
  signature?: string;
  createdAt: string;
  updatedAt: string;
  auditLog: OfferAuditEntry[];
}

export interface FraudReportRecord {
  id: string;
  offerId?: string;
  verificationId: string;
  reportedCompanyName: string;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  reasonCategory: FraudReasonCategory;
  description: string;
  evidenceNotes?: string;
  status: FraudReportStatus;
  resolutionNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrityCheckResult {
  valid: boolean;
  hashMatch: boolean;
  signatureMatch: boolean;
  recomputedHash: string;
  sealedHash: string | null;
  reason: string;
}

export interface PublicVerificationResponse {
  found: boolean;
  offer?: {
    verificationId: string;
    companyName: string;
    companyDomain: string;
    companyVerificationStatus: CompanyVerificationStatus;
    candidateNameMasked: string;
    candidateEmailMasked: string;
    jobTitle: string;
    department: string;
    compensation: CompensationBreakdown;
    location: string;
    workMode: WorkMode;
    joiningDate: string;
    validUntil: string;
    termsSummary: string;
    status: OfferStatus;
    issuedAt?: string;
    respondedAt?: string;
    revokedAt?: string;
    revocationReason?: string;
    contentHash?: string;
    signaturePreview?: string;
    auditLog: OfferAuditEntry[];
  };
  integrity?: IntegrityCheckResult;
  fraudAlertCount: number;
  verdict:
    | 'AUTHENTIC_VERIFIED'
    | 'AUTHENTIC_UNVERIFIED_DOMAIN'
    | 'REVOKED'
    | 'EXPIRED'
    | 'TAMPER_DETECTED'
    | 'FRAUD_CONFIRMED'
    | 'NOT_FOUND';
  verdictHeadline: string;
  verdictDetail: string;
}

export interface SnapshotTamperCheckResponse {
  matches: boolean;
  sealedHash: string;
  providedSnapshotHash: string;
  mismatchedFields: Array<{
    field: string;
    officialValue: string;
    submittedValue: string;
  }>;
}
