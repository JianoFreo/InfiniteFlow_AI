/** A GCash or Maya payment for Pro, checked by hand. */
export interface ProRequest {
  id: number;
  email: string | null;
  method: "gcash" | "maya";
  reference: string;
  /** In centavos. */
  amount: number;
  days: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt: string | null;
}

export const METHOD_LABEL: Record<ProRequest["method"], string> = { gcash: "GCash", maya: "Maya" };

export const formatPesos = (centavos: number) => `₱${(centavos / 100).toLocaleString("en-US")}`;
