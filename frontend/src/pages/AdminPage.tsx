import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import AuthModal from "../components/AuthModal";
import type { AuthMode } from "../components/AuthModal";
import { formatPesos, METHOD_LABEL } from "../interface/ProRequest";
import type { ProRequest } from "../interface/ProRequest";
import { useAuth } from "../lib/auth";
import { api, errorMessage } from "../lib/axios";
import { cn } from "../lib/utils";

const button = "rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60";

/** /admin: check each payment in GCash or Maya, then approve or reject. The server decides who may use it. */
const AdminPage = () => {
  const { user, owner } = useAuth();
  const [requests, setRequests] = useState<ProRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ requests: ProRequest[] }>("/api/admin/pro-requests");
      setRequests(data.requests);
      setError(null);
    } catch (err) {
      setRequests(null);
      setError(errorMessage(err, "Could not load the requests"));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, owner]);

  const decide = async (request: ProRequest, decision: "approve" | "reject") => {
    const text = `${formatPesos(request.amount)}, ${METHOD_LABEL[request.method]} reference ${request.reference}`;
    const question =
      decision === "approve"
        ? `Did you see this payment in your own app?\n\n${text}\n\nApproving gives ${request.days} days of Pro and can't be undone.`
        : `Reject this payment?\n\n${text}`;
    if (!window.confirm(question)) return;
    setBusyId(request.id);
    try {
      await api.post(`/api/admin/pro-requests/${request.id}/${decision}`);
      await load();
    } catch (err) {
      setError(errorMessage(err, `Could not ${decision} this request`));
    } finally {
      setBusyId(null);
    }
  };

  const waiting = requests?.filter((request) => request.status === "pending") ?? [];
  const decided = requests?.filter((request) => request.status !== "pending") ?? [];

  const card = (request: ProRequest) => (
    <li key={request.id} className="space-y-3 rounded-lg border border-line bg-panel p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">
          {formatPesos(request.amount)} <span className="font-normal text-ink-dim">{METHOD_LABEL[request.method]}</span>
        </p>
        {request.status !== "pending" && (
          <span className={cn("text-xs", request.status === "approved" ? "text-ok" : "text-bad")}>
            {request.status === "approved" ? "Approved" : "Rejected"}
          </span>
        )}
      </div>
      <div className="text-sm">
        <p className="select-all break-all font-mono">{request.reference}</p>
        <p className="mt-1 break-all text-ink-dim">{request.email ?? "Unknown account"}</p>
        <p className="text-xs text-ink-faint">Sent {new Date(request.createdAt).toLocaleString()}</p>
      </div>
      {request.status !== "approved" && (
        <div className="flex gap-2">
          <button className={cn(button, "bg-flow text-canvas hover:bg-flow-strong")} disabled={busyId != null} onClick={() => void decide(request, "approve")}>
            Approve
          </button>
          {request.status === "pending" && (
            <button className={cn(button, "border border-line-strong hover:bg-panel-2")} disabled={busyId != null} onClick={() => void decide(request, "reject")}>
              Reject
            </button>
          )}
        </div>
      )}
    </li>
  );

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Pro payments</h1>
        <Link to="/interpolate" className="text-sm text-ink-dim underline underline-offset-2 hover:text-ink">
          Back to the app
        </Link>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
          {error}
        </p>
      )}
      {!user && (
        <button className={cn(button, "bg-flow text-canvas hover:bg-flow-strong")} onClick={() => setAuthMode("login")}>
          Log in
        </button>
      )}
      {!requests && !error && <p className="text-sm text-ink-faint">Loading…</p>}

      {requests && (
        <>
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-ink-dim">Waiting ({waiting.length})</h2>
              <button className="text-sm text-ink-dim underline underline-offset-2 hover:text-ink" onClick={() => void load()}>
                Refresh
              </button>
            </div>
            {waiting.length ? <ul className="space-y-3">{waiting.map(card)}</ul> : <p className="text-sm text-ink-faint">Nothing to check.</p>}
          </section>
          {decided.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-medium text-ink-dim">Recent decisions</h2>
              <ul className="space-y-3">{decided.map(card)}</ul>
            </section>
          )}
        </>
      )}

      {authMode && (
        <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)} onDone={() => setAuthMode(null)} />
      )}
    </main>
  );
};

export default AdminPage;
