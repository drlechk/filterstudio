/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly APP_VERSION: string;
}

/** UTC timestamp captured by the deployment build, never by a page visit. */
declare const __DEPLOY_TIME__: string;
