import { auth } from './firebase.ts';
import { isStaticLocalMode, resolveApiUrl } from '../config/appConfig.ts';
import { handleLocalApiRequest } from './localStore.ts';

let backendDatabaseOffline: boolean | null = null;

export async function isBackendDatabaseOffline(): Promise<boolean> {
  if (backendDatabaseOffline !== null) return backendDatabaseOffline;
  try {
    const res = await fetch(resolveApiUrl('/api/health'));
    if (res.ok) {
      const data = (await res.json()) as { databaseConfigured?: boolean };
      backendDatabaseOffline = !data.databaseConfigured;
      return backendDatabaseOffline;
    }
  } catch {
    backendDatabaseOffline = true;
    return true;
  }
  return false;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  if (isStaticLocalMode() || (await isBackendDatabaseOffline())) {
    return handleLocalApiRequest<T>(url, options);
  }

  const user = auth.currentUser;
  if (!user) {
    // Allow local fallback if user signed in via local GitHub Pages session
    if (typeof window !== 'undefined' && window.localStorage.getItem('rytm_dnya_local_auth') === 'true') {
      return handleLocalApiRequest<T>(url, options);
    }
    throw new Error('Потрібно увійти в акаунт');
  }

  const token = await user.getIdToken();
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const targetUrl = resolveApiUrl(url);
  let res: Response;
  try {
    res = await fetch(targetUrl, {
      ...options,
      headers,
    });
  } catch {
    // If static deployment has no reachable backend, fall back cleanly to local/Firestore mode
    return handleLocalApiRequest<T>(url, options);
  }

  if (
    res.status === 503 ||
    (res.status === 404 && !res.headers.get('content-type')?.includes('application/json'))
  ) {
    if (res.status === 503) {
      backendDatabaseOffline = true;
    }
    return handleLocalApiRequest<T>(url, options);
  }

  if (!res.ok) {
    let message = `Помилка ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export function speakEnglishWord(text: string, accent: 'US' | 'UK' = 'US', audioUrl?: string | null) {
  if (audioUrl) {
    try {
      const audio = new Audio(audioUrl);
      audio.play().catch(() => speakViaSpeechSynthesis(text, accent));
      return;
    } catch {
      // fallback
    }
  }
  speakViaSpeechSynthesis(text, accent);
}

function speakViaSpeechSynthesis(text: string, accent: 'US' | 'UK') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = accent === 'UK' ? 'en-GB' : 'en-US';
  utter.rate = 0.92;
  window.speechSynthesis.speak(utter);
}
