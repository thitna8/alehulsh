import { StatusPill } from "./kit";

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <StatusPill status={status} label={label} />;
}

export function ReservationBadge({ paymentStatus, amount = 100 }: { paymentStatus: "Reserved" | "Not Reserved"; amount?: number }) {
  const reserved = paymentStatus === "Reserved";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
        reserved ? "bg-[#E6F4F1] text-[#1E7F74]" : "bg-[#EEF1F5] text-[#486581]"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${reserved ? "bg-[#1E7F74]" : "bg-[#627D98]"}`} />
      {reserved ? `Reserved (${amount} ETB)` : "Not Reserved"}
    </span>
  );
}

export function SimulatedBadge({ label = "Simulated Demo" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-[#D9E2EC] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-semibold text-[#486581]">
      {label}
    </span>
  );
}
