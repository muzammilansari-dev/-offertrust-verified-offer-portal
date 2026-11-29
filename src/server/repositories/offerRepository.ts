import type { OfferRecord } from '../../shared/types.js';
import { dbStore } from '../db/store.js';

function isOfferExpired(offer: OfferRecord, todayIsoDate: string): boolean {
  return offer.status === 'ISSUED' && offer.validUntil < todayIsoDate;
}

export const offerRepository = {
  async refreshExpiredOffers(): Promise<void> {
    const today = new Date().toISOString().slice(0, 10);
    const hasExpired = dbStore.read((state) =>
      state.offers.some((o) => isOfferExpired(o, today))
    );
    if (!hasExpired) return;

    await dbStore.mutate((state) => {
      const nowIso = new Date().toISOString();
      for (const offer of state.offers) {
        if (isOfferExpired(offer, today)) {
          offer.status = 'EXPIRED';
          offer.updatedAt = nowIso;
          offer.auditLog.push({
            id: `aud_exp_${Date.now()}_${offer.id.slice(-4)}`,
            timestamp: nowIso,
            actorId: 'system',
            actorName: 'OfferTrust Registry',
            actorRole: 'SYSTEM',
            action: 'EXPIRED_AUTO',
            summary: `Offer automatically marked expired after validity deadline (${offer.validUntil}).`,
          });
        }
      }
    });
  },

  listAll(): OfferRecord[] {
    return dbStore.read((state) =>
      [...state.offers].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    );
  },

  listByRecruiterOrCompany(recruiterId: string, companyId?: string): OfferRecord[] {
    return dbStore.read((state) =>
      state.offers
        .filter((o) => o.recruiterId === recruiterId || (companyId && o.companyId === companyId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    );
  },

  listForCandidateEmail(email: string): OfferRecord[] {
    const normalized = email.trim().toLowerCase();
    return dbStore.read((state) =>
      state.offers
        .filter((o) => o.candidateEmail.toLowerCase() === normalized && o.status !== 'DRAFT')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    );
  },

  findById(id: string): OfferRecord | undefined {
    return dbStore.read((state) => state.offers.find((o) => o.id === id));
  },

  findByVerificationKey(key: string): OfferRecord | undefined {
    const normalized = key.trim();
    return dbStore.read((state) =>
      state.offers.find(
        (o) =>
          o.verificationId.toUpperCase() === normalized.toUpperCase() ||
          o.verificationToken === normalized
      )
    );
  },

  async create(offer: OfferRecord): Promise<OfferRecord> {
    return dbStore.mutate((state) => {
      state.offers.unshift(offer);
      return offer;
    });
  },

  async update(id: string, updater: (offer: OfferRecord) => OfferRecord): Promise<OfferRecord | null> {
    return dbStore.mutate((state) => {
      const idx = state.offers.findIndex((o) => o.id === id);
      if (idx === -1) return null;
      const updated = updater(state.offers[idx]);
      state.offers[idx] = updated;
      return updated;
    });
  },
};
