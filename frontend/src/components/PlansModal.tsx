import { Check } from "lucide-react";
import type { PlanLimits, PlanName } from "../interface/Usage";
import { formatSeconds, PLAN_LABEL } from "../interface/Usage";
import { useUsage } from "../lib/usage";
import { cn } from "../lib/utils";
import Modal from "./Modal";

interface PlansModalProps {
  /** Why it opened, e.g. the limit the person just hit. */
  reason?: string | null;
  onClose: () => void;
  onRegister: () => void;
  /** Opens the payment screen. */
  onUpgrade: () => void;
}

const ORDER: PlanName[] = ["guest", "free", "pro"];

const features = (limits: PlanLimits) => [
  `${formatSeconds(limits.dailySeconds)} of video a day`,
  `Clips up to ${formatSeconds(limits.maxClipSeconds)}`,
  `Up to ${limits.maxFactor}x smoother`,
  limits.maxActive === 1 ? "1 video at a time" : `${limits.maxActive} videos at once`,
];

/** The three plans side by side, with the one next step that makes sense for the current plan. */
const PlansModal = ({ reason, onClose, onRegister, onUpgrade }: PlansModalProps) => {
  const { usage } = useUsage();

  const current = usage?.plan ?? "guest";

  const unavailable = <p className="text-center text-xs text-ink-faint">Not available right now</p>;

  const action = (plan: PlanName) => {
    if (!usage || plan === "guest") return null;
    const button = "w-full rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-60";
    if (plan !== current && usage.plansOff.includes(plan)) return unavailable;
    if (current === "guest" && !usage.signupsOn) return unavailable;
    if (plan === "free" && current === "guest") {
      return (
        <button className={cn(button, "border border-line-strong hover:bg-panel-2")} onClick={onRegister}>
          Sign up free
        </button>
      );
    }
    if (plan !== "pro") return null;
    if (!usage.billingEnabled) {
      return current === "pro" ? null : unavailable;
    }
    return current === "guest" ? (
      <button className={cn(button, "bg-flow text-canvas hover:bg-flow-strong")} onClick={onRegister}>
        Sign up to upgrade
      </button>
    ) : (
      <button className={cn(button, "bg-flow text-canvas hover:bg-flow-strong")} onClick={onUpgrade}>
        {current === "pro" ? "Add 30 days" : "Upgrade to Pro"}
      </button>
    );
  };

  return (
    <Modal title="Plans" onClose={onClose} wide>
      <div className="space-y-4 p-5">
        <p className="text-sm text-ink-dim">
          {reason ?? "Every plan has a daily allowance of video. It frees up gradually over 24 hours."}
        </p>
        {!usage ? (
          <p className="text-sm text-ink-faint">Loading plans…</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {ORDER.map((plan) => (
              <div
                key={plan}
                className={cn(
                  "flex flex-col gap-4 rounded-lg border p-4",
                  plan === "pro" ? "border-flow" : "border-line",
                  plan === current && "bg-panel-2",
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-base font-semibold">{PLAN_LABEL[plan]}</p>
                    {plan === current && <span className="text-[11px] text-ink-faint">Current plan</span>}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-dim">
                    {plan === "pro" ? usage.proPriceLabel : plan === "free" ? "Free with an account" : "No account"}
                  </p>
                </div>
                <ul className="flex-1 space-y-2 text-sm">
                  {features(usage.plans[plan]).map((line) => (
                    <li key={line} className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-ink-faint" strokeWidth={2} aria-hidden />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                {action(plan)}
              </div>
            ))}
          </div>
        )}
        {usage?.plan === "pro" && usage.proUntil && (
          <p className="text-xs text-ink-faint">Your Pro time ends on {new Date(usage.proUntil).toLocaleDateString()}.</p>
        )}
        <p className="text-xs text-ink-faint">Pay with GCash or Maya. Pro doesn't renew by itself, so you're never charged again automatically.</p>
      </div>
    </Modal>
  );
};

export default PlansModal;
