import type {
  OfferRecord,
  PublicVerificationResponse,
  SnapshotTamperCheckResponse,
} from '../../shared/types.js';
import { dbStore } from '../db/store.js';
import { offerRepository } from '../repositories/offerRepository.js';
import { reportRepository } from '../repositories/reportRepository.js';
import {
  computeOfferContentHash,
  maskEmail,
  maskName,
  verifyOfferIntegrity,
} from './cryptoService.js';

export const verificationService = {
  async lookupPublicOffer(verificationKey: string): Promise<PublicVerificationResponse> {
    await offerRepository.refreshExpiredOffers();

    const offer = offerRepository.findByVerificationKey(verificationKey);
    if (!offer || offer.status === 'DRAFT') {
      return {
        found: false,
        fraudAlertCount: 0,
        verdict: 'NOT_FOUND',
        verdictHeadline: 'No Issued Offer Found',
        verdictDetail:
          'This Verification ID or token does not match any issued offer in the OfferTrust registry. Treat unsolicited offers with unverified IDs as suspicious.',
      };
    }

    const hmacSecret = dbStore.getHmacSecret();
    const integrity = verifyOfferIntegrity(offer, hmacSecret);
    const reports = reportRepository.listByVerificationId(offer.verificationId);
    const confirmedFraud = reports.some((r) => r.status === 'CONFIRMED_FRAUD');
    const fraudAlertCount = reports.filter((r) => r.status !== 'DISMISSED').length;

    let verdict: PublicVerificationResponse['verdict'] = 'AUTHENTIC_VERIFIED';
    let verdictHeadline = 'Authentic Offer — Cryptographically Verified';
    let verdictDetail = `Issued by verified domain ${offer.companyDomain}. Content digest and issuer signature match the sealed record with no post-issuance modifications.`;

    if (!integrity.valid) {
      verdict = 'TAMPER_DETECTED';
      verdictHeadline = 'Tampering Detected — Integrity Mismatch';
      verdictDetail = integrity.reason;
    } else if (confirmedFraud) {
      verdict = 'FRAUD_CONFIRMED';
      verdictHeadline = 'Confirmed Fraud Alert';
      verdictDetail =
        'Trust & Safety investigators confirmed fraudulent activity associated with this offer or issuer.';
    } else if (offer.status === 'REVOKED') {
      verdict = 'REVOKED';
      verdictHeadline = 'Offer Revoked by Issuer';
      verdictDetail = offer.revocationReason
        ? `This offer was formally revoked: ${offer.revocationReason}`
        : 'This offer has been revoked and is no longer valid.';
    } else if (offer.status === 'EXPIRED') {
      verdict = 'EXPIRED';
      verdictHeadline = 'Offer Validity Window Expired';
      verdictDetail = `This offer passed its acceptance deadline (${offer.validUntil}) without candidate confirmation.`;
    } else if (offer.companyVerificationStatus !== 'VERIFIED_DOMAIN') {
      verdict = 'AUTHENTIC_UNVERIFIED_DOMAIN';
      verdictHeadline = 'Sealed Record — Unverified Employer Domain';
      verdictDetail = `While the record hash is intact, ${offer.companyName} (${offer.companyDomain}) has NOT completed domain ownership verification. Exercise caution before sharing sensitive data or sending any payments.`;
    }

    return {
      found: true,
      offer: {
        verificationId: offer.verificationId,
        companyName: offer.companyName,
        companyDomain: offer.companyDomain,
        companyVerificationStatus: offer.companyVerificationStatus,
        candidateNameMasked: maskName(offer.candidateName),
        candidateEmailMasked: maskEmail(offer.candidateEmail),
        jobTitle: offer.jobTitle,
        department: offer.department,
        compensation: offer.compensation,
        location: offer.location,
        workMode: offer.workMode,
        joiningDate: offer.joiningDate,
        validUntil: offer.validUntil,
        termsSummary: offer.termsSummary,
        status: offer.status,
        issuedAt: offer.issuedAt,
        respondedAt: offer.respondedAt,
        revokedAt: offer.revokedAt,
        revocationReason: offer.revocationReason,
        contentHash: offer.contentHash,
        signaturePreview: offer.signature ? `${offer.signature.slice(0, 16)}...${offer.signature.slice(-8)}` : undefined,
        auditLog: offer.auditLog,
      },
      integrity,
      fraudAlertCount,
      verdict,
      verdictHeadline,
      verdictDetail,
    };
  },

  compareSnapshotAgainstOfficial(input: {
    verificationId: string;
    companyName: string;
    jobTitle: string;
    baseSalary: number;
    bonus: number;
    equityValue: number;
    signOnBonus: number;
    joiningDate: string;
    workMode: OfferRecord['workMode'];
  }): SnapshotTamperCheckResponse | null {
    const official = offerRepository.findByVerificationKey(input.verificationId);
    if (!official || official.status === 'DRAFT' || !official.contentHash) {
      return null;
    }

    const simulatedOffer: OfferRecord = {
      ...official,
      companyName: input.companyName,
      jobTitle: input.jobTitle,
      workMode: input.workMode,
      joiningDate: input.joiningDate,
      compensation: {
        ...official.compensation,
        baseSalary: Number(input.baseSalary),
        bonus: Number(input.bonus),
        equityValue: Number(input.equityValue),
        signOnBonus: Number(input.signOnBonus),
      },
    };

    const providedSnapshotHash = computeOfferContentHash(simulatedOffer);
    const mismatchedFields: SnapshotTamperCheckResponse['mismatchedFields'] = [];

    if (official.companyName.trim() !== input.companyName.trim()) {
      mismatchedFields.push({
        field: 'Company Name',
        officialValue: official.companyName,
        submittedValue: input.companyName,
      });
    }
    if (official.jobTitle.trim() !== input.jobTitle.trim()) {
      mismatchedFields.push({
        field: 'Job Title',
        officialValue: official.jobTitle,
        submittedValue: input.jobTitle,
      });
    }
    if (official.compensation.baseSalary !== Number(input.baseSalary)) {
      mismatchedFields.push({
        field: 'Base Salary',
        officialValue: `${official.compensation.currency} ${official.compensation.baseSalary.toLocaleString()}`,
        submittedValue: `${official.compensation.currency} ${Number(input.baseSalary).toLocaleString()}`,
      });
    }
    if (official.compensation.bonus !== Number(input.bonus)) {
      mismatchedFields.push({
        field: 'Annual Bonus',
        officialValue: `${official.compensation.currency} ${official.compensation.bonus.toLocaleString()}`,
        submittedValue: `${official.compensation.currency} ${Number(input.bonus).toLocaleString()}`,
      });
    }
    if (official.compensation.equityValue !== Number(input.equityValue)) {
      mismatchedFields.push({
        field: 'Equity Value',
        officialValue: `${official.compensation.currency} ${official.compensation.equityValue.toLocaleString()}`,
        submittedValue: `${official.compensation.currency} ${Number(input.equityValue).toLocaleString()}`,
      });
    }
    if (official.compensation.signOnBonus !== Number(input.signOnBonus)) {
      mismatchedFields.push({
        field: 'Sign-On Bonus',
        officialValue: `${official.compensation.currency} ${official.compensation.signOnBonus.toLocaleString()}`,
        submittedValue: `${official.compensation.currency} ${Number(input.signOnBonus).toLocaleString()}`,
      });
    }
    if (official.joiningDate !== input.joiningDate) {
      mismatchedFields.push({
        field: 'Joining Date',
        officialValue: official.joiningDate,
        submittedValue: input.joiningDate,
      });
    }
    if (official.workMode !== input.workMode) {
      mismatchedFields.push({
        field: 'Work Mode',
        officialValue: official.workMode,
        submittedValue: input.workMode,
      });
    }

    return {
      matches: providedSnapshotHash === official.contentHash && mismatchedFields.length === 0,
      sealedHash: official.contentHash,
      providedSnapshotHash,
      mismatchedFields,
    };
  },
};
