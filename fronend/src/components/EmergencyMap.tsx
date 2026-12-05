import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Lock, MapPin } from "lucide-react";

interface EmergencyMapProps {
  /** Precise pin + address only render when a helper has accepted. */
  precise: boolean;
  area: string;
  address?: string;
  lat?: number;
  lng?: number;
  helperName?: string;
}

const BLOCKS: Array<[number, number, number, number]> = [
  [18, 22, 62, 44],
  [96, 18, 74, 32],
  [186, 22, 58, 40],
  [258, 18, 68, 34],
  [336, 24, 48, 40],
  [22, 120, 70, 46],
  [104, 116, 52, 52],
  [172, 124, 66, 36],
  [250, 118, 54, 48],
  [320, 122, 64, 40],
  [40, 214, 78, 34],
  [132, 210, 62, 38],
  [212, 214, 74, 34],
  [300, 208, 80, 38],
];

export default function EmergencyMap({
  precise,
  area,
  address,
  lat,
  lng,
  helperName,
}: EmergencyMapProps) {
  const reduce = useReducedMotion();
  const latValue = (lat ?? 8.9958).toFixed(4);
  const lngValue = (lng ?? 38.7878).toFixed(4);
  const mapsHref = `https://www.openstreetmap.org/?mlat=${latValue}&mlon=${lngValue}#map=17/${latValue}/${lngValue}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#D9E2EC] bg-white shadow-[0_1px_2px_rgba(16,42,67,0.06)]">
      <svg
        viewBox="0 0 400 220"
        className="block h-auto w-full"
        role="img"
        aria-label={
          precise
            ? `Street plan of ${area} showing the exact request pin`
            : `Street plan of ${area} showing an approximate search area`
        }
      >
        <rect width="400" height="220" fill="#EEF2F6" />

        {BLOCKS.map(([x, y, w, h], index) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={w}
            height={h}
            rx={4}
            fill={index % 3 === 0 ? "#E2E8F0" : "#E7EDF3"}
          />
        ))}

        <path
          d="M-12 170 C 68 145, 118 188, 190 164 S 332 132, 412 155"
          fill="none"
          stroke="#C7DEEB"
          strokeWidth="10"
          strokeLinecap="round"
        />

        <g stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round">
          <path d="M0 84 H400" />
          <path d="M0 160 H400" />
          <path d="M90 0 V220" />
          <path d="M232 0 V220" />
          <path d="M330 0 V220" />
        </g>
        <g stroke="#C9D4E0" strokeWidth="1.4" strokeDasharray="7 9">
          <path d="M0 84 H400" />
          <path d="M0 160 H400" />
          <path d="M232 0 V220" />
        </g>

        <g
          fill="#627D98"
          fontSize="9"
          fontWeight="600"
          letterSpacing="1.1"
          fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
        >
          <text x="14" y="78">BOLE ROAD</text>
          <text x="240" y="154">CAMEROON ST</text>
          <text x="96" y="210">WOLLO SEFER</text>
        </g>

        {precise ? (
          <g transform="translate(232 112)">
            <circle r="28" fill="#1E7F74" opacity="0.1" />
            <circle r="17" fill="#1E7F74" opacity="0.18" />
            {!reduce && (
              <motion.g
                animate={{ scale: [1, 2.0], opacity: [0.55, 0] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
                style={{ originX: "0px", originY: "0px" }}
              >
                <circle r="14" fill="none" stroke="#1E7F74" strokeWidth="2" />
              </motion.g>
            )}
            <path
              d="M0 -16 C 7 -16, 12 -10.5, 12 -4 C 12 3, 0 14, 0 14 C 0 14, -12 3, -12 -4 C -12 -10.5, -7 -16, 0 -16 Z"
              fill="#D92D20"
              stroke="#FFFFFF"
              strokeWidth="2.4"
            />
            <circle cy="-4" r="3.4" fill="#FFFFFF" />
          </g>
        ) : (
          <g transform="translate(232 112)">
            <circle r="48" fill="#17365D" opacity="0.06" />
            <circle r="48" fill="none" stroke="#17365D" strokeWidth="1.6" strokeDasharray="5 6" opacity="0.45" />
            <circle r="30" fill="none" stroke="#1E7F74" strokeWidth="1.6" strokeDasharray="4 5" opacity="0.6" />
            <circle r="6" fill="#102A43" opacity="0.85" />
            {!reduce && (
              <motion.g
                animate={{ scale: [1, 1.7], opacity: [0.45, 0] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
                style={{ originX: "0px", originY: "0px" }}
              >
                <circle r="12" fill="none" stroke="#1E7F74" strokeWidth="2" />
              </motion.g>
            )}
          </g>
        )}
      </svg>

      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-[#E4E7EC] px-4 py-3.5">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
              precise ? "bg-[#E6F4F1] text-[#1E7F74]" : "bg-[#F8F9FA] text-[#486581]"
            }`}
          >
            {precise ? <MapPin className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-[#627D98] uppercase">
              {precise ? "Exact location unlocked" : "Coarse area only (~1 km)"}
            </p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#102A43]">
              {precise ? (address ?? area) : area}
            </p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[#486581]">
              {precise
                ? `${latValue}, ${lngValue}${helperName ? ` · shared with ${helperName}` : ""}`
                : "Exact street & pin stay hidden until an Assistance Worker accepts."}
            </p>
          </div>
        </div>

        {precise && (
          <a
            href={mapsHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-[#D9E2EC] bg-white px-3 py-2 text-[13px] font-semibold text-[#102A43] transition-colors hover:border-[#1E7F74] hover:bg-[#F8F9FA]"
          >
            Open Map
            <ArrowUpRight className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}
