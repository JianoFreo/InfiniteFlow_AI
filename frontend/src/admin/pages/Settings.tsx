import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { METHOD_LABEL } from "../../interface/ProRequest";
import type { ProRequest } from "../../interface/ProRequest";
import { adminApi, setAdminToken } from "../adminApi";
import { danger, ErrorNote, field, PageHeader, Panel, primary, secondary } from "../components/ui";
import type { AdminSettings } from "../types";
import { useAdminAction } from "../useAdminAction";
import { useAdminData } from "../useAdminData";

interface FormProps {
  settings: AdminSettings;
  reload: () => Promise<unknown>;
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block text-sm">
    <span className="mb-1.5 block text-ink-dim">{label}</span>
    {children}
  </label>
);

const Result = ({ failed, done }: { failed: string | null; done: string | null }) => {
  if (failed) return <ErrorNote>{failed}</ErrorNote>;
  return done ? (
    <p role="status" className="text-sm text-ok">
      {done}
    </p>
  ) : null;
};

const LoginForm = ({ settings, reload }: FormProps) => {
  const { busy, failed, run } = useAdminAction(reload);
  const [email, setEmail] = useState(settings.email);
  const [newPassword, setNewPassword] = useState("");
  const [again, setAgain] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const different = newPassword !== again;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (different) return;
    setDone(null);
    const saved = await run(async () => {
      const { data } = await adminApi.put<{ token: string }>("/settings/login", { currentPassword, email, newPassword });
      setAdminToken(data.token); // the old one stopped working
    });
    if (!saved) return;
    setNewPassword("");
    setAgain("");
    setCurrentPassword("");
    setDone("Saved. Use this login from now on. Other devices are logged out.");
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Field label="Email (alerts go here too)">
        <input className={field} type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
      </Field>
      <Field label="New password (empty: keep the current one)">
        <input className={field} type="password" minLength={12} maxLength={200} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
      </Field>
      {newPassword && (
        <Field label="New password again">
          <input className={field} type="password" required autoComplete="new-password" value={again} onChange={(event) => setAgain(event.target.value)} />
        </Field>
      )}
      {newPassword && again && different && <p className="text-sm text-warn">The new passwords are not the same.</p>}
      <Field label="Current password">
        <input className={field} type="password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      </Field>
      <Result failed={failed} done={done} />
      <button type="submit" className={primary} disabled={busy || different || (!newPassword && email === settings.email)}>
        Save login
      </button>
    </form>
  );
};

const PriceForm = ({ settings, reload }: FormProps) => {
  const { busy, failed, run } = useAdminAction(reload);
  const [price, setPrice] = useState(String(settings.proPrice));
  const [done, setDone] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setDone(null);
    if (await run(() => adminApi.put("/settings/price", { price: Number(price) }))) setDone("Saved. New payments use this price.");
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Field label="Pesos for 30 days of Pro">
        <input className={field} type="number" required min={1} max={100_000} step={1} value={price} onChange={(event) => setPrice(event.target.value)} />
      </Field>
      <Result failed={failed} done={done} />
      <button type="submit" className={primary} disabled={busy || price === String(settings.proPrice)}>
        Save price
      </button>
    </form>
  );
};

/** A key is never shown again: only whether there is one, with a box to replace it. */
const KeyField = ({ label, isSet, value, onChange, busy, onRemove }: { label: string; isSet: boolean; value: string; onChange: (value: string) => void; busy: boolean; onRemove: () => void }) => (
  <div className="space-y-1.5">
    <Field label={label}>
      <input
        className={field}
        type="password"
        autoComplete="off"
        maxLength={220}
        placeholder={isSet ? "Saved. Paste a new one to replace it" : "Not set"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
    {isSet && (
      <button type="button" className="text-xs text-ink-dim underline underline-offset-2 hover:text-ink" disabled={busy} onClick={onRemove}>
        Remove {label}
      </button>
    )}
  </div>
);

const RESULT = (sent: boolean | null) => (sent == null ? "not set up" : sent ? "sent" : "failed, check the key");

const AlertsForm = ({ settings, reload }: FormProps) => {
  const { busy, failed, run } = useAdminAction(reload);
  const [emailFrom, setEmailFrom] = useState(settings.emailFrom);
  const [emailFromName, setEmailFromName] = useState(settings.emailFromName);
  const [telegramChatId, setTelegramChatId] = useState(settings.telegramChatId);
  const [brevoApiKey, setBrevoApiKey] = useState("");
  const [telegramBotToken, setTelegramBotToken] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const save = async (removed: { brevoApiKey?: null; telegramBotToken?: null } = {}) => {
    setDone(null);
    const saved = await run(() => adminApi.put("/settings/alerts", { emailFrom, emailFromName, telegramChatId, brevoApiKey, telegramBotToken, ...removed }));
    if (!saved) return;
    setBrevoApiKey("");
    setTelegramBotToken("");
    setDone("Saved. Send a test to check it.");
  };
  const remove = (label: string, key: { brevoApiKey?: null; telegramBotToken?: null }) => {
    if (window.confirm(`Remove the ${label}? These alerts stop until you add a new one.`)) void save(key);
  };
  const test = async () => {
    setDone(null);
    await run(async () => {
      const { data } = await adminApi.post<{ email: boolean | null; telegram: boolean | null }>("/settings/test-alerts");
      setDone(`Email: ${RESULT(data.email)}. Telegram: ${RESULT(data.telegram)}.`);
    });
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Email, through Brevo</h3>
          <KeyField label="Brevo API key" isSet={settings.brevoKeySet} value={brevoApiKey} onChange={setBrevoApiKey} busy={busy} onRemove={() => remove("Brevo API key", { brevoApiKey: null })} />
          <Field label="Sender email (verified in Brevo)">
            <input className={field} type="email" value={emailFrom} onChange={(event) => setEmailFrom(event.target.value)} />
          </Field>
          <Field label="Sender name">
            <input className={field} maxLength={70} value={emailFromName} onChange={(event) => setEmailFromName(event.target.value)} />
          </Field>
        </div>
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Telegram</h3>
          <KeyField label="Telegram bot token" isSet={settings.telegramTokenSet} value={telegramBotToken} onChange={setTelegramBotToken} busy={busy} onRemove={() => remove("Telegram bot token", { telegramBotToken: null })} />
          <Field label="Chat ID">
            <input className={field} maxLength={41} value={telegramChatId} onChange={(event) => setTelegramChatId(event.target.value)} />
          </Field>
        </div>
      </div>
      <Result failed={failed} done={done} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primary} disabled={busy}>
          Save alerts
        </button>
        <button type="button" className={secondary} disabled={busy} onClick={() => void test()}>
          Send a test
        </button>
      </div>
    </form>
  );
};

