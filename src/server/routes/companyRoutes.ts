import { Router } from 'express';
import { updateCompanyVerificationSchema } from '../../shared/schemas.js';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { companyRepository } from '../repositories/companyRepository.js';
import { logger } from '../utils/logger.js';

export const companyRouter = Router();

companyRouter.use(requireAuth);

companyRouter.get('/', (_req, res) => {
  res.json({ companies: companyRepository.listAll() });
});

companyRouter.patch(
  '/:id/verification',
  requireRole('VERIFIER_ADMIN'),
  validateBody(updateCompanyVerificationSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { verificationStatus, notes } = req.body;
    const updated = await companyRepository.updateVerification(
      String(req.params.id),
      verificationStatus,
      user.fullName,
      notes
    );

    if (!updated) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    logger.info('Updated company domain verification status', {
      companyId: updated.id,
      verificationStatus,
      adminId: user.id,
    });

    res.json({ company: updated });
  }
);
