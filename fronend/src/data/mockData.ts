import type {
  AdminAppeal,
  AdminPayment,
  AdminReviewItem,
  AdminWorker,
  FundAllocation,
  TrustedContact,
  WorkerPayout,
  WorkerRequest,
} from "../types";

export const DEMO_ADDIS_AREAS = [
  { name: "Bole Medhanialem", address: "Cameroon St, near Edna Mall, Bole", lat: 8.9972, lng: 38.7868, simulatedWorkers: 3 },
  { name: "Kazanchis", address: "Marshal Tito St, Kazanchis", lat: 9.0156, lng: 38.7686, simulatedWorkers: 2 },
  { name: "Sarbet", address: "Africa Ave / Vatican Rd, Sarbet", lat: 8.9935, lng: 38.7445, simulatedWorkers: 2 },
  { name: "Piassa", address: "Churchill Ave, Arada / Piassa", lat: 9.0331, lng: 38.7501, simulatedWorkers: 1 },
];

export const INITIAL_DEMO_CONTACTS: TrustedContact[] = [];

export const INITIAL_WORKER_QUEUE: WorkerRequest[] = [
  {
    id: "REQ-4081",
    area: "Bole Medhanialem",
    address: "Cameroon St, near Medhanialem Church",
    lat: 8.9972,
    lng: 38.7868,
    distanceKm: 1.2,
    paymentStatus: "Reserved",
    reservedAmountEtb: 100,
    createdAt: Date.now() - 180_000,
    status: "pending",
  },
  {
    id: "REQ-4082",
    area: "Kazanchis",
    address: "Marshal Tito Rd, near ECA",
    lat: 9.0156,
    lng: 38.7686,
    distanceKm: 2.4,
    paymentStatus: "Not Reserved",
    reservedAmountEtb: 0,
    createdAt: Date.now() - 95_000,
    status: "pending",
  },
];

export const INITIAL_WORKER_PAYOUTS: WorkerPayout[] = [
  { id: "PAY-901", requestId: "REQ-4012", area: "Bole", amount: 100, date: "2026-12-03", status: "Paid" },
  { id: "PAY-902", requestId: "REQ-4035", area: "Kazanchis", amount: 100, date: "2026-12-04", status: "Approved" },
  { id: "PAY-903", requestId: "REQ-4068", area: "Sarbet", amount: 100, date: "2026-12-05", status: "Reserved" },
  { id: "PAY-904", requestId: "REQ-3994", area: "Piassa", amount: 100, date: "2026-11-29", status: "Failed" },
];

export const INITIAL_ADMIN_WORKERS: AdminWorker[] = [
  { id: "w1", name: "Marta Bekele", area: "Bole", status: "active", verified: true, badgeLevel: "ID & Training Verified", joinedDate: "2026-06-12", requestsHandled: 14, rating: 4.8 },
  { id: "w2", name: "Yonas Tesfaye", area: "Kazanchis", status: "active", verified: true, badgeLevel: "ID & Training Verified", joinedDate: "2026-07-20", requestsHandled: 9, rating: 4.6 },
  { id: "w3", name: "Sara Girma", area: "Sarbet", status: "pending", verified: false, badgeLevel: "Pending Background Check", joinedDate: "2026-12-02", requestsHandled: 0, rating: 0 },
  { id: "w4", name: "Abebe Kebede", area: "Piassa", status: "inactive", verified: true, badgeLevel: "ID Verified (Paused)", joinedDate: "2026-05-03", requestsHandled: 6, rating: 4.2 },
];

export const INITIAL_ADMIN_PAYMENTS: AdminPayment[] = [
  { id: "p1", workerName: "Marta Bekele", requestId: "REQ-4012", amount: 100, date: "2026-12-03", status: "approved", reservationRule: "Reserved (100 ETB)" },
  { id: "p2", workerName: "Yonas Tesfaye", requestId: "REQ-4035", amount: 100, date: "2026-12-04", status: "pending", reservationRule: "Reserved (100 ETB)" },
  { id: "p3", workerName: "Marta Bekele", requestId: "REQ-4068", amount: 100, date: "2026-12-05", status: "pending", reservationRule: "Not Reserved" },
];

export const INITIAL_ADMIN_APPEALS: AdminAppeal[] = [
  {
    id: "a1",
    requester: "S.A. (ID #882)",
    reason: "Request cancelled before worker arrived — dispute regarding reserved assistance",
    date: "2026-12-04",
    status: "open",
  },
  {
    id: "a2",
    requester: "H.T. (ID #419)",
    reason: "Worker delayed beyond ETA — second-review requested",
    date: "2026-12-01",
    status: "second_review",
    secondReviewNote: "Escalated to regional coordinator for audit.",
  },
];

export const INITIAL_ADMIN_REVIEWS: AdminReviewItem[] = [
  {
    id: "rev1",
    requestId: "REQ-4068",
    requesterInitials: "S.A. (#882)",
    workerName: "Marta Bekele",
    area: "Bole Medhanialem",
    outcome: "Escorted to safe public transit",
    date: "2026-12-05",
    paymentReservation: "Reserved (100 ETB)",
    verificationStatus: "pending",
  },
  {
    id: "rev2",
    requestId: "REQ-4051",
    requesterInitials: "T.B. (#310)",
    workerName: "Yonas Tesfaye",
    area: "Piassa",
    outcome: "No contact on arrival — disputed arrival window",
    date: "2026-12-04",
    paymentReservation: "Reserved (100 ETB)",
    verificationStatus: "rejected",
    reviewNote: "Initial automated check flagged ETA mismatch; eligible for Second Review.",
  },
  {
    id: "rev3",
    requestId: "REQ-4035",
    requesterInitials: "M.G. (#519)",
    workerName: "Yonas Tesfaye",
    area: "Kazanchis",
    outcome: "Referred to support organization",
    date: "2026-12-03",
    paymentReservation: "Not Reserved",
    verificationStatus: "approved",
  },
];

export const INITIAL_FUND_ALLOCATIONS: FundAllocation[] = [
  { id: "f1", purpose: "Worker safety training — December cohort", amount: 5000, date: "2026-12-01" },
  { id: "f2", purpose: "Community awareness & clinic referral flyers", amount: 1200, date: "2026-12-03" },
  { id: "f3", purpose: "100 ETB emergency worker dispatch reserve", amount: 3500, date: "2026-12-04" },
];

export const MONTHLY_FINANCIAL_REPORT_DEMO = {
  month: "December 2026 (Simulated Demo)",
  monthlyPlansEtb: 2400,
  quarterlyPlansEtb: 1800,
  totalSubscriptionsEtb: 4200,
  totalRegistrationsEtb: 1800,
  reservedForAssistanceEtb: 2900,
  approvedPayoutsEtb: 2400,
  paidOutToWorkersEtb: 2100,
  failedPayoutsEtb: 200,
  supportFundBalanceEtb: 3100,
  freeSosRequestsCount: 38,
};
