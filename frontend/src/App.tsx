import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import Studio from "./pages/Studio";

/** The landing page (/docs) is a separate HTML entry, so it needs a real page load. nginx does this itself in production. */
const ToLanding = () => {
  useEffect(() => window.location.replace("/docs"), []);
  return null;
};

const App = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<ToLanding />} />
      <Route path="/interpolate" element={<Studio />} />
      <Route path="*" element={<Navigate to="/interpolate" replace />} />
    </Routes>
  </BrowserRouter>
);

export default App;
