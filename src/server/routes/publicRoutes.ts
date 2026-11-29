import { Router } from 'express';
import { snapshotIntegrityCheckSchema } from '../../shared/schemas.js';
import { validateBody } from '../middleware/validate.js';
import { companyRepository } from '../repositories/companyRepository.js';
import { verificationService } from '../services/verificationService.js';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'offertrust',
    timestamp: new Date().toISOString(),
  });
});

publicRouter.get('/verify/:verificationId', async (req, res) => {
  const key = String(req.params.verificationId || '').trim();
  if (!key || key.length < 4 || key.length > 64) {
    res.status(400).json({ error: 'Provide a valid Verification ID or token.' });
    return;
  }

  const result = await verificationService.lookupPublicOffer(key);
  res.json(result);
});

publicRouter.post(
  '/verify-integrity',
  validateBody(snapshotIntegrityCheckSchema),
  (req, res) => {
    const comparison = verificationService.compareSnapshotAgainstOfficial(req.body);
    if (!comparison) {
      res.status(404).json({
        error: 'No issued offer found for this Verification ID.',
      });
      return;
    }
    res.json(comparison);
  }
);

publicRouter.get('/registry', (_req, res) => {
  const companies = companyRepository.listAll().map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.domain,
    verificationStatus: c.verificationStatus,
    verifiedAt: c.verifiedAt,
    industry: c.industry,
    headquarters: c.headquarters,
  }));
  res.json({ companies });
});
