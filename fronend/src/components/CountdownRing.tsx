interface CountdownRingProps {
  /** Remaining milliseconds. */
  remaining: number;
  /** Total window in milliseconds. */
  total: number;
  tone?: string;
  size?: number;
  label?: string;
  caption?: string;
}

/**
 * SVG countdown ring driven by strokeDashoffset.
 */
export default function CountdownRing({
  remaining,
  total,
  tone = "#D92D20",
  size = 196,
  label,
  caption,
}: CountdownRingProps) {
  const clamped = Math.max(0, Math.min(total, remaining));
  const fraction = total > 0 ? clamped / total : 0;
  const circumference = 2 * Math.PI * 46;
  const seconds = Math.ceil(clamped / 1000);

  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`${seconds} ${label ?? "seconds remaining"}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="none" stroke="#E4E7EC" strokeWidth="5.5" />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke={tone}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          style={{
            transition: "stroke-dashoffset 0.15s linear, stroke 240ms ease",
          }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center px-3">
        <div>
          <p className="font-display text-[2.4rem] leading-none font-bold tabular-nums text-[#102A43]">
            {seconds}
          </p>
          <p className="mt-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#486581] uppercase">
            {label ?? "seconds left"}
          </p>
          {caption ? (
            <p className="mt-1 text-[12px] text-[#627D98]">{caption}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
