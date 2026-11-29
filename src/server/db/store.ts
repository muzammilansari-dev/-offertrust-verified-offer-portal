import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { createInitialDatabaseState, type DatabaseState } from './seed.js';

class PersistentStore {
  private state: DatabaseState | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  private ensureInitialized(): DatabaseState {
    if (this.state) {
      return this.state;
    }

    const filePath = env.dataFilePath;
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.offers)) {
          this.state = parsed;
          logger.info('Loaded persistent OfferTrust store', {
            offers: parsed.offers.length,
            users: parsed.users.length,
            reports: parsed.fraudReports.length,
          });
          return this.state;
        }
      } catch (err) {
        logger.warn('Failed to parse existing store, reinitializing seed state', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const initial = createInitialDatabaseState(env.offerHashSecret);
    this.state = initial;
    this.persistSync(initial);
    logger.info('Initialized fresh OfferTrust store with seed data', {
      offers: initial.offers.length,
      companies: initial.companies.length,
    });
    return this.state;
  }

  private persistSync(snapshot: DatabaseState): void {
    const filePath = env.dataFilePath;
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempPath = `${filePath}.tmp.${process.pid}`;
    fs.writeFileSync(tempPath, JSON.stringify(snapshot, null, 2), 'utf8');
    fs.renameSync(tempPath, filePath);
  }

  getHmacSecret(): string {
    const state = this.ensureInitialized();
    return env.offerHashSecret || state.meta.installationHmacSecret;
  }

  read<T>(selector: (state: DatabaseState) => T): T {
    const state = this.ensureInitialized();
    return selector(state);
  }

  async mutate<T>(mutator: (state: DatabaseState) => T | Promise<T>): Promise<T> {
    const run = this.writeQueue.then(async () => {
      const state = this.ensureInitialized();
      const result = await mutator(state);
      this.persistSync(state);
      return result;
    });
    this.writeQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }
}

export const dbStore = new PersistentStore();
