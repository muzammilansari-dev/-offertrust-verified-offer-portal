import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import { demoLoginSchema, loginSchema, registerSchema } from '../../shared/schemas.js';
import type { CompanyRecord, UserRecord } from '../../shared/types.js';
import { env } from '../config/env.js';
import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { companyRepository } from '../repositories/companyRepository.js';
import { toPublicUser, userRepository } from '../repositories/userRepository.js';
import { logger } from '../utils/logger.js';

export const authRouter = Router();

authRouter.get('/me', (req: AuthenticatedRequest, res) => {
  res.json({
    user: req.authUser || null,
    demoModeEnabled: env.enableDemoMode,
  });
});

authRouter.get('/demo-accounts', (_req, res) => {
  if (!env.enableDemoMode) {
    res.status(404).json({ error: 'Demo mode is disabled.' });
    return;
  }
  res.json({ accounts: userRepository.listDemoAccounts() });
});

authRouter.post('/register', validateBody(registerSchema), async (req, res) => {
  const { fullName, email, password, role, companyName, companyDomain } = req.body;

  const existing = userRepository.findByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let resolvedCompanyId: string | undefined;
  let resolvedCompanyName: string | undefined;

  if (role === 'RECRUITER') {
    if (!companyName || !companyDomain) {
      res.status(400).json({
        error: 'Recruiter accounts require a company name and corporate domain.',
      });
      return;
    }

    const existingCompany = companyRepository.findByDomain(companyDomain);
    if (existingCompany) {
      resolvedCompanyId = existingCompany.id;
      resolvedCompanyName = existingCompany.name;
    } else {
      const newCompany: CompanyRecord = {
        id: `comp_${crypto.randomBytes(6).toString('hex')}`,
        name: companyName,
        domain: companyDomain,
        verificationStatus: 'PENDING_REVIEW',
        industry: 'Technology & Services',
        headquarters: 'Pending Verification',
        notes: 'Self-registered recruiter domain awaiting Trust & Safety verification.',
        createdAt: new Date().toISOString(),
      };
      await companyRepository.create(newCompany);
      resolvedCompanyId = newCompany.id;
      resolvedCompanyName = newCompany.name;
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newUser: UserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    email,
    fullName,
    role,
    companyId: resolvedCompanyId,
    companyName: resolvedCompanyName,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  const publicUser = await userRepository.createUser(newUser);
  const token = signSessionToken(publicUser);
  setSessionCookie(req, res, token);

  logger.info('Registered new user account', { userId: publicUser.id, role: publicUser.role });
  res.status(201).json({ user: publicUser });
});

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = userRepository.findByEmail(email);

  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    logger.warn('Failed login attempt', { email });
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const publicUser = toPublicUser(user);
  const token = signSessionToken(publicUser);
  setSessionCookie(req, res, token);

  logger.info('User signed in', { userId: publicUser.id, role: publicUser.role });
  res.json({ user: publicUser });
});

authRouter.post('/demo-login', validateBody(demoLoginSchema), (req, res) => {
  if (!env.enableDemoMode) {
    res.status(403).json({ error: 'Demo access is disabled in this environment.' });
    return;
  }

  const { role } = req.body;
  const demoUser = userRepository.findDemoByRole(role);
  if (!demoUser) {
    res.status(404).json({ error: 'Demo user for requested role was not found.' });
    return;
  }

  const publicUser = toPublicUser(demoUser);
  const token = signSessionToken(publicUser);
  setSessionCookie(req, res, token);

  logger.info('Demo role sign-in', { userId: publicUser.id, role: publicUser.role });
  res.json({ user: publicUser });
});

authRouter.post('/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});
