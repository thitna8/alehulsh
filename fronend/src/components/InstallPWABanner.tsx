import { useState } from "react";
import { Download, Share, PlusSquare, X, Smartphone, ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { Button, Card } from "./kit";

interface InstallPWABannerProps {
  variant?: "banner" | "account";
}

export default function InstallPWABanner({ variant = "banner" }: InstallPWABannerProps) {
  const {
    canInstall,
    canInstallRaw,
    canShowIOSGuide,
    canShowIOSGuideRaw,
    isStandalone,
    promptInstall,
    dismissInstallBanner,
  } = usePWAInstall();

  const [iosExpanded, setIosExpanded] = useState(false);

  if (isStandalone) {
    if (variant === "account") {
      return (
        <Card className="border-[#1E7F74]/30 bg-[#E6F4F1] !py-3">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-[#102A43]">
            <Smartphone className="h-4 w-4 text-[#1E7F74]" /> Installed App Mode Active
          </p>
          <p className="mt-1 text-[12px] text-[#486581]">
            You are running Alehulish as an installed app with offline shell and quick shortcuts.
          </p>
        </Card>
      );
    }
    return null;
  }

  // Account variant: always-accessible Install App row + privacy reminder
  if (variant === "account") {
    return (
      <Card className="space-y-3 border-[#D9E2EC]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#EAF2FB] text-[#17365D]">
              <Download className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-[#102A43]">Install App</p>
              <p className="text-[12px] text-[#486581]">
                1-tap home screen access &amp; offline Support Hub
              </p>
            </div>
          </div>

          {canInstallRaw ? (
            <Button
              variant="primary"
              className="!min-h-[38px] shrink-0 !px-3.5 !text-[12px]"
              onClick={() => void promptInstall()}
            >
              Install
            </Button>
          ) : canShowIOSGuideRaw ? (
            <Button
              variant="outline"
              className="!min-h-[38px] shrink-0 !px-3 !text-[12px]"
              onClick={() => setIosExpanded(!iosExpanded)}
            >
              iOS Steps {iosExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          ) : (
            <span className="rounded-lg bg-[#F8F9FA] px-2.5 py-1 text-[11px] font-semibold text-[#486581]">
              Browser Menu
            </span>
          )}
        </div>

        {(iosExpanded || (!canInstallRaw && !canShowIOSGuideRaw)) && (
          <div className="rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-[12px] leading-relaxed text-[#486581]">
            {canShowIOSGuideRaw ? (
              <p className="flex flex-wrap items-center gap-1">
                In Safari, tap <Share className="inline h-3.5 w-3.5 text-[#17365D]" /> <strong>Share</strong>, then choose{" "}
                <PlusSquare className="inline h-3.5 w-3.5 text-[#1E7F74]" /> <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p>
                Open your browser menu (⋮) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </p>
            )}
          </div>
        )}

        <p className="flex items-start gap-2 rounded-xl bg-[#FBF3DF]/70 px-3 py-2 text-[11px] leading-relaxed text-[#486581]">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
          <span>
            Privacy reminder: If someone else physically checks your phone&apos;s home screen, consider enabling{" "}
            <strong>Discreet mode</strong> above and reviewing your app shortcuts.
          </span>
        </p>
      </Card>
    );
  }

  // HomeScreen compact banner variant
  if (canInstall) {
    return (
      <Card className="flex items-center justify-between gap-3 border-[#17365D]/20 bg-[#EAF2FB]/70">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#17365D] text-white">
            <Download className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#102A43]">
              Install Alehulish for 1-tap daily access
            </p>
            <p className="text-[11px] text-[#486581]">Works offline · Adds SOS &amp; Voice shortcuts</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="primary"
            className="!min-h-[36px] !px-3 !text-[12px]"
            onClick={() => void promptInstall()}
          >
            Install
          </Button>
          <button
            type="button"
            onClick={dismissInstallBanner}
            className="rounded-lg px-2 py-1.5 text-[12px] font-medium text-[#486581] hover:bg-white"
          >
            Not now
          </button>
        </div>
      </Card>
    );
  }

  if (canShowIOSGuide) {
    return (
      <Card className="space-y-2 border-[#1E7F74]/25 bg-[#E6F4F1]/60">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => setIosExpanded(!iosExpanded)}
            className="flex flex-1 items-center gap-2 text-left"
            aria-expanded={iosExpanded}
          >
            <Smartphone className="h-4 w-4 shrink-0 text-[#1E7F74]" />
            <span className="text-[13px] font-bold text-[#102A43]">
              Add to iPhone Home Screen
            </span>
            {iosExpanded ? (
              <ChevronUp className="h-4 w-4 text-[#486581]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#486581]" />
            )}
          </button>
          <button
            type="button"
            onClick={dismissInstallBanner}
            aria-label="Dismiss iOS install guide"
            className="rounded-lg p-1 text-[#627D98] hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {iosExpanded && (
          <p className="text-[12px] leading-relaxed text-[#486581]">
            Tap the Safari <Share className="inline h-3.5 w-3.5 text-[#17365D]" /> <strong>Share</strong> button, then tap{" "}
            <PlusSquare className="inline h-3.5 w-3.5 text-[#1E7F74]" /> <strong>Add to Home Screen</strong> to enable offline access and Home Screen shortcuts.
          </p>
        )}
      </Card>
    );
  }

  return null;
}
