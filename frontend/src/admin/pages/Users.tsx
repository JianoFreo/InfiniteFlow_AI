import { useEffect, useState } from "react";
import { cn, formatNumber } from "../../lib/utils";
import { ErrorNote, field, PageHeader, Table } from "../components/ui";
import type { AdminUser } from "../types";
import { useAdminData } from "../useAdminData";

const LIMIT = 200;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "-");

const Users = () => {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useAdminData<{ users: AdminUser[] }>(`/users?search=${encodeURIComponent(search)}`);

  // Search once the typing stops
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="space-y-6">
      <PageHeader title="Users" loading={loading} onReload={() => void reload()}>
        <input
          className={cn(field, "w-44 py-2 sm:w-64")}
          type="search"
          placeholder="Search by email"
          aria-label="Search by email"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </PageHeader>
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data?.users.length === 0 && <p className="text-sm text-ink-dim">{search ? "No account matches that email." : "Nobody has signed up yet."}</p>}
      {data && data.users.length > 0 && (
        <>
          <Table head={["Account", "Plan", "Videos", "Last video", "Joined"]}>
            {data.users.map((user) => (
              <tr key={user.id}>
                <td className="max-w-72 px-4 py-3">
                  <span className="block truncate font-medium">{user.email}</span>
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
                </td>
                <td className="px-4 py-3 tabular-nums">{formatNumber(user.videos)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{day(user.lastVideoAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{day(user.createdAt)}</td>
              </tr>
            ))}
          </Table>
          {data.users.length === LIMIT && <p className="text-xs text-ink-dim">Showing the newest {LIMIT}. Search to find older accounts.</p>}
        </>
      )}
    </div>
  );
};

export default Users;
