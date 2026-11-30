import React, { useEffect, useState } from 'react';
import { getRedirectResult, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { isGitHubPagesHost, isStaticLocalMode, setStaticLocalMode } from '../config/appConfig.ts';
import emblemImg from '../assets/images/daily_studio_emblem_1796024923387.jpg';
import { ArrowRight, BookOpen, Feather, MessageCircle, Sparkles, Sun } from 'lucide-react';

interface AuthScreenProps {
  onEnterLocalMode: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onEnterLocalMode }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isGhPages = isGitHubPagesHost();
  const staticRecommended = isGhPages || isStaticLocalMode();

  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      const code = (err as { code?: string })?.code || '';
      if (code && code !== 'auth/no-auth-event') {
        setError(`Помилка входу (${code}). Спробуй ще раз або увійди в автономний простір.`);
      }
    });
  }, []);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      setStaticLocalMode(false);
      window.localStorage.removeItem('rytm_dnya_local_auth');
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, googleAuthProvider);
          return;
        } catch {
          setError('Браузер заблокував спливаюче вікно входу Google. Дозволь pop-up вікна для цього сайту або увійди в автономний простір.');
        }
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Вікно входу було закрито до завершення авторизації.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Цей домен не додано до дозволених у Firebase Auth. Скористайся автономним простором або перевір налаштування домену.');
      } else {
        const message = err instanceof Error ? err.message : 'Не вдалося увійти';
        setError(`${message}. Ти також можеш увійти в автономний простір.`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEnterLocal = () => {
    setStaticLocalMode(true);
    window.localStorage.setItem('rytm_dnya_local_auth', 'true');
    onEnterLocalMode();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-10">
          <div>
            <div className="flex items-center gap-4">
              <img
                src={emblemImg}
                alt="Ритм Дня"
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
              />
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  Ритм Дня
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Особистий простір · B2 → C1
                </p>
              </div>
            </div>

            <h2 className="mt-8 text-2xl sm:text-3xl font-semibold leading-snug text-slate-900 dark:text-slate-50 text-balance">
              Англійська B2→C1, йога, дебати, «Щось нове», сценаристика.
            </h2>

            <p className="mt-4 text-base leading-relaxed text-slate-300">
              Нові слова та повторення зі словника, англійська IPA-транскрипція, переклад тексту й питальних речень із поясненням помилок, вправи на фрази, 6 ігор зі слів і розбір щоденного фідбеку від репетитора.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {error}
              </p>
            )}

            {!isGhPages && (
              <button
                onClick={handleSignIn}
                disabled={loading}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
              >
                <span>{loading ? 'Вхід...' : 'Увійти через Google (з хмарною базою Firebase)'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <button
              onClick={handleEnterLocal}
              className={`w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl px-6 py-3 text-sm font-semibold transition-colors ${
                staticRecommended && isGhPages
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span>Увійти в автономний простір (локально)</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-1 gap-4">
          {[
            {
              icon: Sparkles,
              title: 'Англійська B2 → C1 · Слова дня й фідбек',
              desc: 'Нові слова й повторення зі словника, англійська IPA-транскрипція, переклад текстів і питань, фрази та розбір порад репетитора.',
            },
            {
              icon: MessageCircle,
              title: 'Дебати · 1 год + інсайти',
              desc: 'Фіксуй годину живого спілкування, сильні аргументи та нові формулювання.',
            },
            {
              icon: BookOpen,
              title: 'Щось нове · Нотатка дня',
              desc: 'Проста щоденна відмітка та коротка нотатка про те, що нового було сьогодні.',
            },
            {
              icon: Feather,
              title: 'Сценаристика · Розбір і ідеї',
              desc: 'Трекер 5+ сторінок на день, власні інсайти щодо фільмів та банк сюжетних ідей.',
            },
            {
              icon: Sun,
              title: 'Йога · Проста відмітка дня',
              desc: 'Без зайвих таймерів: один дотик «Пройшла сьогодні» і швидка нотатка.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex items-start gap-3.5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-emerald-700 dark:bg-slate-800 dark:text-emerald-400">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
