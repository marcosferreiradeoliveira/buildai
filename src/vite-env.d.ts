/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** WhatsApp: só dígitos (ex.: 5566999999999). Opcional; senão usa o número padrão do projeto. */
  readonly VITE_WHATSAPP_PHONE?: string;
  /** Google Analytics 4 — ID de medição (ex.: G-XXXXXXXXXX). */
  readonly VITE_GA_MEASUREMENT_ID?: string;
  /** Meta Pixel ID (ex.: 1458632146373575). */
  readonly VITE_META_PIXEL_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
