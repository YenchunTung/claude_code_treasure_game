/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the deployed API server, e.g. https://my-api.onrender.com. Empty in dev. */
  readonly VITE_API_BASE?: string;
}
