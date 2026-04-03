/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AI_API_BASE_URL?: string;
  /** 为 1 时使用本机 api_server，不再直连 Lumina */
  readonly VITE_AI_USE_LOCAL_PROXY?: string;
  readonly VITE_LUMINA_API_BASE?: string;
  readonly VITE_LUMINA_API_KEY?: string;
  readonly VITE_LUMINA_DEFAULT_MODEL?: string;
}
