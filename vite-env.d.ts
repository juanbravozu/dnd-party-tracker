// Source - https://stackoverflow.com/a/78706043
// Posted by Menial Orchestra
// Retrieved 2026-04-11, License - CC BY-SA 4.0

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string,
  readonly VITE_FIREBASE_AUTH_DOMAIN: string,
  readonly VITE_FIREBASE_PROJECT_ID: string,
  readonly VITE_FIREBASE_STORAGE_BUCKET: string,
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string,
  readonly VITE_FIREBASE_APP_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
