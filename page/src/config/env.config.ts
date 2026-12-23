/** Single place that reads Vite env vars. Set them in .env or at build time. */
export const ENV = {
  /** Where "Open the app" goes: the running InfiniteFlow app. */
  APP_URL: (import.meta.env.VITE_APP_URL as string | undefined) ?? "http://localhost:5173/",
};
