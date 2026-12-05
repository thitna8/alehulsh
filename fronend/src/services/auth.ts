/**
 * Auth Service Abstraction — Firebase Auth-ready interface matching backend.js,
 * backed by local demo session storage until live Firebase credentials are wired.
 */
import type { Role } from "../types";

export interface AuthSession {
  uid: string;
  role: Role;
  displayName: string;
  phoneOrEmail: string;
  isDemo: boolean;
}

export interface AuthService {
  getCurrentSession(): AuthSession | null;
  signInDemo(role: Role, displayName?: string): Promise<AuthSession>;
  signOut(): Promise<void>;
}

const DEMO_USERS: Record<Role, AuthSession> = {
  user: {
    uid: "demo-woman-01",
    role: "user",
    displayName: "Selam Abebe",
    phoneOrEmail: "+251 911 234 567",
    isDemo: true,
  },
  worker: {
    uid: "demo-worker-01",
    role: "worker",
    displayName: "Marta Bekele",
    phoneOrEmail: "marta.worker@alehulish.demo",
    isDemo: true,
  },
  admin: {
    uid: "demo-admin-01",
    role: "admin",
    displayName: "Coordinator Desk",
    phoneOrEmail: "admin@alehulish.demo",
    isDemo: true,
  },
};

export const authService: AuthService = {
  getCurrentSession() {
    try {
      const raw = localStorage.getItem("alehulish:role");
      if (!raw) return null;
      const role = JSON.parse(raw) as Role | null;
      return role ? DEMO_USERS[role] : null;
    } catch {
      return null;
    }
  },
  async signInDemo(role, displayName) {
    const base = DEMO_USERS[role];
    return {
      ...base,
      displayName: displayName?.trim() || base.displayName,
    };
  },
  async signOut() {
    localStorage.removeItem("alehulish:role");
  },
};
