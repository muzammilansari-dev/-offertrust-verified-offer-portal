import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type {
  CompanyRecord,
  FraudReportRecord,
  OfferRecord,
  UserRecord,
} from '../../shared/types.js';
import {
  computeOfferContentHash,
  signOfferContentHash,
} from '../services/cryptoService.js';

export interface DatabaseState {
  meta: {
    schemaVersion: number;
    installationHmacSecret: string;
    initializedAt: string;
  };
  users: UserRecord[];
  companies: CompanyRecord[];
  offers: OfferRecord[];
  fraudReports: FraudReportRecord[];
}

function sealSeedOffer(offer: OfferRecord, hmacSecret: string): OfferRecord {
  const contentHash = computeOfferContentHash(offer);
  const signature = signOfferContentHash(
    contentHash,
    offer.recruiterId,
    offer.issuedAt || offer.createdAt,
    hmacSecret
  );
  return {
    ...offer,
    contentHash,
    signature,
  };
}

export function createInitialDatabaseState(hmacSecretFromEnv?: string): DatabaseState {
  const installationHmacSecret =
    hmacSecretFromEnv && hmacSecretFromEnv.length >= 16
      ? hmacSecretFromEnv
      : crypto.randomBytes(32).toString('hex');

  const demoPasswordSeed =
    process.env.DEMO_USER_PASSWORD?.trim() || crypto.randomBytes(24).toString('hex');
  const demoPasswordHash = bcrypt.hashSync(demoPasswordSeed, 10);

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
  const dateOffset = (d: number) => {
    const dt = new Date(now.getTime() + d * 86400000);
    return dt.toISOString().slice(0, 10);
  };

  const companies: CompanyRecord[] = [
    {
      id: 'comp_northstar',
      name: 'Northstar Cloud Systems',
      domain: 'northstarcloud.io',
      verificationStatus: 'VERIFIED_DOMAIN',
      verifiedAt: daysAgo(45),
      verifiedBy: 'Elena Rostova',
      industry: 'Enterprise Cloud Infrastructure',
      headquarters: 'San Francisco, CA',
      notes: 'DNS TXT & corporate signatory verified.',
      createdAt: daysAgo(60),
    },
    {
      id: 'comp_veridian',
      name: 'Veridian BioLabs',
      domain: 'veridianbio.com',
      verificationStatus: 'VERIFIED_DOMAIN',
      verifiedAt: daysAgo(30),
      verifiedBy: 'Elena Rostova',
      industry: 'Computational Biotechnology',
      headquarters: 'Boston, MA',
      notes: 'Domain ownership and HR signatory keys validated.',
      createdAt: daysAgo(50),
    },
    {
      id: 'comp_apex_unverified',
      name: 'Apex Global Staffing LLC',
      domain: 'apex-global-hr-portal.example',
      verificationStatus: 'UNVERIFIED',
      industry: 'Staffing & Recruiting',
      headquarters: 'Unconfirmed',
      notes: 'Domain not verified; flagged for manual review after candidate alerts.',
      createdAt: daysAgo(6),
    },
  ];

  const users: UserRecord[] = [
    {
      id: 'usr_candidate_ananya',
      email: 'ananya.sharma@example.com',
      fullName: 'Ananya Sharma',
      role: 'CANDIDATE',
      avatarUrl: '/src/assets/images/avatar_candidate_ananya_1795944545080.jpg',
      passwordHash: demoPasswordHash,
      isDemoAccount: true,
      createdAt: daysAgo(40),
    },
    {
      id: 'usr_candidate_david',
      email: 'david.chen@example.com',
      fullName: 'David Chen',
      role: 'CANDIDATE',
      passwordHash: demoPasswordHash,
      isDemoAccount: true,
      createdAt: daysAgo(35),
    },
    {
      id: 'usr_recruiter_marcus',
      email: 'marcus.vance@northstarcloud.io',
      fullName: 'Marcus Vance',
      role: 'RECRUITER',
      companyId: 'comp_northstar',
      companyName: 'Northstar Cloud Systems',
      avatarUrl: '/src/assets/images/avatar_recruiter_marcus_1795944544757.jpg',
      passwordHash: demoPasswordHash,
      isDemoAccount: true,
      createdAt: daysAgo(58),
    },
    {
      id: 'usr_recruiter_priya',
      email: 'priya.nair@veridianbio.com',
      fullName: 'Priya Nair',
      role: 'RECRUITER',
      companyId: 'comp_veridian',
      companyName: 'Veridian BioLabs',
      passwordHash: demoPasswordHash,
      isDemoAccount: true,
      createdAt: daysAgo(48),
    },
    {
      id: 'usr_recruiter_apex',
      email: 'hr-desk@apex-global-hr-portal.example',
      fullName: 'Jordan Blake',
      role: 'RECRUITER',
      companyId: 'comp_apex_unverified',
      companyName: 'Apex Global Staffing LLC',
      passwordHash: demoPasswordHash,
      isDemoAccount: true,
      createdAt: daysAgo(6),
    },
    {
      id: 'usr_verifier_elena',
      email: 'elena.rostova@offertrust.org',
      fullName: 'Elena Rostova',
      role: 'VERIFIER_ADMIN',
      avatarUrl: '/src/assets/images/avatar_verifier_elena_1795944546252.jpg',
      passwordHash: demoPasswordHash,
      isDemoAccount: true,
      createdAt: daysAgo(90),
    },
  ];

  const rawOffers: OfferRecord[] = [
    {
      id: 'off_ns_8412',
      verificationId: 'OT-2026-NS8412',
      verificationToken: 'tok_ns8412_authentic_verified',
      companyId: 'comp_northstar',
      companyName: 'Northstar Cloud Systems',
      companyDomain: 'northstarcloud.io',
      companyVerificationStatus: 'VERIFIED_DOMAIN',
      recruiterId: 'usr_recruiter_marcus',
      recruiterName: 'Marcus Vance',
      recruiterEmail: 'marcus.vance@northstarcloud.io',
      candidateName: 'Ananya Sharma',
      candidateEmail: 'ananya.sharma@example.com',
      jobTitle: 'Senior Platform Engineer',
      department: 'Core Infrastructure',
      compensation: {
        baseSalary: 185000,
        bonus: 25000,
        equityValue: 40000,
        signOnBonus: 15000,
        currency: 'USD',
        payFrequency: 'ANNUAL',
      },
      location: 'San Francisco, CA',
      workMode: 'HYBRID',
      joiningDate: dateOffset(35),
      validUntil: dateOffset(14),
      termsSummary:
        'Full-time exempt employment. Includes 4-year RSU vesting (1-year cliff, quarterly thereafter), comprehensive medical/dental coverage, 401(k) 4% match, and $15,000 sign-on paid in first payroll.',
      status: 'ISSUED',
      issuedAt: daysAgo(2),
      createdAt: daysAgo(3),
      updatedAt: daysAgo(2),
      auditLog: [
        {
          id: 'aud_101',
          timestamp: daysAgo(3),
          actorId: 'usr_recruiter_marcus',
          actorName: 'Marcus Vance',
          actorRole: 'RECRUITER',
          action: 'CREATED_DRAFT',
          summary: 'Structured offer draft created for Senior Platform Engineer.',
        },
        {
          id: 'aud_102',
          timestamp: daysAgo(2),
          actorId: 'usr_recruiter_marcus',
          actorName: 'Marcus Vance',
          actorRole: 'RECRUITER',
          action: 'ISSUED',
          summary: 'Offer sealed with SHA-256 content hash and issued to candidate.',
        },
      ],
    },
    {
      id: 'off_vb_3094',
      verificationId: 'OT-2026-VB3094',
      verificationToken: 'tok_vb3094_authentic_verified',
      companyId: 'comp_veridian',
      companyName: 'Veridian BioLabs',
      companyDomain: 'veridianbio.com',
      companyVerificationStatus: 'VERIFIED_DOMAIN',
      recruiterId: 'usr_recruiter_priya',
      recruiterName: 'Priya Nair',
      recruiterEmail: 'priya.nair@veridianbio.com',
      candidateName: 'Ananya Sharma',
      candidateEmail: 'ananya.sharma@example.com',
      jobTitle: 'Staff Computational Engineer',
      department: 'Genomics Platform',
      compensation: {
        baseSalary: 192000,
        bonus: 20000,
        equityValue: 30000,
        signOnBonus: 10000,
        currency: 'USD',
        payFrequency: 'ANNUAL',
      },
      location: 'Boston, MA (Remote Eligible)',
      workMode: 'REMOTE',
      joiningDate: dateOffset(42),
      validUntil: dateOffset(10),
      termsSummary:
        'Remote-first full-time appointment. Includes $3,000 home office equipment stipend, annual performance bonus target of $20,000, and 20 days PTO plus company winter closure.',
      status: 'ISSUED',
      issuedAt: daysAgo(1),
      createdAt: daysAgo(2),
      updatedAt: daysAgo(1),
      auditLog: [
        {
          id: 'aud_201',
          timestamp: daysAgo(2),
          actorId: 'usr_recruiter_priya',
          actorName: 'Priya Nair',
          actorRole: 'RECRUITER',
          action: 'CREATED_DRAFT',
          summary: 'Draft prepared for Staff Computational Engineer.',
        },
        {
          id: 'aud_202',
          timestamp: daysAgo(1),
          actorId: 'usr_recruiter_priya',
          actorName: 'Priya Nair',
          actorRole: 'RECRUITER',
          action: 'ISSUED',
          summary: 'Offer cryptographically signed and delivered.',
        },
      ],
    },
    {
      id: 'off_ag_9910',
      verificationId: 'OT-2026-AG9910',
      verificationToken: 'tok_ag9910_unverified_warning',
      companyId: 'comp_apex_unverified',
      companyName: 'Apex Global Staffing LLC',
      companyDomain: 'apex-global-hr-portal.example',
      companyVerificationStatus: 'UNVERIFIED',
      recruiterId: 'usr_recruiter_apex',
      recruiterName: 'Jordan Blake',
      recruiterEmail: 'hr-desk@apex-global-hr-portal.example',
      candidateName: 'Ananya Sharma',
      candidateEmail: 'ananya.sharma@example.com',
      jobTitle: 'Principal Cloud Architect',
      department: 'External Placement',
      compensation: {
        baseSalary: 260000,
        bonus: 45000,
        equityValue: 0,
        signOnBonus: 25000,
        currency: 'USD',
        payFrequency: 'ANNUAL',
      },
      location: 'Remote',
      workMode: 'REMOTE',
      joiningDate: dateOffset(10),
      validUntil: dateOffset(3),
      termsSummary:
        'Immediate onboarding pending $450 refundable training & workstation security deposit via wire transfer prior to contract counter-signature.',
      status: 'ISSUED',
      issuedAt: daysAgo(1),
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
      auditLog: [
        {
          id: 'aud_301',
          timestamp: daysAgo(1),
          actorId: 'usr_recruiter_apex',
          actorName: 'Jordan Blake',
          actorRole: 'RECRUITER',
          action: 'ISSUED',
          summary: 'Offer issued from unverified domain apex-global-hr-portal.example.',
        },
      ],
    },
    {
      id: 'off_ns_7102',
      verificationId: 'OT-2026-NS7102',
      verificationToken: 'tok_ns7102_accepted',
      companyId: 'comp_northstar',
      companyName: 'Northstar Cloud Systems',
      companyDomain: 'northstarcloud.io',
      companyVerificationStatus: 'VERIFIED_DOMAIN',
      recruiterId: 'usr_recruiter_marcus',
      recruiterName: 'Marcus Vance',
      recruiterEmail: 'marcus.vance@northstarcloud.io',
      candidateName: 'David Chen',
      candidateEmail: 'david.chen@example.com',
      jobTitle: 'Product Security Lead',
      department: 'Trust & Security',
      compensation: {
        baseSalary: 198000,
        bonus: 30000,
        equityValue: 45000,
        signOnBonus: 20000,
        currency: 'USD',
        payFrequency: 'ANNUAL',
      },
      location: 'Seattle, WA',
      workMode: 'HYBRID',
      joiningDate: dateOffset(21),
      validUntil: dateOffset(7),
      termsSummary:
        'Full-time security leadership role reporting to CISO. Includes annual security conference budget and standard 4-year equity grant.',
      status: 'ACCEPTED',
      issuedAt: daysAgo(8),
      respondedAt: daysAgo(4),
      candidateResponseNote: 'Excited to join the Trust & Security team!',
      createdAt: daysAgo(9),
      updatedAt: daysAgo(4),
      auditLog: [
        {
          id: 'aud_401',
          timestamp: daysAgo(9),
          actorId: 'usr_recruiter_marcus',
          actorName: 'Marcus Vance',
          actorRole: 'RECRUITER',
          action: 'CREATED_DRAFT',
          summary: 'Draft offer created for David Chen.',
        },
        {
          id: 'aud_402',
          timestamp: daysAgo(8),
          actorId: 'usr_recruiter_marcus',
          actorName: 'Marcus Vance',
          actorRole: 'RECRUITER',
          action: 'ISSUED',
          summary: 'Offer sealed and issued to david.chen@example.com.',
        },
        {
          id: 'aud_403',
          timestamp: daysAgo(4),
          actorId: 'usr_candidate_david',
          actorName: 'David Chen',
          actorRole: 'CANDIDATE',
          action: 'ACCEPTED',
          summary: 'Candidate formally accepted verified offer.',
        },
      ],
    },
    {
      id: 'off_ns_6540',
      verificationId: 'OT-2026-NS6540',
      verificationToken: 'tok_ns6540_draft',
      companyId: 'comp_northstar',
      companyName: 'Northstar Cloud Systems',
      companyDomain: 'northstarcloud.io',
      companyVerificationStatus: 'VERIFIED_DOMAIN',
      recruiterId: 'usr_recruiter_marcus',
      recruiterName: 'Marcus Vance',
      recruiterEmail: 'marcus.vance@northstarcloud.io',
      candidateName: 'Elena Park',
      candidateEmail: 'elena.park@example.com',
      jobTitle: 'Staff Site Reliability Engineer',
      department: 'Production Engineering',
      compensation: {
        baseSalary: 190000,
        bonus: 22000,
        equityValue: 35000,
        signOnBonus: 12000,
        currency: 'USD',
        payFrequency: 'ANNUAL',
      },
      location: 'New York, NY',
      workMode: 'HYBRID',
      joiningDate: dateOffset(45),
      validUntil: dateOffset(20),
      termsSummary:
        'Pending final hiring manager approval before cryptographic issuance. Includes on-call rotation stipend and 4-year equity vesting.',
      status: 'DRAFT',
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
      auditLog: [
        {
          id: 'aud_501',
          timestamp: daysAgo(1),
          actorId: 'usr_recruiter_marcus',
          actorName: 'Marcus Vance',
          actorRole: 'RECRUITER',
          action: 'CREATED_DRAFT',
          summary: 'Draft offer saved pending final sign-off.',
        },
      ],
    },
    {
      id: 'off_vb_1180',
      verificationId: 'OT-2026-VB1180',
      verificationToken: 'tok_vb1180_revoked',
      companyId: 'comp_veridian',
      companyName: 'Veridian BioLabs',
      companyDomain: 'veridianbio.com',
      companyVerificationStatus: 'VERIFIED_DOMAIN',
      recruiterId: 'usr_recruiter_priya',
      recruiterName: 'Priya Nair',
      recruiterEmail: 'priya.nair@veridianbio.com',
      candidateName: 'Samir Patel',
      candidateEmail: 'samir.patel@example.com',
      jobTitle: 'Bioinformatics Data Architect',
      department: 'Clinical Pipelines',
      compensation: {
        baseSalary: 175000,
        bonus: 18000,
        equityValue: 25000,
        signOnBonus: 0,
        currency: 'USD',
        payFrequency: 'ANNUAL',
      },
      location: 'Boston, MA',
      workMode: 'ONSITE',
      joiningDate: dateOffset(30),
      validUntil: dateOffset(5),
      termsSummary:
        'Full-time onsite position at Cambridge laboratory campus. Standard benefits and relocation allowance.',
      status: 'REVOKED',
      issuedAt: daysAgo(12),
      revokedAt: daysAgo(5),
      revocationReason: 'Department headcount reallocation deferred requisition to next fiscal quarter.',
      createdAt: daysAgo(13),
      updatedAt: daysAgo(5),
      auditLog: [
        {
          id: 'aud_601',
          timestamp: daysAgo(13),
          actorId: 'usr_recruiter_priya',
          actorName: 'Priya Nair',
          actorRole: 'RECRUITER',
          action: 'CREATED_DRAFT',
          summary: 'Draft offer created.',
        },
        {
          id: 'aud_602',
          timestamp: daysAgo(12),
          actorId: 'usr_recruiter_priya',
          actorName: 'Priya Nair',
          actorRole: 'RECRUITER',
          action: 'ISSUED',
          summary: 'Offer cryptographically sealed and issued.',
        },
        {
          id: 'aud_603',
          timestamp: daysAgo(5),
          actorId: 'usr_recruiter_priya',
          actorName: 'Priya Nair',
          actorRole: 'RECRUITER',
          action: 'REVOKED',
          summary: 'Offer revoked: Department headcount reallocation deferred requisition to next fiscal quarter.',
        },
      ],
    },
  ];

  const offers = rawOffers.map((offer) =>
    offer.status === 'DRAFT' ? offer : sealSeedOffer(offer, installationHmacSecret)
  );

  const fraudReports: FraudReportRecord[] = [
    {
      id: 'rep_ag_001',
      offerId: 'off_ag_9910',
      verificationId: 'OT-2026-AG9910',
      reportedCompanyName: 'Apex Global Staffing LLC',
      reporterId: 'usr_candidate_david',
      reporterName: 'David Chen',
      reporterEmail: 'david.chen@example.com',
      reasonCategory: 'UPFRONT_FEE_OR_WIRE',
      description:
        'Received a nearly identical offer template from apex-global-hr-portal.example demanding a $450 refundable workstation wire deposit before onboarding.',
      evidenceNotes: 'Sender domain does not match registered corporate website; requested Zelle/wire transfer.',
      status: 'INVESTIGATING',
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
    },
    {
      id: 'rep_phish_002',
      verificationId: 'OT-2026-FAKE99',
      reportedCompanyName: 'Northstar Cloud Hiring Desk (Impersonator)',
      reporterId: 'usr_candidate_ananya',
      reporterName: 'Ananya Sharma',
      reporterEmail: 'ananya.sharma@example.com',
      reasonCategory: 'DOMAIN_IMPERSONATION',
      description:
        'Cold email claiming to represent Northstar Cloud sent from northstar-careers-desk.example asking for SSN and passport scan without an interview.',
      evidenceNotes: 'Checked OfferTrust ID OT-2026-FAKE99 and confirmed it does not exist in registry.',
      status: 'CONFIRMED_FRAUD',
      resolutionNotes:
        'Confirmed domain impersonation scam. Verified that legitimate Northstar Cloud Systems offers originate exclusively from northstarcloud.io.',
      reviewedBy: 'Elena Rostova',
      reviewedAt: daysAgo(2),
      createdAt: daysAgo(4),
      updatedAt: daysAgo(2),
    },
  ];

  return {
    meta: {
      schemaVersion: 1,
      installationHmacSecret,
      initializedAt: now.toISOString(),
    },
    users,
    companies,
    offers,
    fraudReports,
  };
}
