import { useState } from "react";
import type { FormEvent } from "react";
import type { PlanLimits, PlanName } from "../../interface/Usage";
import { formatSeconds, PLAN_LABEL } from "../../interface/Usage";
import { adminApi } from "../adminApi";
import { ErrorNote, field, PageHeader, Panel, primary, secondary, Switch } from "../components/ui";
import type { Controls as ControlsData, PlanRule, Switches } from "../types";
import { useAdminAction } from "../useAdminAction";
import { useAdminData } from "../useAdminData";

const PLANS: PlanName[] = ["guest", "free", "pro"];
const WHO: Record<PlanName, string> = { guest: "People without an account", free: "Accounts that didn't pay", pro: "Accounts that paid" };
/** The same limits as the server. */
const FIELDS: { key: keyof PlanLimits; label: string; min: number; max: number; seconds?: boolean }[] = [
  { key: "dailySeconds", label: "Seconds of video a day", min: 0, max: 86_400, seconds: true },
  { key: "maxClipSeconds", label: "Longest video, in seconds", min: 1, max: 3_600, seconds: true },
  { key: "maxFactor", label: "Highest factor (2 to 8)", min: 2, max: 8 },
  { key: "maxActive", label: "Videos at once (1 to 20)", min: 1, max: 20 },
];

interface PlanCardProps {
  plan: PlanName;
  rule: PlanRule;
  busy: boolean;
  onSave: (rule: PlanRule) => void;
}

const PlanCard = ({ plan, rule, busy, onSave }: PlanCardProps) => {
  const [draft, setDraft] = useState(() => Object.fromEntries(FIELDS.map(({ key }) => [key, String(rule.limits[key])])) as Record<keyof PlanLimits, string>);
  const limits = Object.fromEntries(FIELDS.map(({ key }) => [key, Number(draft[key])])) as unknown as PlanLimits;
  const changed = FIELDS.some(({ key }) => draft[key] !== String(rule.limits[key]));

  const toggle = (enabled: boolean) => {
    if (plan === "pro" && !enabled && !window.confirm("Turn off Pro? People who already paid can't make new videos, and nobody can buy Pro until you turn it on again.")) return;
    onSave({ enabled, limits: rule.limits });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const lower = FIELDS.some(({ key }) => limits[key] < rule.limits[key]);
    if (plan === "pro" && lower && !window.confirm("Lower the Pro limits? People already paid for the current ones.")) return;
    onSave({ enabled: rule.enabled, limits });
  };

  return (
    <Panel title={PLAN_LABEL[plan]} note={WHO[plan]}>
      <form onSubmit={submit} className="space-y-4">
        <Switch label="Can make new videos" on={rule.enabled} disabled={busy} onChange={toggle} />
        {FIELDS.map(({ key, label, min, max, seconds }) => (
          <label key={key} className="block text-sm">
            <span className="mb-1.5 flex justify-between gap-3 text-ink-dim">
              {label}
              {seconds && limits[key] >= 60 && <span className="tabular-nums">{formatSeconds(limits[key])}</span>}
            </span>
            <input
              className={field}
              type="number"
              required
              min={min}
              max={max}
              step={1}
              value={draft[key]}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
            />
          </label>
        ))}
        <button type="submit" className={`${primary} w-full`} disabled={busy || !changed}>
          Save {PLAN_LABEL[plan]} limits
        </button>
      </form>
    </Panel>
  );
};

/** The message box keeps what is typed until it is saved. */
const MessageForm = ({ message, busy, onSave }: { message: string | null; busy: boolean; onSave: (message: string | null) => void }) => {
  const [text, setText] = useState(message ?? "");
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(text.trim() || null);
      }}
    >
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Message people see when something is off</span>
        <textarea className={field} rows={2} maxLength={300} placeholder="Empty: a standard message" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <button type="submit" className={secondary} disabled={busy || text.trim() === (message ?? "")}>
        Save message
      </button>
    </form>
  );
};

/** Turn things on and off and change the limits. Everything works for the next video, without a restart. */
const Controls = () => {
  const { data, error, loading, reload } = useAdminData<ControlsData>("/controls");
  const { busy, failed, run } = useAdminAction(reload);
  const problem = failed ?? error;

  const saveSwitches = (change: Partial<Switches>) => {
    if (!data) return;
    const { videosOn, signupsOn, paymentsOn, message } = data;
    void run(() => adminApi.put("/controls", { videosOn, signupsOn, paymentsOn, message, ...change }));
  };
  const toggleVideos = (videosOn: boolean) => {
    if (!videosOn && !window.confirm("Turn off new videos for everyone, also people who paid for Pro? Videos already running continue.")) return;
    saveSwitches({ videosOn });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Controls" loading={loading} onReload={() => void reload()} />
      {problem && <ErrorNote>{problem}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data && (
        <>
          <Panel title="Services" note="Changes work right away. The site stays open, and running videos continue.">
            <div className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
              <div className="space-y-5">
                <Switch label="New videos" note="For everyone, on every plan" on={data.videosOn} disabled={busy} onChange={toggleVideos} />
                <Switch label="Sign-ups" note="New accounts. Logging in always works" on={data.signupsOn} disabled={busy} onChange={(signupsOn) => saveSwitches({ signupsOn })} />
                <Switch label="Pro payments" note="When off, the QR code is hidden. You can still approve payments already sent" on={data.paymentsOn} disabled={busy} onChange={(paymentsOn) => saveSwitches({ paymentsOn })} />
              </div>
              <MessageForm key={data.message ?? ""} message={data.message} busy={busy} onSave={(message) => saveSwitches({ message })} />
            </div>
          </Panel>
          <div className="grid gap-6 xl:grid-cols-3">
            {PLANS.map((plan) => (
              <PlanCard
                key={`${plan} ${JSON.stringify(data.plans[plan].limits)}`}
                plan={plan}
                rule={data.plans[plan]}
                busy={busy}
                onSave={({ enabled, limits }) => void run(() => adminApi.put(`/controls/plans/${plan}`, { enabled, ...limits }))}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default Controls;
