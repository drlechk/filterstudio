import { createRoot } from "react-dom/client";
import { PreferencesProvider } from "../lib/preferences";
import { LandingPage } from "./LandingPage";
import "./landing.css";

export function mountLanding() {
  document.getElementById("splash")!.remove();
  const root = document.getElementById("root")!;
  root.inert = false;
  createRoot(root).render(
    <PreferencesProvider>
      <LandingPage />
    </PreferencesProvider>,
  );
}
