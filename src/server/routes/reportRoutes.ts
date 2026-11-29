import crypto from 'crypto';
import { Router } from 'express';
import { createFraudReportSchema, resolveFraudReportSchema } from '../../shared/schemas.js';
import type { FraudReportRecord } from '../../shared/types.js';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { offerRepository } from '../repositories/offerRepository.js';
import { reportRepository } from '../repositories/reportRepository.js';
import { logger } from '../utils/logger.js';

export const reportRouter = Router();

reportRouter.use(requireAuth);

reportRouter.get('/', (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  if (user.role === 'VERIFIER_ADMIN') {
    res.json({ reports: reportRepository.listAll() });
    return;
  }
  res.json({ reports: reportRepository.listByReporter(user.id) });
});

reportRouter.post(
  '/',
  validateBody(createFraudReportSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { verificationId, reportedCompanyName, reasonCategory, description, evidenceNotes } =
      req.body;

    const linkedOffer = offerRepository.findByVerificationKey(verificationId);
    const nowIso = new Date().toISOString();

    const newReport: FraudReportRecord = {
      id: `rep_${crypto.randomBytes(6).toString('hex')}`,
      offerId: linkedOffer?.id,
      verificationId: linkedOffer?.verificationId || verificationId.toUpperCase(),
      reportedCompanyName,
      reporterId: user.id,
      reporterName: user.fullName,
      reporterEmail: user.email,
      reasonCategory,
      description,
      evidenceNotes,
      status: 'OPEN',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const created = await reportRepository.create(newReport);

    if (linkedOffer) {
      await offerRepository.update(linkedOffer.id, (offer) => ({
        ...offer,
        updatedAt: nowIso,
        auditLog: [
          ...offer.auditLog,
          {
            id: `aud_${crypto.randomBytes(4).toString('hex')}`,
            timestamp: nowIso,
            actorId: user.id,
            actorName: user.fullName,
            actorRole: user.role,
            action: 'FLAGGED_BY_REPORT',
            summary: `Suspicious activity report filed (${reasonCategory}).`,
          },
        ],
      }));
    }

    logger.warn('Fraud report submitted', {
      reportId: created.id,
      verificationId: created.verificationId,
      reasonCategory,
    });

    res.status(201).json({ report: created });
  }
);

reportRouter.patch(
  '/:id',
  requireRole('VERIFIER_ADMIN'),
  validateBody(resolveFraudReportSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const existing = reportRepository.findById(String(req.params.id));

    if (!existing) {
      res.status(404).json({ error: 'Fraud report not found.' });
      return;
    }

    const { status, resolutionNotes, revokeLinkedOffer } = req.body;
    const nowIso = new Date().toISOString();

    const updated = await reportRepository.update(existing.id, (report) => ({
      ...report,
      status,
      resolutionNotes,
      reviewedBy: user.fullName,
      reviewedAt: nowIso,
      updatedAt: nowIso,
    }));

    if (revokeLinkedOffer && existing.offerId) {
      const linkedOffer = offerRepository.findById(existing.offerId);
      if (linkedOffer && linkedOffer.status !== 'REVOKED') {
        await offerRepository.update(linkedOffer.id, (offer) => ({
          ...offer,
          status: 'REVOKED',
          revokedAt: nowIso,
          revocationReason: `Trust & Safety action: ${resolutionNotes}`,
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
              summary: `Revoked following Trust & Safety review (${status}): ${resolutionNotes}`,
            },
          ],
        }));
      }
    }

    logger.info('Fraud report updated by Verifier Admin', {
      reportId: existing.id,
      status,
      adminId: user.id,
    });

    res.json({ report: updated });
  }
);
