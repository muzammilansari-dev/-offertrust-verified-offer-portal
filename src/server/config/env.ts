import crypto from 'crypto';
import path from 'path';

const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : ephemeralJwtSecret,
  offerHashSecret: process.env.OFFER_HASH_SECRET?.trim() || '',
  enableDemoMode: process.env.ENABLE_DEMO_MODE !== 'false',
  dataFilePath: process.env.DATA_FILE_PATH
    ? path.resolve(process.cwd(), process.env.DATA_FILE_PATH)
    : path.resolve(process.cwd(), 'data', 'offertrust-db.json'),
};
