import { useEffect, useState } from "react";
import { formatSeconds } from "../../interface/Usage";
import { cn, formatNumber } from "../../lib/utils";
import { ErrorNote, field, PageHeader, secondary, small, Table, Tag } from "../components/ui";
import UserModal from "../components/UserModal";
import { guestName, unblockGuest } from "../guest";
import type { AdminUser, BlockedGuest } from "../types";
import { useAdminAction } from "../useAdminAction";
import { useAdminData } from "../useAdminData";

const LIMIT = 200;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "-");

const Users = () => {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useAdminData<{ users: AdminUser[] }>(`/users?search=${encodeURIComponent(search)}`);
  const guests = useAdminData<{ guests: BlockedGuest[] }>("/guests/blocked");
  const action = useAdminAction(() => Promise.all([reload(), guests.reload()]));
  const [openId, setOpenId] = useState<number | null>(null);
  const opened = data?.users.find((user) => user.id === openId);
  const problem = (opened ? null : action.failed) ?? error ?? guests.error;

  // Search once the typing stops
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="space-y-6">
      <PageHeader title="Users" loading={loading} onReload={() => void Promise.all([reload(), guests.reload()])}>
        <input
          className={cn(field, "w-44 py-2 sm:w-64")}
          type="search"
          placeholder="Search by email"
          aria-label="Search by email"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </PageHeader>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data?.users.length === 0 && <p className="text-sm text-ink-dim">{search ? "No account matches that email." : "Nobody has signed up yet."}</p>}
      {data && data.users.length > 0 && (
        <>
          <Table head={["Account", "Plan", "Videos", "Last video", "Joined", "Actions"]}>
            {data.users.map((user) => (
              <tr key={user.id}>
                <td className="max-w-72 px-4 py-3">
                  <span className="flex items-center font-medium">
                    <span className="truncate">{user.email}</span>
                    {user.banned && <Tag>Banned</Tag>}
                  </span>
                  {user.name && <span className="block truncate text-xs text-ink-dim">{user.name}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {user.plan === "pro" ? (
                    <>
                      <span className="font-medium">Pro</span> <span className="text-ink-dim">until {day(user.proUntil)}</span>
                    </>
                  ) : (
                    <span className="text-ink-dim">Free</span>
                  )}
                  {user.dailySeconds != null && <span className="block text-xs text-ink-dim">Own limit: {formatSeconds(user.dailySeconds)} a day</span>}
                </td>
                <td className="px-4 py-3 tabular-nums">{formatNumber(user.videos)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{day(user.lastVideoAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{day(user.createdAt)}</td>
                <td className="px-4 py-3">
                  <button className={cn(secondary, small)} aria-label={`Manage ${user.email}`} onClick={() => setOpenId(user.id)}>
                    Manage
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          {data.users.length === LIMIT && <p className="text-xs text-ink-dim">Showing the newest {LIMIT}. Search to find older accounts.</p>}
        </>
      )}
      {guests.data && guests.data.guests.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Blocked guests ({guests.data.guests.length})</h2>
          <Table head={["Guest", "Reason", "Blocked", "Actions"]}>
            {guests.data.guests.map((guest) => (
              <tr key={guest.guestKey}>
                <td className="px-4 py-3 font-medium">{guestName(guest.guestKey)}</td>
                <td className="max-w-80 px-4 py-3 text-ink-dim">
                  <span className="block break-words">{guest.reason ?? "-"}</span>
                  {guest.email && <span className="block truncate text-xs">Blocked with {guest.email}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{day(guest.createdAt)}</td>
                <td className="px-4 py-3">
                  <button className={cn(secondary, small)} disabled={action.busy} onClick={() => void action.run(unblockGuest(guest.guestKey))}>
                    Unblock guest
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        </section>
      )}
      {opened && <UserModal key={opened.id} user={opened} action={action} onClose={() => setOpenId(null)} />}
    </div>
  );
};

export default Users;
