import { useState } from "react";
import { MONTHLY_FINANCIAL_REPORT_DEMO } from "../../data/mockData";
import { allocateFund, approvePayment, rejectPayment, useAppState } from "../../lib/store";
import BalanceCard from "../../components/BalanceCard";
import { Button, Card, Input, SectionTitle, StatusPill } from "../../components/kit";
import { SimulatedBadge } from "../../components/StatusBadge";

export default function FinancialReportScreen() {
  const { adminPayments, fundAllocations } = useAppState();
  const [allocAmount, setAllocAmount] = useState("");
  const [allocCause, setAllocCause] = useState("");

  const report = MONTHLY_FINANCIAL_REPORT_DEMO;
  const allocatedTotal = fundAllocations.reduce((acc, f) => acc + f.amount, 0);

  return (
    <div className="space-y-6">
      {/* Monthly Financial Report Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <SectionTitle kicker={report.month} title="Monthly Financial Report" />
          <SimulatedBadge label="Simulated Ledger" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <BalanceCard title="Subscriptions" amountEtb={report.totalSubscriptionsEtb} tone="navy" subtitle="10 & 30 ETB plans" />
          <BalanceCard title="Registrations" amountEtb={report.totalRegistrationsEtb} tone="teal" subtitle="20 ETB one-time" />
          <BalanceCard title="100 ETB Reserves" amountEtb={report.reservedForAssistanceEtb} tone="green" subtitle="Worker dispatch reserve" />
          <BalanceCard title="Support Fund Pool" amountEtb={report.supportFundBalanceEtb} tone="warning" subtitle={`${report.freeSosRequestsCount} free SOS requests`} />
        </div>
      </section>

      {/* Worker Payment Reservations & Approvals */}
      <section className="space-y-3">
        <SectionTitle kicker="100 ETB Reservation Rule" title="Worker Payout Approvals" />
        <div className="overflow-x-auto rounded-2xl border border-[#D9E2EC] bg-white shadow-xs">
          <table className="w-full min-w-[600px] border-collapse">
            <thead className="border-b border-[#D9E2EC] bg-[#F8F9FA]">
              <tr>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Worker</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Request</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Rule</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Amount</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Status</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {adminPayments.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8F9FA]">
                  <td className="px-4 py-3 text-[14px] font-semibold text-[#102A43]">{p.workerName}</td>
                  <td className="px-4 py-3 text-[13px] text-[#486581]">{p.requestId} · {p.date}</td>
                  <td className="px-4 py-3 text-[13px] text-[#486581]">{p.reservationRule}</td>
                  <td className="px-4 py-3 text-[14px] font-bold text-[#102A43]">{p.amount} ETB</td>
                  <td className="px-4 py-3"><StatusPill status={p.status} /></td>
                  <td className="px-4 py-3">
                    {p.status === "pending" ? (
                      <span className="flex gap-2">
                        <Button variant="secondary" className="!min-h-[34px] !px-3 !text-[12px]" onClick={() => approvePayment(p.id)}>
                          Approve
                        </Button>
                        <Button variant="outline" className="!min-h-[34px] !px-3 !text-[12px]" onClick={() => rejectPayment(p.id)}>
                          Reject
                        </Button>
                      </span>
                    ) : (
                      <span className="text-[12px] text-[#829AB1]">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Support Fund Allocations */}
      <section className="space-y-3">
        <SectionTitle kicker={`Total Allocated: ${allocatedTotal.toLocaleString()} ETB`} title="Support Fund Allocations" />
        <Card className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[160px_1fr_auto]">
            <Input
              label="Amount (ETB)"
              type="number"
              value={allocAmount}
              onChange={(e) => setAllocAmount(e.target.value)}
              placeholder="e.g. 500"
            />
            <Input
              label="Purpose"
              value={allocCause}
              onChange={(e) => setAllocCause(e.target.value)}
              placeholder="e.g. Worker training stipend"
            />
            <div className="flex items-end">
              <Button
                disabled={!allocAmount || !allocCause.trim()}
                onClick={() => {
                  allocateFund(Number(allocAmount), allocCause.trim());
                  setAllocAmount("");
                  setAllocCause("");
                }}
              >
                Allocate
              </Button>
            </div>
          </div>
        </Card>

        <div className="overflow-x-auto rounded-2xl border border-[#D9E2EC] bg-white shadow-xs">
          <table className="w-full min-w-[480px] border-collapse">
            <thead className="border-b border-[#D9E2EC] bg-[#F8F9FA]">
              <tr>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Purpose</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Amount</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {fundAllocations.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 text-[14px] font-semibold text-[#102A43]">{f.purpose}</td>
                  <td className="px-4 py-3 text-[14px] text-[#102A43]">{f.amount.toLocaleString()} ETB</td>
                  <td className="px-4 py-3 text-[13px] text-[#486581]">{f.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
