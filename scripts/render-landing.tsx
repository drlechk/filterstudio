import { renderToStaticMarkup } from "react-dom/server";
import { LandingPage } from "../src/landing/LandingPage";
import { PreferencesProvider } from "../src/lib/preferences";

export const landing = renderToStaticMarkup(
  <PreferencesProvider>
    <LandingPage />
  </PreferencesProvider>,
);