/** Phone screenshots are big: a QR stays sharp at this size, and the payment page loads faster. */
const shrink = async (file: File) => {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
};

const QrForm = ({ method, settings, reload }: FormProps & { method: ProRequest["method"] }) => {
  const { busy, failed, run } = useAdminAction(reload);
  const label = METHOD_LABEL[method];
  const current = settings.qr[method];
  const [picked, setPicked] = useState<string | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const shown = picked ?? current;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setDone(null);
    try {
      setPicked(await shrink(file));
      setUnreadable(false);
    } catch {
      setUnreadable(true);
    }
  };
  const save = async (image: string | null) => {
    setDone(null);
    if (!(await run(() => adminApi.put(`/settings/qr/${method}`, { currentPassword, image })))) return;
    setPicked(null);
    setCurrentPassword("");
    setDone(image ? "Saved. Scan it once with your phone to check it." : `Removed. ${label} is no longer offered.`);
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (picked) void save(picked);
      }}
    >
      <h3 className="text-sm font-semibold">{label}</h3>
      {shown ? (
        <img src={shown} alt={`${label} QR code${picked ? ", not saved yet" : ""}`} className="max-h-56 w-auto max-w-full bg-white" />
      ) : (
        <p className="text-sm text-ink-dim">No QR code, so people can't pay with {label}.</p>
      )}
      <Field label={current ? "Replace the image" : "Add the image"}>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="block w-full text-sm text-ink-dim file:mr-3 file:border file:border-line-strong file:bg-transparent file:px-3 file:py-2 file:text-ink"
          onChange={(event) => {
            void pick(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </Field>
      {unreadable && <ErrorNote>That file is not a picture this browser can open.</ErrorNote>}
      {(picked || current) && (
        <Field label="Current admin password">
          <input className={field} type="password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        </Field>
      )}
      <Result failed={failed} done={done} />
      <div className="flex flex-wrap gap-2">
        {picked && (
          <button type="submit" className={primary} disabled={busy}>
            Save {label} QR
          </button>
        )}
        {current && !picked && (
          <button
            type="button"
            className={danger}
            disabled={busy || !currentPassword}
            onClick={() => window.confirm(`Stop offering ${label}?`) && void save(null)}
          >
            Remove {label}
          </button>
        )}
      </div>
    </form>
  );
};

/** What used to be in the server's settings file. Every change works at once. */
const Settings = () => {
  const { data, error, loading, reload } = useAdminData<AdminSettings>("/settings");
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" loading={loading} onReload={() => void reload()} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data && (
        <>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Panel title="Admin login" note="For this page only. It is not a Tweenly account.">
              <LoginForm settings={data} reload={reload} />
            </Panel>
            <Panel title="Pro price" note="Payments already sent keep the old price.">
              <PriceForm settings={data} reload={reload} />
            </Panel>
          </div>
          <Panel title="Payment QR codes" note="The money goes to whoever owns these, so changing one needs your password.">
            <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
              <QrForm method="gcash" settings={data} reload={reload} />
              <QrForm method="maya" settings={data} reload={reload} />
            </div>
          </Panel>
          <Panel title="Alerts" note="For every new video and payment. Keys are stored encrypted and never shown again.">
            <AlertsForm settings={data} reload={reload} />
          </Panel>
        </>
      )}
    </div>
  );
};

export default Settings;
