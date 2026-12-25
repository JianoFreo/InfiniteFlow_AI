import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { METHOD_LABEL } from "../interface/ProRequest";
import type { ProRequest } from "../interface/ProRequest";
import { api, errorMessage } from "../lib/axios";
import { cn } from "../lib/utils";
import Modal from "./Modal";

/** GET /api/billing/payment */
interface Payment {
  priceLabel: string;
  methods: Array<{ id: ProRequest["method"]; label: string; qr: string }>;
  latest: ProRequest | null;
}

/** Scan the QR, pay in GCash or Maya, send the reference number. The admin approves it by hand. */
const PaymentModal = ({ onClose }: { onClose: () => void }) => {
  const [payment, setPayment] = useState<Payment | null>(null);
  const [methodId, setMethodId] = useState<ProRequest["method"] | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<Payment>("/api/billing/payment")
      .then(({ data }) => setPayment(data))
      .catch((err) => setError(errorMessage(err, "Could not load the payment page")));
  }, []);

  const method = payment?.methods.find((option) => option.id === methodId) ?? payment?.methods[0];
  const latest = payment?.latest;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!payment || !method) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<{ request: ProRequest }>("/api/billing/requests", { method: method.id, reference });
      setPayment({ ...payment, latest: data.request });
    } catch (err) {
      setError(errorMessage(err, "Could not send your payment"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Get Pro" onClose={onClose}>
      <div className="space-y-4 p-5">
        {!payment && !error && <p className="text-sm text-ink-faint">Loading…</p>}

        {payment && latest?.status === "pending" && (
          <div className="space-y-3 text-sm" role="status">
            <p className="text-base font-semibold">Waiting for approval</p>
            <p className="text-ink-dim">
              We check every payment by hand, usually within 12 hours. Your account switches to Pro once it's approved.
            </p>
            <p className="break-all text-ink-faint">
              {METHOD_LABEL[latest.method]} reference {latest.reference}
            </p>
          </div>
        )}

        {payment && !method && latest?.status !== "pending" && (
          <p className="text-sm text-ink-dim" role="status">
            Pro payments are paused right now. If you already paid, keep your receipt and send the number later.
          </p>
        )}

        {payment && method && latest?.status !== "pending" && (
          <form onSubmit={submit} className="space-y-4">
            {latest?.status === "rejected" && (
              <p className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">
                We couldn't find your payment with reference {latest.reference}. Check the number and send it again.
              </p>
            )}
            {payment.methods.length > 1 && (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Pay with">
                {payment.methods.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={option.id === method.id}
                    onClick={() => setMethodId(option.id)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm",
                      option.id === method.id ? "border-flow bg-panel-2" : "border-line text-ink-dim hover:text-ink",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
            <p className="text-sm text-ink-dim">
              Send <strong className="font-semibold text-ink">{payment.priceLabel.split(" / ")[0]}</strong> with {method.label} for{" "}
              {payment.priceLabel.split(" / ")[1]} of Pro.
            </p>
            <img src={method.qr} alt={`${method.label} QR code`} className="mx-auto max-h-72 w-auto max-w-full bg-white" />
            <label className="block text-sm">
              <span className="mb-1.5 block text-ink-dim">Reference number from your receipt</span>
              <input
                className="w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 text-sm outline-none focus:border-ink-dim"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                required
                maxLength={48}
                autoComplete="off"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-flow px-4 py-2.5 text-sm font-medium text-canvas hover:bg-flow-strong disabled:opacity-60"
            >
              {busy ? "Sending…" : "I've paid"}
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default PaymentModal;
