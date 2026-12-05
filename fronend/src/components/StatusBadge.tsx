import { StatusPill } from "./kit";

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <StatusPill status={status} label={label} />;
}

/**
 * Rule #9: Binary payment reservation badge only — zero exposure of whether
 * the woman holds a waiver, subscription tier, or financial-support eligibility.
 */
export function ReservationBadge({
  paymentStatus,
  amount = 100,
  compact = false,
}: {
  paymentStatus: "Reserved" | "Not Reserved";
  amount?: number;
  compact?: boolean;
}) {
  const reserved = paymentStatus === "Reserved";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold ${
        reserved ? "bg-[#E6F4F1] text-[#1E7F74]" : "bg-[#EEF1F5] text-[#486581]"
      }`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${reserved ? "bg-[#1E7F74]" : "bg-[#627D98]"}`} />
      {compact
        ? reserved
          ? `Payment reserved (${amount} ETB)`
          : "Payment not reserved"
        : reserved
        ? `Payment reserved: ${amount} ETB secured for this request`
        : "Payment not reserved: No worker payment promised"}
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
