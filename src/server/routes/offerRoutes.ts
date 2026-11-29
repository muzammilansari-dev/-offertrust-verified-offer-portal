import crypto from 'crypto';
import { Router } from 'express';
import {
  candidateDecisionSchema,
  createOfferSchema,
  revokeOfferSchema,
  updateOfferSchema,
} from '../../shared/schemas.js';
import type { OfferRecord } from '../../shared/types.js';
import { dbStore } from '../db/store.js';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { companyRepository } from '../repositories/companyRepository.js';
import { offerRepository } from '../repositories/offerRepository.js';
import {
  computeOfferContentHash,
  generateVerificationId,
  generateVerificationToken,
  signOfferContentHash,
  verifyOfferIntegrity,
} from '../services/cryptoService.js';
import { logger } from '../utils/logger.js';

export const offerRouter = Router();

offerRouter.use(requireAuth);

function canRecruiterManageOffer(user: NonNullable<AuthenticatedRequest['authUser']>, offer: OfferRecord): boolean {
  if (offer.recruiterId === user.id) return true;
  if (user.companyId && offer.companyId === user.companyId) return true;
  return false;
}

offerRouter.get('/', async (req: AuthenticatedRequest, res) => {
  await offerRepository.refreshExpiredOffers();
  const user = req.authUser!;
  const hmacSecret = dbStore.getHmacSecret();

  let offers: OfferRecord[] = [];
  if (user.role === 'VERIFIER_ADMIN') {
    offers = offerRepository.listAll();
  } else if (user.role === 'RECRUITER') {
    offers = offerRepository.listByRecruiterOrCompany(user.id, user.companyId);
  } else {
    offers = offerRepository.listForCandidateEmail(user.email);
  }

  const enriched = offers.map((offer) => ({
    ...offer,
    integrity: offer.status === 'DRAFT' ? null : verifyOfferIntegrity(offer, hmacSecret),
  }));

  res.json({ offers: enriched });
});

offerRouter.get('/:id', async (req: AuthenticatedRequest, res) => {
  await offerRepository.refreshExpiredOffers();
  const user = req.authUser!;
  const offer = offerRepository.findById(String(req.params.id));

  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }

  const isAuthorized =
    user.role === 'VERIFIER_ADMIN' ||
    (user.role === 'RECRUITER' && canRecruiterManageOffer(user, offer)) ||
    (user.role === 'CANDIDATE' &&
      offer.status !== 'DRAFT' &&
      offer.candidateEmail.toLowerCase() === user.email.toLowerCase());

  if (!isAuthorized) {
    res.status(403).json({ error: 'You do not have permission to view this offer.' });
    return;
  }

  const hmacSecret = dbStore.getHmacSecret();
  res.json({
    offer: {
      ...offer,
      integrity: offer.status === 'DRAFT' ? null : verifyOfferIntegrity(offer, hmacSecret),
    },
  });
});

offerRouter.post(
  '/',
  requireRole('RECRUITER'),
  validateBody(createOfferSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const payload = req.body;

    if (payload.validUntil < new Date().toISOString().slice(0, 10)) {
      res.status(400).json({ error: 'Offer validity deadline cannot be in the past.' });
      return;
    }

    const company = user.companyId ? companyRepository.findById(user.companyId) : undefined;
    const companyName = company?.name || user.companyName || 'Independent Employer';
    const companyDomain = company?.domain || user.email.split('@')[1] || 'unverified.example';
    const companyVerificationStatus = company?.verificationStatus || 'UNVERIFIED';

    const nowIso = new Date().toISOString();
    const verificationId = generateVerificationId(companyName);
    const verificationToken = generateVerificationToken();

    let newOffer: OfferRecord = {
      id: `off_${crypto.randomBytes(6).toString('hex')}`,
      verificationId,
      verificationToken,
      companyId: company?.id || `comp_${user.id}`,
      companyName,
      companyDomain,
      companyVerificationStatus,
      recruiterId: user.id,
      recruiterName: user.fullName,
      recruiterEmail: user.email,
      candidateName: payload.candidateName,
      candidateEmail: payload.candidateEmail,
      jobTitle: payload.jobTitle,
      department: payload.department,
      compensation: payload.compensation,
      location: payload.location,
      workMode: payload.workMode,
      joiningDate: payload.joiningDate,
      validUntil: payload.validUntil,
      termsSummary: payload.termsSummary,
      status: payload.issueImmediately ? 'ISSUED' : 'DRAFT',
      createdAt: nowIso,
      updatedAt: nowIso,
      auditLog: [
        {
          id: `aud_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: nowIso,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'CREATED_DRAFT',
          summary: `Structured offer created for ${payload.jobTitle}.`,
        },
      ],
    };

    if (payload.issueImmediately) {
      newOffer.issuedAt = nowIso;
      const contentHash = computeOfferContentHash(newOffer);
      const signature = signOfferContentHash(
        contentHash,
        user.id,
        nowIso,
        dbStore.getHmacSecret()
      );
      newOffer.contentHash = contentHash;
      newOffer.signature = signature;
      newOffer.auditLog.push({
        id: `aud_${crypto.randomBytes(4).toString('hex')}`,
        timestamp: nowIso,
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'ISSUED',
        summary: `Offer sealed with SHA-256 hash (${contentHash.slice(0, 12)}...) and issued to ${payload.candidateEmail}.`,
      });
    }

    const saved = await offerRepository.create(newOffer);
    logger.info('Created offer record', {
      offerId: saved.id,
      verificationId: saved.verificationId,
      status: saved.status,
      recruiterId: user.id,
    });

    res.status(201).json({ offer: saved });
  }
);

offerRouter.patch(
  '/:id',
  requireRole('RECRUITER'),
  validateBody(updateOfferSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const existing = offerRepository.findById(String(req.params.id));

    if (!existing) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }

    if (!canRecruiterManageOffer(user, existing)) {
      res.status(403).json({ error: 'You do not own this offer.' });
      return;
    }

    if (existing.status !== 'DRAFT') {
      res.status(409).json({
        error:
          'Immutable policy: Issued or finalized offers cannot be silently edited. Revoke and issue a new verified offer instead.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const updated = await offerRepository.update(existing.id, (offer) => ({
      ...offer,
      ...req.body,
      compensation: req.body.compensation
        ? { ...offer.compensation, ...req.body.compensation }
        : offer.compensation,
      updatedAt: nowIso,
      auditLog: [
        ...offer.auditLog,
        {
          id: `aud_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: nowIso,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'UPDATED_DRAFT',
          summary: 'Draft offer terms updated prior to issuance.',
        },
      ],
    }));

    res.json({ offer: updated });
  }
);

