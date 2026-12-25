import { useState } from "react";
import { errorMessage } from "../lib/axios";

/** Runs one change at a time, then reloads the page's data, whether it worked or not. Resolves to true when it worked. */
export const useAdminAction = (reload: () => Promise<unknown>) => {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const run = async (change: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(null);
    try {
      await change();
      return true;
    } catch (err) {
      setFailed(errorMessage(err, "That didn't work. Please try again."));
      return false;
    } finally {
      await reload();
      setBusy(false);
    }
  };

  return { busy, failed, run };
};
