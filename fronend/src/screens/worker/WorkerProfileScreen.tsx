import { ShieldCheck, MapPin, Award, AlertTriangle } from "lucide-react";
import { setRole, setWorkerAvailable, useAppState } from "../../lib/store";
import type { Role } from "../../types";
import AppHeader from "../../components/AppHeader";
import { Avatar, Button, Card, SectionTitle } from "../../components/kit";
import { SimulatedBadge } from "../../components/StatusBadge";

export default function WorkerProfileScreen() {
  const { workerAvailable } = useAppState();

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Worker Profile" subtitle="Verification & safety status" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <Card className="flex items-center gap-3.5">
          <Avatar name="Marta Bekele" size={52} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-display text-[16px] font-bold text-[#102A43]">Marta Bekele</p>
              <SimulatedBadge />
            </div>
            <p className="text-[13px] text-[#486581]">ID &amp; Training Verified · Bole Zone</p>
          </div>
        </Card>

        <section className="space-y-2.5">
          <SectionTitle kicker="Credentials" title="Verification Badges" />
          <Card className="space-y-2.5">
            <div className="flex items-center gap-2.5 text-[13px] text-[#102A43]">
              <ShieldCheck className="h-4 w-4 text-[#1E7F74]" /> National ID &amp; Background Checked
            </div>
            <div className="flex items-center gap-2.5 text-[13px] text-[#102A43]">
              <Award className="h-4 w-4 text-[#239B68]" /> Trauma-Informed De-escalation Training
            </div>
            <div className="flex items-center gap-2.5 text-[13px] text-[#102A43]">
              <MapPin className="h-4 w-4 text-[#102A43]" /> Primary Dispatch Area: Bole, Addis Ababa
            </div>
          </Card>
        </section>

        <Card className="space-y-2.5 border-[#F0D9A8] bg-[#FBF3DF]/60">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#B45309]">
            <AlertTriangle className="h-4 w-4" /> Safety &amp; Privacy Duty
          </p>
          <p className="text-[12px] leading-relaxed text-[#486581]">
            Exact requester coordinates are never logged permanently on your device. Never share survivor details outside verified referral channels.
          </p>
        </Card>

        <Button
          variant={workerAvailable ? "outline" : "secondary"}
          full
          onClick={() => setWorkerAvailable(!workerAvailable)}
        >
          {workerAvailable ? "Go Offline" : "Go On Call"}
        </Button>

        <Card className="space-y-2">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#627D98]">Switch Demo Role</p>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: "user", label: "Woman" },
              { id: "worker", label: "Worker" },
              { id: "admin", label: "Admin" },
            ] as { id: Role; label: string }[]).map((r) => (
              <Button
                key={r.id}
                variant={r.id === "worker" ? "primary" : "outline"}
                onClick={() => setRole(r.id)}
                className="!min-h-[38px] !px-2 !text-[12px]"
              >
                {r.label}
              </Button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
