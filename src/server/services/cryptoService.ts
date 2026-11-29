import crypto from 'crypto';
import type { IntegrityCheckResult, OfferRecord } from '../../shared/types.js';

export function generateVerificationId(companyName?: string): string {
  const year = new Date().getUTCFullYear();
  const initials = (companyName || 'OT')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 2)
    .toUpperCase()
    .padEnd(2, 'X');
  const randomDigits = crypto.randomInt(1000, 9999);
  return `OT-${year}-${initials}${randomDigits}`;
}

export function generateVerificationToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

export interface CanonicalOfferFields {
  verificationId: string;
  companyId: string;
  companyName: string;
  companyDomain: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  department: string;
  compensation: {
    baseSalary: number;
    bonus: number;
    equityValue: number;
    signOnBonus: number;
    currency: string;
    payFrequency: string;
  };
  location: string;
  workMode: string;
  joiningDate: string;
  validUntil: string;
  termsSummary: string;
  issuedAt: string;
}

export function extractCanonicalOfferFields(
  offer: Pick<
    OfferRecord,
    | 'verificationId'
    | 'companyId'
    | 'companyName'
    | 'companyDomain'
    | 'candidateName'
    | 'candidateEmail'
    | 'jobTitle'
    | 'department'
    | 'compensation'
    | 'location'
    | 'workMode'
    | 'joiningDate'
    | 'validUntil'
    | 'termsSummary'
    | 'issuedAt'
  >
): CanonicalOfferFields {
  return {
    verificationId: offer.verificationId,
    companyId: offer.companyId,
    companyName: offer.companyName.trim(),
    companyDomain: offer.companyDomain.trim().toLowerCase(),
    candidateName: offer.candidateName.trim(),
    candidateEmail: offer.candidateEmail.trim().toLowerCase(),
    jobTitle: offer.jobTitle.trim(),
    department: offer.department.trim(),
    compensation: {
      baseSalary: Number(offer.compensation.baseSalary),
      bonus: Number(offer.compensation.bonus),
      equityValue: Number(offer.compensation.equityValue),
      signOnBonus: Number(offer.compensation.signOnBonus),
      currency: offer.compensation.currency.toUpperCase(),
      payFrequency: offer.compensation.payFrequency,
    },
    location: offer.location.trim(),
    workMode: offer.workMode,
    joiningDate: offer.joiningDate,
    validUntil: offer.validUntil,
    termsSummary: offer.termsSummary.trim(),
    issuedAt: offer.issuedAt || '',
  };
}

export function computeOfferContentHash(offer: OfferRecord): string {
  const canonical = extractCanonicalOfferFields(offer);
  const serialized = JSON.stringify(canonical);
  return crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
}

export function signOfferContentHash(
  contentHash: string,
  recruiterId: string,
  issuedAt: string,
  hmacSecret: string
): string {
  const payload = `${contentHash}|${recruiterId}|${issuedAt}`;
  return crypto.createHmac('sha256', hmacSecret).update(payload, 'utf8').digest('hex');
}

export function verifyOfferIntegrity(offer: OfferRecord, hmacSecret: string): IntegrityCheckResult {
  if (!offer.issuedAt || !offer.contentHash || !offer.signature) {
    return {
      valid: false,
      hashMatch: false,
      signatureMatch: false,
      recomputedHash: '',
      sealedHash: offer.contentHash || null,
      reason: 'Offer has not been cryptographically sealed (draft state).',
    };
  }

  const recomputedHash = computeOfferContentHash(offer);
  const hashMatch = safeHexCompare(recomputedHash, offer.contentHash);

  const expectedSignature = signOfferContentHash(
    offer.contentHash,
    offer.recruiterId,
    offer.issuedAt,
    hmacSecret
  );
  const signatureMatch = safeHexCompare(expectedSignature, offer.signature);

  const valid = hashMatch && signatureMatch;
  let reason = 'Cryptographic SHA-256 content digest and issuer HMAC signature verified intact.';
  if (!hashMatch) {
    reason = 'Content digest mismatch: one or more core offer fields were altered after issuance.';
  } else if (!signatureMatch) {
    reason = 'Issuer signature verification failed: offer seal does not match trusted authority.';
  }

  return {
    valid,
    hashMatch,
    signatureMatch,
    recomputedHash,
    sealedHash: offer.contentHash,
    reason,
  };
}

function safeHexCompare(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] : `${local[0]}***${local[local.length - 1]}`;
  return `${visible}@${domain}`;
}

export function maskName(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => (part.length <= 1 ? part : `${part[0]}${'*'.repeat(Math.min(4, part.length - 1))}`))
    .join(' ');
}
