import type { CompanyRecord, CompanyVerificationStatus } from '../../shared/types.js';
import { dbStore } from '../db/store.js';

export const companyRepository = {
  listAll(): CompanyRecord[] {
    return dbStore.read((state) => [...state.companies]);
  },

  findById(id: string): CompanyRecord | undefined {
    return dbStore.read((state) => state.companies.find((c) => c.id === id));
  },

  findByDomain(domain: string): CompanyRecord | undefined {
    const normalized = domain.trim().toLowerCase();
    return dbStore.read((state) =>
      state.companies.find((c) => c.domain.toLowerCase() === normalized)
    );
  },

  async create(company: CompanyRecord): Promise<CompanyRecord> {
    return dbStore.mutate((state) => {
      state.companies.push(company);
      return company;
    });
  },

  async updateVerification(
    id: string,
    status: CompanyVerificationStatus,
    verifiedBy: string,
    notes?: string
  ): Promise<CompanyRecord | null> {
    return dbStore.mutate((state) => {
      const company = state.companies.find((c) => c.id === id);
      if (!company) return null;
      company.verificationStatus = status;
      company.verifiedBy = verifiedBy;
      company.verifiedAt = new Date().toISOString();
      if (notes !== undefined) {
        company.notes = notes;
      }
      // Propagate updated company verification badge status onto existing offers
      for (const offer of state.offers) {
        if (offer.companyId === id) {
          offer.companyVerificationStatus = status;
        }
      }
      return { ...company };
    });
  },
};
