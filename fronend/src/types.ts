/** Alehulish domain types — aligned with backend.js & PWA architecture. */

export type Role = "user" | "worker" | "admin";

export interface AuthSession {
  uid: string;
  role: Role;
  backendRole: "woman" | "helper" | "admin";
  name: string;
  email: string;
  status: string;
  verified: boolean;
  isDemo: boolean;
  token?: string;
}

export type Screen =
  | "onboarding"
  | "login"
  | "home"
  | "request-status"
  | "contacts"
  | "support"
  | "coach"
  | "learn"
  | "lesson"
  | "account"
  | "worker"
  | "admin";

export type WorkerTab = "dashboard" | "incoming" | "active" | "earnings";

export type AdminTab = "overview" | "requests_reviews" | "workers" | "financials";

export type Language = "en" | "am";
export type VoiceLanguage = "en" | "am" | "om" | "ti";

export type SOSStatus =
  | "idle"
  | "consent"
  | "countdown"
  | "queued_offline"
  | "submitted"
  | "searching"
  | "worker_found"
  | "accepted"
  | "arriving"
  | "completed"
  | "none_available"
  | "cancelled";

export type PlanType = "none" | "monthly" | "quarterly";

export interface Profile {
  name: string;
  phone: string;
  registered: boolean;
  registeredAt?: string;
}

export type ContactChannel = "sms" | "voice" | "both";

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  relation?: string;
  channel: ContactChannel;
  isEmergency: boolean;
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  description: string;
  status: "completed" | "pending" | "failed";
}

export interface Subscription {
  plan: PlanType;
  startedAt?: string;
  graceEndsAt?: string;
  payments: Payment[];
}

export interface Settings {
  offline: boolean;
  locationSharing: boolean;
  discreetMode: boolean;
  noWorkersDemo: boolean;
  neutralNotifications: boolean;
  sosConfirmMode: "countdown_5s" | "quick_confirm";
}

export interface VoiceGuardConfig {
  armed: boolean;
  language: VoiceLanguage;
  customPhrase: string;
  optInAiVerification: boolean;
  wakeLockEnabled: boolean;
}

export interface PrivateNote {
  id: string;
  label: string;
  content: string;
  createdAt: string;
  mode: "note";
  sharedAutomatically: false;
}

export interface SOSRequest {
  id: string;
  status: SOSStatus;
  createdAt: number;
  offerSentAt?: number;
  offerExpiresAt?: number;
  acceptedAt?: number;
  arrivedAt?: number;
  completedAt?: number;
  workerId?: string;
  offeredHelperId?: string;
  workerName?: string;
  workerEta?: number;
  distanceKm?: number;
  area: string;
  address?: string;
  lat?: number;
  lng?: number;
  gpsShared?: boolean;
  fallbackTriggered?: boolean;
  isLiveServer?: boolean;
  reportedHelperIds?: string[];
  checkInStatus?: "pending" | "confirmed_safe" | "silent_protected";
  triggerSource?: "manual" | "voice" | "shortcut";
}

export interface WorkerRequest {
  id: string;
  area: string;
  address?: string;
  lat?: number;
  lng?: number;
  distanceKm: number;
  paymentStatus: "Reserved" | "Not Reserved";
  reservedAmountEtb?: number;
  createdAt: number;
  status: "pending" | "accepted" | "declined" | "completed" | "safety_cancelled";
  arrivedAt?: number;
  completionNotes?: string;
  completionOutcome?: string;
  safetyCancelReason?: string;
}

export interface WorkerPayout {
  id: string;
  requestId: string;
  area: string;
  amount: number;
  date: string;
  status: "Reserved" | "Approved" | "Paid" | "Failed";
}

export interface CoachMessage {
  id: string;
  role: "user" | "coach";
  text: string;
  timestamp: number;
}

export interface LessonProgress {
  completedIds: string[];
}

export interface AdminWorker {
  id: string;
  name: string;
  area: string;
  status: "active" | "inactive" | "pending";
  verified: boolean;
  badgeLevel: string;
  joinedDate: string;
  requestsHandled: number;
  rating: number;
}

export interface AdminPayment {
  id: string;
  workerName: string;
  requestId: string;
  amount: number;
  date: string;
  status: "pending" | "approved" | "rejected";
  reservationRule: "Reserved (100 ETB)" | "Not Reserved";
}

export interface AdminAppeal {
  id: string;
  requester: string;
  reason: string;
  date: string;
  status: "open" | "second_review" | "resolved" | "rejected";
  secondReviewNote?: string;
}

export interface AdminReviewItem {
  id: string;
  requestId: string;
  requesterInitials: string;
  workerName: string;
  area: string;
  outcome: string;
  date: string;
  paymentReservation: "Reserved (100 ETB)" | "Not Reserved";
  verificationStatus: "pending" | "approved" | "rejected" | "second_review";
  reviewNote?: string;
}

export interface FundAllocation {
  id: string;
  purpose: string;
  amount: number;
  date: string;
}

export interface AppState {
  role: Role | null;
  authSession: AuthSession | null;
  screen: Screen;
  workerTab: WorkerTab;
  language: Language;
  onboarded: boolean;
  profile: Profile | null;
  contacts: TrustedContact[];
  subscription: Subscription;
  settings: Settings;
  voiceGuard: VoiceGuardConfig;
  privateNotes: PrivateNote[];
  locationConsent: boolean;
  locked: boolean;
  hasPin: boolean;
  sosRequest: SOSRequest | null;
  queuedOfflineCount: number;
  staleQueuedSos: boolean;
  isBrowserOnline: boolean;
  workerQueue: WorkerRequest[];
  workerPayouts: WorkerPayout[];
  workerAvailable: boolean;
  lessons: LessonProgress;
  coachMessages: CoachMessage[];
  adminWorkers: AdminWorker[];
  adminPayments: AdminPayment[];
  adminAppeals: AdminAppeal[];
  adminReviews: AdminReviewItem[];
  fundAllocations: FundAllocation[];
  quickExit: boolean;
}
