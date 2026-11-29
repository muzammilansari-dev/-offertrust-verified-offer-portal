import type { UserPublicProfile, UserRecord, UserRole } from '../../shared/types.js';
import { dbStore } from '../db/store.js';

export function toPublicUser(user: UserRecord): UserPublicProfile {
  const { passwordHash: _passwordHash, isDemoAccount: _demo, ...rest } = user;
  return rest;
}

export const userRepository = {
  findByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return dbStore.read((state) => state.users.find((u) => u.email.toLowerCase() === normalized));
  },

  findById(id: string): UserRecord | undefined {
    return dbStore.read((state) => state.users.find((u) => u.id === id));
  },

  findDemoByRole(role: UserRole): UserRecord | undefined {
    return dbStore.read((state) => state.users.find((u) => u.isDemoAccount && u.role === role));
  },

  listDemoAccounts(): UserPublicProfile[] {
    return dbStore.read((state) => {
      const roles: UserRole[] = ['CANDIDATE', 'RECRUITER', 'VERIFIER_ADMIN'];
      return roles
        .map((r) => state.users.find((u) => u.isDemoAccount && u.role === r))
        .filter((u): u is UserRecord => Boolean(u))
        .map(toPublicUser);
    });
  },

  async createUser(user: UserRecord): Promise<UserPublicProfile> {
    return dbStore.mutate((state) => {
      state.users.push(user);
      return toPublicUser(user);
    });
  },
};
