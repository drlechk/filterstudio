import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { PreferencesProvider } from "./lib/preferences";

function Studio({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return (
    <PreferencesProvider>
      <App />
    </PreferencesProvider>
  );
}

export function mount(root: HTMLElement) {
  return new Promise<void>((resolve, reject) => {
    ReactDOM.createRoot(root, {
      onUncaughtError(error) {
        console.error(error);
        reject(error);
      },
    }).render(
      <React.StrictMode>
        <Studio onReady={resolve} />
      </React.StrictMode>,
    );
  });
}
