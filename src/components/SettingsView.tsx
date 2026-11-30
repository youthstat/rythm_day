import React, { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase.ts';
import { apiFetch, isBackendDatabaseOffline } from '../lib/api.ts';
import {
  APP_CONFIG,
  getStoredApiBaseUrl,
  isStaticLocalMode,
  resolveApiUrl,
  setStaticLocalMode,
  setStoredApiBaseUrl,
} from '../config/appConfig.ts';
import { exportLocalBackupJson, importLocalBackupJson } from '../lib/localStore.ts';
import { PWAInstallButton } from '../hooks/usePWAInstall.tsx';
import type { DashboardResponse, ScheduleItem } from '../types/app.ts';
import { Bell, Code2, Download, Globe, LogOut, Send, Upload } from 'lucide-react';

interface SettingsViewProps {
  dashboard: DashboardResponse;
  onRefresh: () => void;
  onSignOut?: () => void;
  onOpenDeveloperWindow?: () => void;
}

interface TelegramStatusResponse {
  link: {
    linkCode: string | null;
    telegramUserId: string | null;
    telegramUsername: string | null;
    connectedAt: string | null;
    reminderTime: string;
  } | null;
  botUsername: string;
  webhookConfigured: boolean;
  digestPreview?: string;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  dashboard,
  onRefresh,
  onSignOut,
  onOpenDeveloperWindow,
}) => {
  const [accent, setAccent] = useState<'US' | 'UK'>(dashboard.user.accent);
  const [schedule, setSchedule] = useState<ScheduleItem[]>(dashboard.user.scheduleJson || []);
  const [retention, setRetention] = useState(
    dashboard.user.adaptiveSettingsJson?.requestRetention ?? 0.9
  );
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Telegram
  const [tgStatus, setTgStatus] = useState<TelegramStatusResponse | null>(null);
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [reminderSaved, setReminderSaved] = useState(false);
  const [digestResult, setDigestResult] = useState<string | null>(null);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [simInput, setSimInput] = useState('');
  const [simReplies, setSimReplies] = useState<string[]>([]);
  const [syncingTg, setSyncingTg] = useState(false);

  // Centralized GitHub Pages / Backend Config
  const [apiBaseInput, setApiBaseInput] = useState(getStoredApiBaseUrl());
  const [staticMode, setStaticMode] = useState(isStaticLocalMode());
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const loadTg = async () => {
    try {
      const res = await apiFetch<TelegramStatusResponse>('/api/telegram/status');
      setTgStatus(res);
      if (res.link?.reminderTime) setReminderTime(res.link.reminderTime);
      if (res.link?.linkCode) setLinkCode(res.link.linkCode);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadTg();
  }, []);

  const handleSavePrefs = async () => {
    setSaveMessage(null);
    await apiFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({
        accent,
        scheduleJson: schedule,
        adaptiveSettingsJson: {
          ...(dashboard.user.adaptiveSettingsJson || {
            highAccuracyNewLimit: 9,
            midAccuracyNewLimit: 6,
            pauseQueueThreshold: 60,
            telegramReminderTime: reminderTime,
          }),
          requestRetention: retention,
          telegramReminderTime: reminderTime,
        },
      }),
    });
    setSaveMessage('Налаштування збережено ✓');
    onRefresh();
  };

  const handleSaveReminderTime = async () => {
    setReminderSaved(false);
    await apiFetch('/api/telegram/reminder', {
      method: 'POST',
      body: JSON.stringify({ reminderTime }),
    });
    setReminderSaved(true);
    await loadTg();
  };

  const handleSendDigestNow = async () => {
    setSendingDigest(true);
    setDigestResult(null);
    try {
      const res = await apiFetch<{
        sent: boolean;
        previewOnly?: boolean;
        digest: string;
        message?: string;
      }>('/api/telegram/send-digest', { method: 'POST' });
      if (res.sent) {
        setDigestResult('Сповіщення з розкладом і дедлайнами надіслано в Telegram ✓');
      } else {
        setDigestResult(
          res.message ||
            'Режим перегляду: ось текст нагадування, який бот надсилатиме після підключення токена.'
        );
      }
      await loadTg();
    } catch (err: unknown) {
      setDigestResult(err instanceof Error ? err.message : 'Помилка надсилання');
    } finally {
      setSendingDigest(false);
    }
  };

  const handleCreateTgLink = async () => {
    try {
      const res = await apiFetch<{ link: { linkCode: string }; deepLink: string | null }>(
        '/api/telegram/link',
        { method: 'POST' }
      );
      setLinkCode(res.link.linkCode);
      setDeepLink(res.deepLink);
      await loadTg();
    } catch (err: unknown) {
      setDigestResult(err instanceof Error ? err.message : 'Не вдалося створити код');
    }
  };

  const handleSyncTg = async () => {
    setSyncingTg(true);
    setDigestResult(null);
    try {
      const res = await apiFetch<{ connected: boolean; syncedCount: number; message?: string }>(
        '/api/telegram/sync',
        { method: 'POST' }
      );
      setDigestResult(res.message || 'Синхронізацію виконано ✓');
      await loadTg();
      if (res.syncedCount > 0 || res.connected) {
        onRefresh();
      }
    } catch (err: unknown) {
      setDigestResult(err instanceof Error ? err.message : 'Не вдалося синхронізувати Telegram');
    } finally {
      setSyncingTg(false);
    }
  };

  const handleSimulateTg = async () => {
    if (!simInput.trim()) return;
    try {
      const res = await apiFetch<{ replies: string[] }>('/api/telegram/simulate', {
        method: 'POST',
        body: JSON.stringify({ text: simInput.trim() }),
      });
      setSimReplies(res.replies || []);
      setSimInput('');
      onRefresh();
    } catch (err: unknown) {
      setSimReplies([err instanceof Error ? err.message : 'Помилка симуляції']);
    }
  };

  const handleSaveDeploymentConfig = () => {
    setStoredApiBaseUrl(apiBaseInput);
    setStaticLocalMode(staticMode);
    setConfigMsg('Конфігурацію збережено. Онови сторінку, щоб застосувати новий режим підключення.');
  };

  const handleDownloadBackup = async () => {
    if (isStaticLocalMode() || !auth.currentUser || (await isBackendDatabaseOffline())) {
      const jsonText = exportLocalBackupJson();
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rytm-dnya-backup-${dashboard.today}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const token = await auth.currentUser.getIdToken();
    const res = await fetch(resolveApiUrl('/api/backup'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rytm-dnya-backup-${dashboard.today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLocalBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importLocalBackupJson(text);
      setImportMsg('Резервну копію імпортовано в локальне сховище ✓');
      onRefresh();
    } catch {
      setImportMsg('Не вдалося прочитати JSON-файл резервної копії.');
    }
  };

  const handleSignOut = async () => {
    window.localStorage.removeItem('rytm_dnya_local_auth');
    setStaticLocalMode(false);
    if (auth.currentUser) {
      await signOut(auth);
    }
    onSignOut?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Налаштування
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {dashboard.user.email} · Рівень B2 → C1 · Часовий пояс: {dashboard.user.timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Learning, Schedule & GitHub Pages Config */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <h2 className="text-base font-bold">Параметри навчання та розкладу</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Вимова за замовчуванням</label>
                <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(['US', 'UK'] as const).map((a) => (
                    <button
                      key={a}
                      onClick={() => setAccent(a)}
                      className={`flex-1 min-h-[36px] rounded-lg text-xs font-semibold ${
                        accent === a
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Ціль запам’ятовування FSRS: {Math.round(retention * 100)}%
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={0.95}
                  step={0.01}
                  value={retention}
                  onChange={(e) => setRetention(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Години щоденного розкладу</p>
              {schedule.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="time"
                    value={item.time}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...item, time: e.target.value };
                      setSchedule(next);
                    }}
                    className="col-span-4 sm:col-span-3 min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={item.title}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...item, title: e.target.value };
                      setSchedule(next);
                    }}
                    className="col-span-8 sm:col-span-6 min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={item.duration}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...item, duration: e.target.value };
                      setSchedule(next);
                    }}
                    className="col-span-12 sm:col-span-3 min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleSavePrefs}
                className="min-h-[44px] rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Зберегти налаштування
              </button>
              {saveMessage && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {saveMessage}
                </span>
              )}
            </div>
          </div>

          {/* Centralized GitHub Pages & Server Config */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-bold">Конфігурація та публікація на GitHub Pages</h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Секрети та паролі зберігаються централізовано у файлі конфігурації сервера (<code>.env</code> / <code>src/server/config.ts</code>) і не потрапляють у збірку GitHub Pages. У статичному режимі всі твої дані зберігаються локально в браузері або синхронізуються з твоїм сервером за адресою нижче.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  URL бекенд-сервера (за бажанням, якщо підключаєш віддалений API до GitHub Pages)
                </label>
                <input
                  value={apiBaseInput}
                  onChange={(e) => setApiBaseInput(e.target.value)}
                  placeholder="https://your-server-domain.example.com"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={staticMode}
                  onChange={(e) => setStaticMode(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Автономний режим (GitHub Pages / localStorage без сервера)
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleSaveDeploymentConfig}
                  className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Зберегти конфігурацію підключення
                </button>
                {configMsg && (
                  <span className="text-xs text-emerald-700 dark:text-emerald-400">{configMsg}</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Telegram Schedule & Deadlines + Backup + Account */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-base font-bold">Telegram-бот і нагадування</h2>
              </div>
              <a
                href={`https://t.me/${tgStatus?.botUsername || APP_CONFIG.telegramBotUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                @{tgStatus?.botUsername || APP_CONFIG.telegramBotUsername} ↗
              </a>
            </div>

            <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-950/60 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Що можна писати боту напряму в Telegram:
              </p>
              <p>• Фідбек репетитора: <code>фідбек: текст</code> або надішли <code>.md / .txt</code> файл</p>
              <p>• Посилання на сайт у боті: <code>/web</code> або кнопка <code>🌐 Відкрити сайт</code></p>
              <p>• Завдання з дедлайном: <code>завдання на завтра: подивитись відео до 18:00</code></p>
              <p>• Точна дата: <code>/add 2026-12-01 | Назва | 2026-12-01 20:00</code></p>
              <p>• Розклад і дедлайни: <code>/today</code>, <code>/tomorrow</code>, <code>/deadlines</code> або <code>розклад</code></p>
              <p>• Слово в словник: <code>resilient - стійкий</code> (або <code>/list</code>, <code>/undo</code>)</p>
            </div>

            <div className="text-xs text-slate-500 space-y-1">
              <div>
                Чат:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {tgStatus?.link?.telegramUserId
                    ? `Підключено (ID ${tgStatus.link.telegramUserId})`
                    : 'Не підключено'}
                </strong>
              </div>
              <div>
                Токен бота на сервері:{' '}
                <strong className={tgStatus?.webhookConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                  {tgStatus?.webhookConfigured
                    ? 'Активний'
                    : 'Потрібно додати TELEGRAM_BOT_TOKEN у Secrets середовища'}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">Час щоденного нагадування:</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                onClick={handleSaveReminderTime}
                className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-medium dark:border-slate-700"
              >
                Ок
              </button>
              {reminderSaved && (
                <span className="text-xs text-emerald-700 dark:text-emerald-400">✓</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={handleSendDigestNow}
                disabled={sendingDigest}
                className="min-h-[44px] rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {sendingDigest ? 'Надсилаю...' : 'Надіслати розклад і дедлайни зараз'}
              </button>
              <button
                onClick={handleCreateTgLink}
                className="min-h-[44px] rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                Підключити Telegram
              </button>
              <button
                onClick={handleSyncTg}
                disabled={syncingTg}
                className="sm:col-span-2 min-h-[40px] rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60"
              >
                {syncingTg ? 'Перевіряю бота...' : 'Перевірити підключення / Синхронізувати повідомлення з бота'}
              </button>
            </div>

            {digestResult && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {digestResult}
              </p>
            )}

            {tgStatus?.digestPreview && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs whitespace-pre-wrap text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Текст сьогоднішнього сповіщення:
                </p>
                {tgStatus.digestPreview}
              </div>
            )}

            {linkCode && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1 dark:bg-slate-950/60">
                <p>
                  Одноразова команда для бота: <code>/start {linkCode}</code>
                </p>
                {deepLink && (
                  <p className="break-all text-emerald-700 dark:text-emerald-400">{deepLink}</p>
                )}
              </div>
            )}

            {/* Built-in Bot Test Console */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">
                Швидка перевірка бота (команда або слово)
              </p>
              <div className="flex gap-2">
                <input
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  placeholder="/today, /deadlines або serendipity - випадковість"
                  className="flex-1 min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  onClick={handleSimulateTg}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-emerald-700 px-3 text-white"
                  aria-label="Надіслати боту"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              {simReplies.length > 0 && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs whitespace-pre-wrap text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                  {simReplies.join('\n\n')}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h2 className="text-base font-bold">Резервна копія та акаунт</h2>
            <button
              onClick={handleDownloadBackup}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              Завантажити повну копію (JSON)
            </button>

            <label className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer">
              <Upload className="h-4 w-4" />
              Імпортувати копію у локальне сховище
              <input
                type="file"
                accept="application/json"
                onChange={handleImportLocalBackup}
                className="sr-only"
              />
            </label>
            {importMsg && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {importMsg}
              </p>
            )}

            {onOpenDeveloperWindow && (
              <button
                onClick={onOpenDeveloperWindow}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-700/60 bg-emerald-950/30 text-sm font-semibold text-emerald-300 hover:bg-emerald-950/60"
              >
                <Code2 className="h-4 w-4" />
                Відкрити вікно розробника
              </button>
            )}

            <button
              onClick={handleSignOut}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-4 w-4" />
              Вийти з акаунта
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
