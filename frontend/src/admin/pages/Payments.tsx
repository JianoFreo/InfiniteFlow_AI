import { useState } from "react";
import { formatPesos, METHOD_LABEL } from "../../interface/ProRequest";
import type { ProRequest } from "../../interface/ProRequest";
import { errorMessage } from "../../lib/axios";
import { cn } from "../../lib/utils";
import { adminApi } from "../adminApi";
import { ErrorNote, PageHeader, primary, secondary, Table } from "../components/ui";
import { useAdminData } from "../useAdminData";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "-");

/** Check each payment in GCash or Maya, then approve or reject it. */
const Payments = ({ onDecided }: { onDecided: () => void }) => {
  const { data, error, loading, reload } = useAdminData<{ requests: ProRequest[] }>("/pro-requests");
  const [failed, setFailed] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const decide = async (request: ProRequest, decision: "approve" | "reject") => {
    const text = `${formatPesos(request.amount)}, ${METHOD_LABEL[request.method]} reference ${request.reference}`;
    const question =
      decision === "approve"
        ? `Did you see this payment in your own app?\n\n${text}\n\nApproving gives ${request.days} days of Pro and can't be undone.`
        : `Reject this payment?\n\n${text}`;
    if (!window.confirm(question)) return;
    setBusyId(request.id);
    setFailed(null);
    try {
      await adminApi.post(`/pro-requests/${request.id}/${decision}`);
      onDecided();
    } catch (err) {
      setFailed(errorMessage(err, `Could not ${decision} this payment`));
    } finally {
      await reload();
      setBusyId(null);
    }
  };

  const waiting = data?.requests.filter((request) => request.status === "pending") ?? [];
  const decided = data?.requests.filter((request) => request.status !== "pending") ?? [];

  const cells = (request: ProRequest) => (
    <>
      <td className="px-4 py-3">
        <span className="font-semibold tabular-nums">{formatPesos(request.amount)}</span>
        <span className="ml-2 text-ink-dim">{METHOD_LABEL[request.method]}</span>
      </td>
      <td className="select-all px-4 py-3 font-mono">{request.reference}</td>
      <td className="max-w-60 truncate px-4 py-3" title={request.email ?? undefined}>
        {request.email ?? "Unknown account"}
      </td>
    </>
  );
  const approve = (request: ProRequest, style: string) => (
    <button className={style} disabled={busyId != null} onClick={() => void decide(request, "approve")}>
      Approve
    </button>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Payments" loading={loading} onReload={() => void reload()} />
      {(failed ?? error) && <ErrorNote>{failed ?? error}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data && (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Waiting ({waiting.length})</h2>
            {waiting.length ? (
              <Table head={["Amount", "Reference number", "Account", "Sent", "Decision"]}>
                {waiting.map((request) => (
                  <tr key={request.id}>
                    {cells(request)}
                    <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{when(request.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex gap-2">
                        {approve(request, primary)}
                        <button className={secondary} disabled={busyId != null} onClick={() => void decide(request, "reject")}>
                          Reject
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <p className="text-sm text-ink-dim">No payments to check.</p>
            )}
          </section>
          {decided.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">Recent decisions</h2>
              <Table head={["Amount", "Reference number", "Account", "Decided", "Result"]}>
                {decided.map((request) => (
                  <tr key={request.id}>
                    {cells(request)}
                    <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{when(request.decidedAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span className={cn("font-medium", request.status === "approved" ? "text-ok" : "text-bad")}>
                          {request.status === "approved" ? "Approved" : "Rejected"}
                        </span>
                        {request.status === "rejected" && approve(request, "text-ink-dim underline underline-offset-2 hover:text-ink")}
                      </span>
                    </td>
                  </tr>
                ))}
              </Table>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default Payments;