offerRouter.post(
  '/:id/issue',
  requireRole('RECRUITER'),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const existing = offerRepository.findById(String(req.params.id));

    if (!existing) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }

    if (!canRecruiterManageOffer(user, existing)) {
      res.status(403).json({ error: 'You do not own this offer.' });
      return;
    }

    if (existing.status !== 'DRAFT') {
      res.status(409).json({ error: `Offer cannot be issued from status ${existing.status}.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const hmacSecret = dbStore.getHmacSecret();

    const updated = await offerRepository.update(existing.id, (offer) => {
      const sealedCandidate: OfferRecord = {
        ...offer,
        status: 'ISSUED',
        issuedAt: nowIso,
        updatedAt: nowIso,
      };
      const contentHash = computeOfferContentHash(sealedCandidate);
      const signature = signOfferContentHash(contentHash, offer.recruiterId, nowIso, hmacSecret);
      sealedCandidate.contentHash = contentHash;
      sealedCandidate.signature = signature;
      sealedCandidate.auditLog = [
        ...offer.auditLog,
        {
          id: `aud_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: nowIso,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'ISSUED',
          summary: `Offer cryptographically sealed (${contentHash.slice(0, 12)}...) and issued.`,
        },
      ];
      return sealedCandidate;
    });

    logger.info('Issued verified offer', {
      offerId: existing.id,
      verificationId: existing.verificationId,
      recruiterId: user.id,
    });

    res.json({ offer: updated });
  }
);

offerRouter.post(
  '/:id/revoke',
  requireRole('RECRUITER', 'VERIFIER_ADMIN'),
  validateBody(revokeOfferSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const existing = offerRepository.findById(String(req.params.id));

    if (!existing) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }

    if (user.role === 'RECRUITER' && !canRecruiterManageOffer(user, existing)) {
      res.status(403).json({ error: 'You do not own this offer.' });
      return;
    }

    if (existing.status === 'REVOKED') {
      res.status(409).json({ error: 'Offer is already revoked.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const { reason } = req.body;

    const updated = await offerRepository.update(existing.id, (offer) => ({
      ...offer,
      status: 'REVOKED',
      revokedAt: nowIso,
      revocationReason: reason,
      updatedAt: nowIso,
      auditLog: [
        ...offer.auditLog,
        {
          id: `aud_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: nowIso,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'REVOKED',
          summary: `Offer revoked: ${reason}`,
        },
      ],
    }));

    logger.info('Offer revoked', {
      offerId: existing.id,
      actorId: user.id,
      actorRole: user.role,
    });

    res.json({ offer: updated });
  }
);

offerRouter.post(
  '/:id/respond',
  requireRole('CANDIDATE'),
  validateBody(candidateDecisionSchema),
  async (req: AuthenticatedRequest, res) => {
    await offerRepository.refreshExpiredOffers();
    const user = req.authUser!;
    const existing = offerRepository.findById(String(req.params.id));

    if (!existing) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }

    if (existing.candidateEmail.toLowerCase() !== user.email.toLowerCase()) {
      res.status(403).json({ error: 'This offer is not addressed to your verified account.' });
      return;
    }

    if (existing.status !== 'ISSUED') {
      res.status(409).json({
        error: `Cannot respond to an offer with current status ${existing.status}.`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const { decision, note } = req.body;

    const updated = await offerRepository.update(existing.id, (offer) => ({
      ...offer,
      status: decision,
      respondedAt: nowIso,
      candidateResponseNote: note,
      updatedAt: nowIso,
      auditLog: [
        ...offer.auditLog,
        {
          id: `aud_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: nowIso,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: decision,
          summary: `Candidate ${decision.toLowerCase()} the offer${note ? `: "${note}"` : '.'}`,
        },
      ],
    }));

    logger.info('Candidate responded to offer', {
      offerId: existing.id,
      decision,
      candidateId: user.id,
    });

    res.json({ offer: updated });
  }
);
