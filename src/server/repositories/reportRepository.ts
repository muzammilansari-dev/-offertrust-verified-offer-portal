import type { FraudReportRecord } from '../../shared/types.js';
import { dbStore } from '../db/store.js';

export const reportRepository = {
  listAll(): FraudReportRecord[] {
    return dbStore.read((state) =>
      [...state.fraudReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    );
  },

  listByReporter(reporterId: string): FraudReportRecord[] {
    return dbStore.read((state) =>
      state.fraudReports
        .filter((r) => r.reporterId === reporterId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    );
  },

  listByVerificationId(verificationId: string): FraudReportRecord[] {
    const normalized = verificationId.trim().toUpperCase();
    return dbStore.read((state) =>
      state.fraudReports.filter((r) => r.verificationId.toUpperCase() === normalized)
    );
  },

  findById(id: string): FraudReportRecord | undefined {
    return dbStore.read((state) => state.fraudReports.find((r) => r.id === id));
  },

  async create(report: FraudReportRecord): Promise<FraudReportRecord> {
    return dbStore.mutate((state) => {
      state.fraudReports.unshift(report);
      return report;
    });
  },

  async update(
    id: string,
    updater: (report: FraudReportRecord) => FraudReportRecord
  ): Promise<FraudReportRecord | null> {
    return dbStore.mutate((state) => {
      const idx = state.fraudReports.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      const updated = updater(state.fraudReports[idx]);
      state.fraudReports[idx] = updated;
      return updated;
    });
  },
};
