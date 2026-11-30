const RUNTIME_API_URL_KEY = 'rytm_dnya_api_base_url';
const RUNTIME_STATIC_MODE_KEY = 'rytm_dnya_static_mode';

export function getStoredApiBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(RUNTIME_API_URL_KEY) || '';
}

export function setStoredApiBaseUrl(url: string) {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (cleaned) {
    window.localStorage.setItem(RUNTIME_API_URL_KEY, cleaned);
  } else {
    window.localStorage.removeItem(RUNTIME_API_URL_KEY);
  }
}

export function isGitHubPagesHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('github.io');
}

export function isStaticLocalMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.localStorage.getItem(RUNTIME_STATIC_MODE_KEY) === 'true') return true;
  if (import.meta.env.VITE_STATIC_MODE === 'true') return true;
  const configuredApi = getApiBaseUrl();
  if (isGitHubPagesHost() && !configuredApi) return true;
  return false;
}

export function setStaticLocalMode(enabled: boolean) {
  if (typeof window === 'undefined') return;
  if (enabled) {
    window.localStorage.setItem(RUNTIME_STATIC_MODE_KEY, 'true');
  } else {
    window.localStorage.removeItem(RUNTIME_STATIC_MODE_KEY);
  }
}

export function getApiBaseUrl(): string {
  const stored = getStoredApiBaseUrl();
  if (stored) return stored;
  const envUrl = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  return envUrl;
}

export function resolveApiUrl(path: string): string {
  const base = getApiBaseUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export const APP_CONFIG = {
  appName: 'Ритм Дня',
  ownerEmail: String(import.meta.env.VITE_OWNER_EMAIL || 'poimaropolmk@gmail.com'),
  defaultLevel: 'B2' as const,
  targetLevelLabel: 'B2 → C1',
  timezone: 'Europe/Kyiv',
  basePath: import.meta.env.BASE_URL || './',
  telegramBotUsername: String(import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'EngHubRythm_bot'),
  defaultTelegramChatId: '2122981574',
  webAppUrl: String(
    import.meta.env.VITE_APP_URL ||
      'https://ais-pre-eigc5kdtslc2bg7fj7tsmd-722386284490.europe-west2.run.app'
  ),
  defaultReminderTime: '20:00',
  developerPasscode: String(import.meta.env.VITE_DEVELOPER_PASSWORD || '12345'),
};
