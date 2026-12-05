import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  Wallet,
  Scale,
  ShieldCheck,
  CheckCircle2,
  Power,
} from "lucide-react";
import { BRAND } from "../../constants";
import { MONTHLY_FINANCIAL_REPORT_DEMO } from "../../data/mockData";
import { approveWorker, setRole, toggleWorkerStatus, useAppState } from "../../lib/store";
import type { AdminTab } from "../../types";
import { Avatar, BrandMark, Button, Card, StatusPill } from "../../components/kit";
import { SimulatedBadge } from "../../components/StatusBadge";
import FinancialReportScreen from "./FinancialReportScreen";
import ReviewScreen from "./ReviewScreen";

const TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: "requests_reviews", label: "Requests & Reviews", icon: <Scale className="h-4 w-4" /> },
  { id: "workers", label: "Workers", icon: <Users className="h-4 w-4" /> },
  { id: "financials", label: "Financials", icon: <Wallet className="h-4 w-4" /> },
];

function StatCard({
  label,
  value,
  tone = "navy",
}: {
  label: string;
  value: string | number;
  tone?: "navy" | "teal" | "warn" | "danger";
}) {
  const tones = {
    navy: "bg-[#EAF2FB] text-[#102A43]",
    teal: "bg-[#E6F4F1] text-[#1E7F74]",
    warn: "bg-[#FBF3DF] text-[#B45309]",
    danger: "bg-[#FEF3F2] text-[#D92D20]",
  };
  return (
    <Card className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex w-fit rounded-lg px-2.5 py-1 font-display text-[18px] font-bold ${tones[tone]}`}>
          {value}
        </span>
        <SimulatedBadge label="Simulated" />
      </div>
      <span className="text-[13px] font-medium text-[#486581]">{label}</span>
    </Card>
  );
}

export default function AdminDashboard() {
  const { adminWorkers, adminReviews, adminAppeals, workerQueue } = useAppState();
  const [tab, setTab] = useState<AdminTab>("overview");

  const activeWorkers = adminWorkers.filter((w) => w.status === "active").length;
  const pendingWorkers = adminWorkers.filter((w) => w.status === "pending").length;
  const activeRequestsCount = workerQueue.filter((r) => r.status === "pending" || r.status === "accepted").length;
  const pendingReviewsCount = adminReviews.filter((r) => r.verificationStatus === "pending").length;
  const secondReviewCount =
    adminReviews.filter((r) => r.verificationStatus === "second_review" || r.verificationStatus === "rejected").length +
    adminAppeals.filter((a) => a.status === "open" || a.status === "second_review").length;

  return (
    <div className="flex min-h-[720px] bg-[#F8F9FA]">
      {/* Dedicated Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#D9E2EC] bg-white p-4 md:flex">
        <div className="mb-6 flex items-center gap-2.5">
          <BrandMark size={30} />
          <div>
            <p className="font-display text-[15px] font-bold text-[#102A43]">{BRAND.name}</p>
            <p className="text-[12px] text-[#486581]">Admin Console</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Admin navigation">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium transition-colors ${
                tab === t.id
                  ? "bg-[#102A43] text-white"
                  : "text-[#486581] hover:bg-[#EAF2FB] hover:text-[#102A43]"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto rounded-xl bg-[#EAF2FB] p-3 text-[12px] text-[#486581]">
          <p className="flex items-center gap-1.5 font-semibold text-[#102A43]">
            <ShieldCheck className="h-4 w-4 text-[#1E7F74]" /> Minimal PII Mode
          </p>
          <p className="mt-1 leading-relaxed">
            All metrics, balances, and payouts are simulated locally. Masked IDs/initials only.
          </p>
        </div>
      </aside>

      {/* Responsive Console Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mb-5 flex gap-2 overflow-x-auto md:hidden">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold ${
                tab === t.id
                  ? "bg-[#102A43] text-white"
                  : "border border-[#D9E2EC] bg-white text-[#486581]"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-[22px] font-bold text-[#102A43]">
            {TABS.find((t) => t.id === tab)?.label}
          </h1>
          <div className="flex items-center gap-2">
            <SimulatedBadge label="Simulated Admin Data" />
            <Button variant="outline" className="!min-h-[34px] !px-3 !text-[12px] md:hidden" onClick={() => setRole("user")}>
              Switch to Woman
            </Button>
          </div>
        </div>

        <div className="mt-5">
          {tab === "overview" && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Active / Pending workers" value={`${activeWorkers} / ${pendingWorkers}`} tone="teal" />
                <StatCard label="Active SOS requests" value={activeRequestsCount} tone="navy" />
                <StatCard
                  label="Support fund pool balance"
                  value={`${MONTHLY_FINANCIAL_REPORT_DEMO.supportFundBalanceEtb.toLocaleString()} ETB`}
                  tone="warn"
                />
                <StatCard
                  label="Reserved 100 ETB obligations"
                  value={`${MONTHLY_FINANCIAL_REPORT_DEMO.reservedForAssistanceEtb.toLocaleString()} ETB`}
                  tone="danger"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="space-y-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-[#1E7F74]">
                    Verification &amp; Second-Review Queue
                  </p>
                  <div className="space-y-2 text-[13px] text-[#486581]">
                    <div className="flex justify-between">
                      <span>Pending assistance verifications</span>
                      <span className="font-bold text-[#102A43]">{pendingReviewsCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rejected / Second-review disputes</span>
                      <span className="font-bold text-[#D92D20]">{secondReviewCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pending worker approvals</span>
                      <span className="font-bold text-[#B45309]">{pendingWorkers}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button variant="primary" className="!min-h-[38px] !text-[12px]" onClick={() => setTab("requests_reviews")}>
                      Open Requests &amp; Reviews
                    </Button>
                    <Button variant="outline" className="!min-h-[38px] !text-[12px]" onClick={() => setTab("workers")}>
                      Review Workers
                    </Button>
                  </div>
                </Card>

                <Card className="space-y-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-[#1E7F74]">
                    Support Fund Summary ({MONTHLY_FINANCIAL_REPORT_DEMO.month})
                  </p>
                  <div className="space-y-2 text-[13px] text-[#486581]">
                    <div className="flex justify-between">
                      <span>Proposed subscriptions &amp; registrations</span>
                      <span className="font-bold text-[#102A43]">
                        {(
                          MONTHLY_FINANCIAL_REPORT_DEMO.totalSubscriptionsEtb +
                          MONTHLY_FINANCIAL_REPORT_DEMO.totalRegistrationsEtb
                        ).toLocaleString()}{" "}
                        ETB
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Paid out to workers</span>
                      <span className="font-bold text-[#1E7F74]">
                        {MONTHLY_FINANCIAL_REPORT_DEMO.paidOutToWorkersEtb.toLocaleString()} ETB
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Failed payouts</span>
                      <span className="font-bold text-[#D92D20]">
                        {MONTHLY_FINANCIAL_REPORT_DEMO.failedPayoutsEtb.toLocaleString()} ETB
                      </span>
                    </div>
                  </div>
                  <Button variant="outline" className="!min-h-[38px] !text-[12px]" onClick={() => setTab("financials")}>
                    Open Monthly Financial Report
                  </Button>
                </Card>
              </div>
            </div>
          )}

          {tab === "requests_reviews" && <ReviewScreen />}

          {tab === "workers" && (
            <div className="overflow-x-auto rounded-2xl border border-[#D9E2EC] bg-white shadow-xs">
              <table className="w-full min-w-[700px] border-collapse">
                <thead className="border-b border-[#D9E2EC] bg-[#F8F9FA]">
                  <tr>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Worker</th>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Area</th>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Verification</th>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Status</th>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Completed &amp; Rating</th>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {adminWorkers.map((w) => (
                    <tr key={w.id} className="hover:bg-[#F8F9FA]">
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2.5">
                          <Avatar name={w.name} size={34} />
                          <span>
                            <span className="block text-[14px] font-semibold text-[#102A43]">{w.name}</span>
                            <span className="block text-[11px] text-[#627D98]">Joined {w.joinedDate}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#486581]">{w.area}</td>
                      <td className="px-4 py-3 text-[12px] text-[#486581]">
                        {w.verified ? "Verified" : "Pending Review"} · {w.badgeLevel}
                      </td>
                      <td className="px-4 py-3"><StatusPill status={w.status} /></td>
                      <td className="px-4 py-3 text-[13px] text-[#102A43]">
                        {w.requestsHandled} completed {w.rating > 0 ? `· ${w.rating.toFixed(1)}★` : ""}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {!w.verified || w.status === "pending" ? (
                            <Button
                              variant="secondary"
                              className="!min-h-[34px] !px-3 !text-[12px]"
                              onClick={() => approveWorker(w.id)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Approve
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              className="!min-h-[34px] !px-3 !text-[12px]"
                              onClick={() => toggleWorkerStatus(w.id)}
                            >
                              <Power className="h-3.5 w-3.5" />
                              {w.status === "active" ? "Set Inactive" : "Activate"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "financials" && <FinancialReportScreen />}
        </div>
      </main>
    </div>
  );
}
