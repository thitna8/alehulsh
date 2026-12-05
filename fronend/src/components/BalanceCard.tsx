import { Card } from "./kit";
import { SimulatedBadge } from "./StatusBadge";

interface BalanceCardProps {
  title: string;
  amountEtb: number;
  subtitle?: string;
  tone?: "navy" | "teal" | "green" | "warning" | "danger";
}

const TONE_MAP = {
  navy: "text-[#102A43] bg-[#EAF2FB]",
  teal: "text-[#1E7F74] bg-[#E6F4F1]",
  green: "text-[#1B7A52] bg-[#E7F6EE]",
  warning: "text-[#B45309] bg-[#FBF3DF]",
  danger: "text-[#B42318] bg-[#FEF3F2]",
};

export default function BalanceCard({ title, amountEtb, subtitle, tone = "navy" }: BalanceCardProps) {
  return (
    <Card className="flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-[#486581]">{title}</p>
        <SimulatedBadge label="Simulated" />
      </div>
      <p className={`inline-flex w-fit rounded-lg px-2.5 py-1 font-display text-[20px] font-bold ${TONE_MAP[tone]}`}>
        {amountEtb.toLocaleString()} ETB
      </p>
      {subtitle && <p className="text-[12px] text-[#627D98]">{subtitle}</p>}
    </Card>
  );
}
