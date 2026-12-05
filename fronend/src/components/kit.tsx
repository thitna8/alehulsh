import { forwardRef, useEffect, useRef, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { AlertCircle } from "lucide-react";

/* ----------------------------- Button ----------------------------- */
type Variant = "primary" | "secondary" | "emergency" | "outline" | "ghost" | "success";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-[#102A43] text-white hover:bg-[#17365D] active:bg-[#0B1F33]",
  secondary: "bg-[#1E7F74] text-white hover:bg-[#17665D] active:bg-[#13534B]",
  emergency: "bg-[#D92D20] text-white hover:bg-[#B42318] active:bg-[#912018]",
  outline: "bg-white text-[#102A43] border border-[#D9E2EC] hover:border-[#1E7F74] hover:bg-[#F8F9FA]",
  ghost: "bg-transparent text-[#102A43] hover:bg-[#EAF2FB]",
  success: "bg-[#239B68] text-white hover:bg-[#1B7A52] active:bg-[#156242]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; full?: boolean }>(
  function Button({ variant = "primary", full, className = "", children, ...rest }, ref) {
    return (
      <button
        ref={ref}
        className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7F74] disabled:opacity-50 disabled:pointer-events-none ${VARIANTS[variant]} ${full ? "w-full" : ""} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  }
);

/* ----------------------------- Card ----------------------------- */
export function Card({ children, className = "", onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={`w-full rounded-xl border border-[#D9E2EC] bg-white p-4 text-left shadow-[0_1px_2px_rgba(16,42,67,0.05)] ${onClick ? "transition-all hover:border-[#1E7F74]/50 hover:shadow-sm active:scale-[0.99]" : ""} ${className}`}
    >
      {children}
    </Comp>
  );
}

/* ----------------------------- Input ----------------------------- */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }>(
  function Input({ label, error, className = "", id, ...rest }, ref) {
    const fieldId = id || rest.name;
    return (
      <label className="block" htmlFor={fieldId}>
        {label && <span className="mb-1.5 block text-[14px] font-semibold text-[#102A43]">{label}</span>}
        <input
          ref={ref}
          id={fieldId}
          className={`min-h-[48px] w-full rounded-xl border bg-white px-4 text-[16px] text-[#102A43] placeholder:text-[#829AB1] focus:border-[#1E7F74] focus:outline-2 focus:outline-offset-0 focus:outline-[#1E7F74]/30 ${error ? "border-[#D92D20]" : "border-[#D9E2EC]"} ${className}`}
          {...rest}
        />
        {error && (
          <span className="mt-1 flex items-center gap-1 text-[13px] font-medium text-[#D92D20]">
            <AlertCircle className="h-3.5 w-3.5" /> {error}
          </span>
        )}
      </label>
    );
  }
);

/* --------------------------- StatusPill --------------------------- */
const STATUS_COLOR: Record<string, string> = {
  submitted: "bg-[#EAF2FB] text-[#17365D]",
  searching: "bg-[#EAF2FB] text-[#17365D]",
  accepted: "bg-[#E7F6EE] text-[#1B7A52]",
  completed: "bg-[#E7F6EE] text-[#1B7A52]",
  active: "bg-[#E7F6EE] text-[#1B7A52]",
  approved: "bg-[#E7F6EE] text-[#1B7A52]",
  Approved: "bg-[#E7F6EE] text-[#1B7A52]",
  Paid: "bg-[#E6F4F1] text-[#1E7F74]",
  verified: "bg-[#E6F4F1] text-[#1E7F74]",
  resolved: "bg-[#E7F6EE] text-[#1B7A52]",
  Reserved: "bg-[#E6F4F1] text-[#1E7F74]",
  pending: "bg-[#FBF3DF] text-[#B45309]",
  queued_offline: "bg-[#FBF3DF] text-[#B45309]",
  second_review: "bg-[#FBF3DF] text-[#B45309]",
  warning: "bg-[#FBF3DF] text-[#B45309]",
  flagged: "bg-[#FDECEC] text-[#B42318]",
  none_available: "bg-[#FEF3F2] text-[#B42318]",
  cancelled: "bg-[#EEF1F5] text-[#486581]",
  safety_cancelled: "bg-[#FBF3DF] text-[#B45309]",
  declined: "bg-[#FEF3F2] text-[#B42318]",
  rejected: "bg-[#FEF3F2] text-[#B42318]",
  failed: "bg-[#FEF3F2] text-[#B42318]",
  Failed: "bg-[#FEF3F2] text-[#B42318]",
  inactive: "bg-[#EEF1F5] text-[#486581]",
  "Not Reserved": "bg-[#EEF1F5] text-[#486581]",
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${STATUS_COLOR[status] || "bg-[#EEF1F5] text-[#486581]"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {label || status.replace(/_/g, " ")}
    </span>
  );
}

/* -------------------------- ConfirmDialog ------------------------- */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      className="m-auto rounded-2xl border border-[#D9E2EC] bg-white p-0 shadow-xl backdrop:bg-[#102A43]/40"
    >
      <div className="max-w-sm p-5">
        <h3 className="font-display text-[18px] font-bold text-[#102A43]">{title}</h3>
        <div className="mt-2 text-[14px] leading-relaxed text-[#486581]">{body}</div>
        <div className="mt-5 flex gap-2">
          <Button variant="outline" full onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={danger ? "emergency" : "primary"} full onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );
}

/* --------------------------- ProgressRing ------------------------- */
export function ProgressRing({
  value,
  size = 120,
  stroke = 8,
  color = "#1E7F74",
  track = "#EAF2FB",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ----------------------------- Avatar ----------------------------- */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full bg-[#EAF2FB] font-display font-bold text-[#102A43]"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {initials || "A"}
    </span>
  );
}

/* --------------------------- EmptyState --------------------------- */
export function EmptyState({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#D9E2EC] bg-[#F8F9FA] px-5 py-8 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-[#E6F4F1] text-[#1E7F74]">{icon}</span>
      <h3 className="mt-4 font-display text-[17px] font-bold text-[#102A43]">{title}</h3>
      <p className="mt-1 max-w-xs text-[14px] leading-relaxed text-[#486581]">{body}</p>
    </div>
  );
}

/* -------------------------- OfflineBanner ------------------------- */
export function OfflineBanner() {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] px-4 py-2.5 text-[13px] font-medium text-[#B45309]">
      <AlertCircle className="h-4 w-4 shrink-0" />
      You are offline. Lessons, support directory, and private notes still work — SOS queues locally.
    </div>
  );
}

/* ----------------------------- Section ---------------------------- */
export function SectionTitle({ kicker, title }: { kicker?: string; title: string }) {
  return (
    <div className="mb-2">
      {kicker && <p className="mb-0.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#1E7F74]">{kicker}</p>}
      <h2 className="font-display text-[18px] font-bold text-[#102A43]">{title}</h2>
    </div>
  );
}

/* ----------------------------- Brand Mark ------------------------- */
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 3 6 10v12c0 11 7.5 18.5 18 23 10.5-4.5 18-12 18-23V10L24 3Z" fill="#102A43" />
      <path d="M24 3 6 10v12c0 11 7.5 18.5 18 23 10.5-4.5 18-12 18-23V10L24 3Z" stroke="#1E7F74" strokeWidth="1.5" />
      <circle cx="24" cy="22" r="7.5" fill="#E6F4F1" />
      <circle cx="24" cy="22" r="3" fill="#1E7F74" />
    </svg>
  );
}
