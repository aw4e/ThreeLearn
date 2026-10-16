/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LEADERBOARD_ADDRESS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
