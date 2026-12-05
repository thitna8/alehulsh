import { useAppState } from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import BalanceCard from "../../components/BalanceCard";
import { Card, SectionTitle } from "../../components/kit";
import { SimulatedBadge, StatusBadge } from "../../components/StatusBadge";

export default function EarningsScreen() {
  const { workerPayouts } = useAppState();

  const sumByStatus = (status: string) =>
    workerPayouts.filter((p) => p.status === status).reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Worker Earnings" subtitle="100 ETB reserve per eligible SOS" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <Card className="border-[#1E7F74]/30 bg-[#E6F4F1]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-[#102A43]">100 ETB Assistance Reserve Rule</p>
            <SimulatedBadge label="All Simulated" />
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-[#486581]">
            Subscribed requests reserve 100 ETB for verified assistance completion. Free-tier SOS requests are supported via community &amp; admin funds. All figures below are local simulation data.
          </p>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <BalanceCard title="Reserved" amountEtb={sumByStatus("Reserved")} tone="teal" subtitle="Pending completion" />
          <BalanceCard title="Approved" amountEtb={sumByStatus("Approved")} tone="green" subtitle="Ready for payout" />
          <BalanceCard title="Paid" amountEtb={sumByStatus("Paid")} tone="navy" subtitle="Settled (demo)" />
          <BalanceCard title="Failed" amountEtb={sumByStatus("Failed")} tone="danger" subtitle="Retry needed" />
        </div>

        <section className="space-y-2.5">
          <SectionTitle kicker="Weekly Ledger (Simulated)" title="Payout History" />
          <Card className="overflow-hidden !p-0">
            <ul className="divide-y divide-[#E4E7EC]">
              {workerPayouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#102A43]">
                      {p.requestId} · {p.area}
                    </p>
                    <p className="text-[12px] text-[#627D98]">{p.date} · {p.id}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-bold text-[#102A43]">{p.amount} ETB</p>
                    <StatusBadge status={p.status} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}
