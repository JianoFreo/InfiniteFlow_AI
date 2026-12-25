import { useState } from "react";
import Modal from "../../components/Modal";
import { formatSeconds } from "../../interface/Usage";
import { cn } from "../../lib/utils";
import { adminApi } from "../adminApi";
import type { AdminUser } from "../types";
import type { useAdminAction } from "../useAdminAction";
import { danger, ErrorNote, field, primary, secondary } from "./ui";

const section = "space-y-3 border-t border-line pt-5 first:border-t-0 first:pt-0";

/** Everything the admin can change about one account. */
const UserModal = ({ user, action, onClose }: { user: AdminUser; action: ReturnType<typeof useAdminAction>; onClose: () => void }) => {
  const { busy, failed, run } = action;
  const [reason, setReason] = useState(user.banReason ?? "");
  const [blockGuest, setBlockGuest] = useState(false);
  const [days, setDays] = useState("30");
  const [daily, setDaily] = useState(user.dailySeconds == null ? "" : String(user.dailySeconds));
  const url = `/users/${user.id}`;

  const endPro = () => {
    if (!window.confirm(`End Pro for ${user.email} now? They lose the days they have left. It does not return money.`)) return;
    void run(() => adminApi.delete(`${url}/pro`));
  };

  return (
    <Modal title="Manage account" onClose={onClose}>
      <div className="space-y-5 p-5 text-sm">
        <p className="break-all font-medium">{user.email}</p>
        {failed && <ErrorNote>{failed}</ErrorNote>}

        <section className={section}>
          <h3 className="font-semibold">Uploads</h3>
          {user.banned ? (
            <>
              <p className="break-words text-ink-dim">
                <span className="font-medium text-bad">Banned.</span> {user.banReason && `Reason: ${user.banReason}. `}
                {user.guestBlocked && "Their internet address is blocked for guests too."}
              </p>
              <button className={secondary} disabled={busy} onClick={() => void run(() => adminApi.delete(`${url}/ban`))}>
                Unban
              </button>
            </>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void run(() => adminApi.put(`${url}/ban`, { reason, blockGuest }));
              }}
            >
              <p className="text-ink-dim">A banned account can't make new videos or pay. It can still log in and download its old videos.</p>
              <label className="block">
                <span className="mb-1.5 block text-ink-dim">Reason (they will see it, optional)</span>
                <input className={field} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
              </label>
              <label className="flex gap-2.5">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={blockGuest} onChange={(event) => setBlockGuest(event.target.checked)} />
                <span>
                  Also block guests on their internet address
                  <span className="mt-0.5 block text-xs text-ink-dim">
                    Stops them from logging out and continuing. Other guests on the same Wi-Fi or mobile network can be blocked too.
                  </span>
                </span>
              </label>
              <button type="submit" className={danger} disabled={busy}>
                Ban
              </button>
            </form>
          )}
        </section>

        <section className={section}>
          <h3 className="font-semibold">Pro</h3>
          <p className="text-ink-dim">
            {user.plan === "pro" && user.proUntil ? `On Pro until ${new Date(user.proUntil).toLocaleString()}.` : "Not on Pro."}
          </p>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => adminApi.post(`${url}/pro`, { days: Number(days) }));
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-ink-dim">Days to add</span>
              <input className={field} type="number" required min={1} max={366} step={1} value={days} onChange={(event) => setDays(event.target.value)} />
            </label>
            <button type="submit" className={cn(primary, "py-2.5")} disabled={busy}>
              Add
            </button>
          </form>
          {user.plan === "pro" && (
            <button className={danger} disabled={busy} onClick={endPro}>
              End Pro now
            </button>
          )}
        </section>

        <section className={section}>
          <h3 className="font-semibold">Own daily limit</h3>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => adminApi.put(`${url}/daily-limit`, { dailySeconds: daily.trim() === "" ? null : Number(daily) }));
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-ink-dim">Seconds of video a day</span>
              <input className={field} type="number" min={0} max={86_400} step={1} placeholder="Same as the plan" value={daily} onChange={(event) => setDaily(event.target.value)} />
            </label>
            <button type="submit" className={cn(primary, "py-2.5")} disabled={busy || daily.trim() === String(user.dailySeconds ?? "")}>
              Save
            </button>
          </form>
          <p className="text-xs text-ink-dim">
            {user.dailySeconds == null ? "Now the same as the plan." : `Now ${formatSeconds(user.dailySeconds)} a day.`} Empty it to follow the plan.
          </p>
        </section>
      </div>
    </Modal>
  );
};

export default UserModal;
