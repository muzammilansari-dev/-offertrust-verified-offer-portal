import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required').max(150).transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  role: z.enum(['CANDIDATE', 'RECRUITER']),
  companyName: z.string().trim().min(2).max(120).optional(),
  companyDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Enter a valid domain such as company.com')
    .optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(128),
});

export const demoLoginSchema = z.object({
  role: z.enum(['CANDIDATE', 'RECRUITER', 'VERIFIER_ADMIN']),
});

export const compensationSchema = z.object({
  baseSalary: z.coerce.number().finite().min(0, 'Base salary must be non-negative').max(50000000),
  bonus: z.coerce.number().finite().min(0).max(50000000),
  equityValue: z.coerce.number().finite().min(0).max(50000000),
  signOnBonus: z.coerce.number().finite().min(0).max(50000000),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'SGD']).default('USD'),
  payFrequency: z.enum(['ANNUAL', 'MONTHLY']).default('ANNUAL'),
});

export const createOfferSchema = z.object({
  candidateName: z.string().trim().min(2, 'Candidate name is required').max(120),
  candidateEmail: z
    .string()
    .trim()
    .email('Valid candidate email is required')
    .max(150)
    .transform((v) => v.toLowerCase()),
  jobTitle: z.string().trim().min(2, 'Job title is required').max(120),
  department: z.string().trim().min(2, 'Department is required').max(100),
  compensation: compensationSchema,
  location: z.string().trim().min(2, 'Location is required').max(120),
  workMode: z.enum(['REMOTE', 'HYBRID', 'ONSITE']),
  joiningDate: z.string().regex(isoDateRegex, 'Joining date must be YYYY-MM-DD'),
  validUntil: z.string().regex(isoDateRegex, 'Offer validity deadline must be YYYY-MM-DD'),
  termsSummary: z.string().trim().min(10, 'Provide concise key offer terms (min 10 chars)').max(2000),
  issueImmediately: z.boolean().default(false),
});

export const updateOfferSchema = z.object({
  candidateName: z.string().trim().min(2).max(120).optional(),
  candidateEmail: z
    .string()
    .trim()
    .email()
    .max(150)
    .transform((v) => v.toLowerCase())
    .optional(),
  jobTitle: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().min(2).max(100).optional(),
  compensation: compensationSchema.optional(),
  location: z.string().trim().min(2).max(120).optional(),
  workMode: z.enum(['REMOTE', 'HYBRID', 'ONSITE']).optional(),
  joiningDate: z.string().regex(isoDateRegex).optional(),
  validUntil: z.string().regex(isoDateRegex).optional(),
  termsSummary: z.string().trim().min(10).max(2000).optional(),
});

export const revokeOfferSchema = z.object({
  reason: z.string().trim().min(5, 'Revocation reason must be at least 5 characters').max(500),
});

export const candidateDecisionSchema = z.object({
  decision: z.enum(['ACCEPTED', 'DECLINED']),
  note: z.string().trim().max(500).optional(),
});

export const createFraudReportSchema = z.object({
  verificationId: z.string().trim().min(4, 'Verification ID or offer reference is required').max(64),
  reportedCompanyName: z.string().trim().min(2, 'Company name is required').max(120),
  reasonCategory: z.enum([
    'UPFRONT_FEE_OR_WIRE',
    'DOMAIN_IMPERSONATION',
    'UNEXPECTED_OFFER_NO_INTERVIEW',
    'TERM_TAMPERING',
    'SENSITIVE_DOCUMENT_PHISHING',
    'OTHER',
  ]),
  description: z.string().trim().min(12, 'Please describe the suspicious behavior (min 12 chars)').max(2000),
  evidenceNotes: z.string().trim().max(1000).optional(),
});

export const resolveFraudReportSchema = z.object({
  status: z.enum(['INVESTIGATING', 'CONFIRMED_FRAUD', 'DISMISSED']),
  resolutionNotes: z.string().trim().min(5, 'Resolution note is required').max(1000),
  revokeLinkedOffer: z.boolean().default(false),
});

export const updateCompanyVerificationSchema = z.object({
  verificationStatus: z.enum(['VERIFIED_DOMAIN', 'PENDING_REVIEW', 'UNVERIFIED', 'SUSPENDED']),
  notes: z.string().trim().max(500).optional(),
});

export const snapshotIntegrityCheckSchema = z.object({
  verificationId: z.string().trim().min(4).max(64),
  companyName: z.string().trim().min(1).max(150),
  jobTitle: z.string().trim().min(1).max(150),
  baseSalary: z.coerce.number().finite().min(0),
  bonus: z.coerce.number().finite().min(0),
  equityValue: z.coerce.number().finite().min(0),
  signOnBonus: z.coerce.number().finite().min(0),
  joiningDate: z.string().regex(isoDateRegex),
  workMode: z.enum(['REMOTE', 'HYBRID', 'ONSITE']),
});
