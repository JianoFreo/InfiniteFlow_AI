import { adminApi } from "./adminApi";

/** "Guest 3fa2b1": the same short name the admin log uses. Old videos have no address to tell guests apart by. */
export const guestName = (guestKey: string | null) => (guestKey ? `Guest ${guestKey.slice(0, 6)}` : "Guest");

/** Asks for a reason first. Resolves to nothing when the admin backs out. */
export const askToBlockGuest = (guestKey: string) => {
  const reason = window.prompt(
    `Block ${guestName(guestKey)}? Nobody on the same internet address can make videos without an account. On shared Wi-Fi or mobile data that can include other people.\n\nReason (they will see it, optional):`,
  );
  return reason == null ? null : () => adminApi.put(`/guests/${guestKey}/ban`, { reason });
};

export const unblockGuest = (guestKey: string) => () => adminApi.delete(`/guests/${guestKey}/ban`);
