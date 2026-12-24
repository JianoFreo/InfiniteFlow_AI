import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./lib/auth";
import { UsageProvider } from "./lib/usage";
import Studio from "./pages/Studio";

/** Loaded only on /admin, so visitors never download it. */
const AdminApp = lazy(() => import("./admin/AdminApp"));

/** The landing page (/docs) is a separate HTML entry, so it needs a real page load. nginx does this itself in production. */
const ToLanding = () => {
  useEffect(() => window.location.replace("/docs"), []);
  return null;
};

const App = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<ToLanding />} />
      <Route
        path="/interpolate"
        element={
          <AuthProvider>
            <UsageProvider>
              <Studio />
            </UsageProvider>
          </AuthProvider>
        }
      />
      <Route
        path="/admin"
        element={
          <Suspense fallback={null}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/interpolate" replace />} />
    </Routes>
  </BrowserRouter>
);

export default App;
