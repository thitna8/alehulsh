/**
 * Auth Service Abstraction — wires POST /api/auth/signin and POST /api/auth/signout
 * against server.js, mapping backend roles ("woman" | "helper" | "admin") to
 * frontend roles ("user" | "worker" | "admin"), with graceful demo fallback.
 */
import type { Role } from "../types";
import {
  apiClient,
  ApiClientError,
  clearAuthToken,
  getApiMode,
  isLiveApiEnabled,
  setAuthToken,
} from "./apiClient";
import { readJSON, storage, writeJSON } from "./storage";

export type BackendRole = "woman" | "helper" | "admin";

export interface AuthSession {
  uid: string;
  role: Role;
  backendRole: BackendRole;
  name: string;
  email: string;
  status: string;
  verified: boolean;
  isDemo: boolean;
  token?: string;
}

export interface SeededAccount {
  email: string;
  password: string;
  uid: string;
  role: Role;
  backendRole: BackendRole;
  name: string;
  status: string;
  verified: boolean;
  label: string;
}

export const SEEDED_ACCOUNTS: SeededAccount[] = [
  {
    email: "woman@alehulish.test",
    password: "Test1234!",
    uid: "woman-1",
    role: "user",
    backendRole: "woman",
    name: "Test Woman",
    status: "active",
    verified: false,
    label: "Woman (User)",
  },
  {
    email: "helper1@alehulish.test",
    password: "Test1234!",
    uid: "helper-1",
    role: "worker",
    backendRole: "helper",
    name: "Test Helper 1",
    status: "active",
    verified: true,
    label: "Helper 1 (Worker)",
  },
  {
    email: "helper2@alehulish.test",
    password: "Test1234!",
    uid: "helper-2",
    role: "worker",
    backendRole: "helper",
    name: "Test Helper 2",
    status: "active",
    verified: true,
    label: "Helper 2 (Worker)",
  },
  {
    email: "admin@alehulish.test",
    password: "Test1234!",
    uid: "admin-1",
    role: "admin",
    backendRole: "admin",
    name: "Test Admin",
    status: "active",
    verified: true,
    label: "Admin Console",
  },
];

const SESSION_KEY = "alehulish:authSession";

export function mapBackendRole(backendRole: string): Role {
  if (backendRole === "helper" || backendRole === "worker") return "worker";
  if (backendRole === "admin") return "admin";
  return "user";
}

function toBackendRole(role: Role): BackendRole {
  if (role === "worker") return "helper";
  if (role === "admin") return "admin";
  return "woman";
}

function saveSession(session: AuthSession | null): void {
  if (!session) {
    storage.removeItem(SESSION_KEY);
  } else {
    writeJSON(SESSION_KEY, session);
  }
}

export const authService = {
  getCurrentSession(): AuthSession | null {
    const saved = readJSON<AuthSession | null>(SESSION_KEY, null);
    if (saved && saved.uid && saved.role) {
      return saved;
    }
    return null;
  },

  async signIn(
    email: string,
    password: string,
    options: { tryLive?: boolean } = {}
  ): Promise<AuthSession> {
    const normalizedEmail = email.trim().toLowerCase();
    const shouldTryLive = options.tryLive ?? isLiveApiEnabled();

    if (shouldTryLive) {
      try {
        const res = await apiClient.post<{
          token: string;
          uid: string;
          role: string;
          name: string | null;
          status?: string;
          verified?: boolean;
        }>("/api/auth/signin", { email: normalizedEmail, password });

        const mappedRole = mapBackendRole(res.role);
        const session: AuthSession = {
          uid: res.uid,
          role: mappedRole,
          backendRole: toBackendRole(mappedRole),
          name: res.name || normalizedEmail,
          email: normalizedEmail,
          status: res.status || "active",
          verified: Boolean(res.verified),
          isDemo: false,
          token: res.token,
        };
        setAuthToken(res.token);
        saveSession(session);
        return session;
      } catch (err) {
        if (err instanceof ApiClientError && err.code !== "network-error" && err.code !== "request-timeout") {
          throw err;
        }
        // If backend unreachable & in demo mode (or fallback allowed), fall through to local seeded check
        if (getApiMode() === "live" && options.tryLive === true) {
          // Graceful fallback to local demo session if server.js isn't running
        }
      }
    }

    const seeded = SEEDED_ACCOUNTS.find((a) => a.email === normalizedEmail);
    if (seeded) {
      if (password && password !== seeded.password) {
        throw new ApiClientError("auth/invalid-credential", "Invalid email or password.", 401);
      }
      const session: AuthSession = {
        uid: seeded.uid,
        role: seeded.role,
        backendRole: seeded.backendRole,
        name: seeded.name,
        email: seeded.email,
        status: seeded.status,
        verified: seeded.verified,
        isDemo: true,
      };
      clearAuthToken();
      saveSession(session);
      return session;
    }

    if (!normalizedEmail || !password) {
      throw new ApiClientError("auth/invalid-credential", "Enter both email and password.", 400);
    }

    const guessedRole: Role = normalizedEmail.includes("admin")
      ? "admin"
      : normalizedEmail.includes("helper") || normalizedEmail.includes("worker")
      ? "worker"
      : "user";

    const session: AuthSession = {
      uid: `demo-${guessedRole}-${Date.now().toString().slice(-4)}`,
      role: guessedRole,
      backendRole: toBackendRole(guessedRole),
      name: normalizedEmail.split("@")[0] || "Demo User",
      email: normalizedEmail,
      status: "active",
      verified: guessedRole !== "user",
      isDemo: true,
    };
    clearAuthToken();
    saveSession(session);
    return session;
  },

  async signInSeeded(email: string): Promise<AuthSession> {
    const seeded = SEEDED_ACCOUNTS.find((a) => a.email === email.toLowerCase());
    if (!seeded) {
      throw new ApiClientError("auth/user-not-found", "Seeded account not found.", 404);
    }
    return this.signIn(seeded.email, seeded.password, { tryLive: isLiveApiEnabled() });
  },

  async signInDemo(role: Role, displayName?: string): Promise<AuthSession> {
    const seeded = SEEDED_ACCOUNTS.find((a) => a.role === role) || SEEDED_ACCOUNTS[0];
    const session: AuthSession = {
      uid: seeded.uid,
      role,
      backendRole: toBackendRole(role),
      name: displayName?.trim() || seeded.name,
      email: seeded.email,
      status: seeded.status,
      verified: seeded.verified,
      isDemo: true,
    };
    clearAuthToken();
    saveSession(session);
    return session;
  },

  async signOut(): Promise<void> {
    if (isLiveApiEnabled()) {
      try {
        await apiClient.post("/api/auth/signout");
      } catch {
        // Proceed with local cleanup if offline/unreachable
      }
    }
    clearAuthToken();
    saveSession(null);
    storage.removeItem("alehulish:role");
  },
};
