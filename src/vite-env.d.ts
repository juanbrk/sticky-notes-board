/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `local` keeps notes in this browser's localStorage; unset or `api` uses the mock REST API. */
  readonly VITE_NOTES_BACKEND?: string;
}
