import React, { useMemo, useState } from 'react';
import type { DashboardResponse, PersonalTaskItem } from '../types/app.ts';
import { apiFetch } from '../lib/api.ts';
import { QuickNoteModal, QuickTaskModal, type TaskTrack } from './QuickAddModals.tsx';
import type { EnglishTab } from './EnglishWorkspace.tsx';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Feather,
  Languages,
  MessageCircle,
  Plus,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  TrendingUp,
} from 'lucide-react';

interface TodayViewProps {
  dashboard: DashboardResponse;
  onOpenTrack: (
    track: 'english' | 'debates' | 'self_dev' | 'screenwriting' | 'progress' | 'notes',
    englishTab?: EnglishTab
  ) => void;
  onRefresh: () => void;
}

const TRACK_LABELS: Record<string, string> = {
  general: 'Загальне',
  english: 'Англійська B2→C1',
  yoga: 'Йога',
  debates: 'Дебати',
  self_dev: 'Щось нове',
  screenwriting: 'Сценаристика',
};

export const TodayView: React.FC<TodayViewProps> = ({
  dashboard,
  onOpenTrack,
  onRefresh,
}) => {
  const [minimalLoading, setMinimalLoading] = useState(false);
  const [yogaLoading, setYogaLoading] = useState(false);
  const [selfDevLoading, setSelfDevLoading] = useState(false);
  const [minimalMessage, setMinimalMessage] = useState<string | null>(null);

  // Quick Modals
  const [taskModalTrack, setTaskModalTrack] = useState<TaskTrack | null>(null);
  const [noteModalTrack, setNoteModalTrack] = useState<TaskTrack | null>(null);

  // Tasks by Day Filter
  const [taskFilterMode, setTaskFilterMode] = useState<'date' | 'all_open'>('date');
  const [selectedDate, setSelectedDate] = useState(dashboard.today);

  const tomorrowDate = useMemo(() => {
    const d = new Date(`${dashboard.today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }, [dashboard.today]);

  const plan = dashboard.todayPlan;
  const completedCount = [
    plan.yogaDone,
    plan.englishDone,
    plan.debatesDone,
    plan.selfDevDone,
    plan.scriptDone,
  ].filter(Boolean).length;

  const nextUnfinishedTrack = (): 'english' | 'debates' | 'self_dev' | 'screenwriting' => {
    if (!plan.englishDone) return 'english';
    if (!plan.debatesDone) return 'debates';
    if (!plan.selfDevDone) return 'self_dev';
    if (!plan.scriptDone) return 'screenwriting';
    return 'english';
  };

  const formatKyivDate = (isoDate: string) => {
    try {
      const d = new Date(`${isoDate}T12:00:00Z`);
      return new Intl.DateTimeFormat('uk-UA', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(d);
    } catch {
      return isoDate;
    }
  };

  const formatDeadline = (deadlineAt: string) => {
    if (!deadlineAt) return 'Без часу';
    const [datePart, timePart] = deadlineAt.split('T');
    if (!datePart) return deadlineAt;
    const [, mm, dd] = datePart.split('-');
    return `${dd}.${mm} ${timePart ? timePart.slice(0, 5) : ''}`.trim();
  };

  const isDeadlineOverdue = (task: PersonalTaskItem) => {
    if (task.completed || !task.deadlineAt) return false;
    const nowLocal = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .format(new Date())
      .replace(' ', 'T');
    return task.deadlineAt < nowLocal;
  };

  const handleToggleYoga = async () => {
    setYogaLoading(true);
    try {
      await apiFetch('/api/yoga/toggle', {
        method: 'POST',
        body: JSON.stringify({ done: !plan.yogaDone }),
      });
      onRefresh();
    } finally {
      setYogaLoading(false);
    }
  };

  const handleToggleSelfDev = async () => {
    setSelfDevLoading(true);
    try {
      await apiFetch('/api/self-dev/toggle', {
        method: 'POST',
        body: JSON.stringify({ done: !plan.selfDevDone }),
      });
      onRefresh();
    } finally {
      setSelfDevLoading(false);
    }
  };

  const handleMinimalDay = async () => {
    setMinimalLoading(true);
    setMinimalMessage(null);
    try {
      await apiFetch('/api/daily/minimal-day', { method: 'POST' });
      setMinimalMessage(
        'Мінімальний день активовано: усі щоденні напрями збережено на сьогодні.'
      );
      onRefresh();
    } catch (err: unknown) {
      setMinimalMessage(err instanceof Error ? err.message : 'Помилка');
    } finally {
      setMinimalLoading(false);
    }
  };

  const handleToggleTask = async (task: PersonalTaskItem) => {
    await apiFetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !task.completed }),
    });
    onRefresh();
  };

  const handleDeleteTask = async (taskId: number) => {
    await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    onRefresh();
  };

  const visibleTasks = useMemo(() => {
    const all = dashboard.tasks || [];
    if (taskFilterMode === 'all_open') {
      return [...all]
        .filter((t) => !t.completed)
        .sort((a, b) => a.deadlineAt.localeCompare(b.deadlineAt));
    }
    return [...all]
      .filter((t) => t.scheduledDate === selectedDate)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.deadlineAt.localeCompare(b.deadlineAt);
      });
  }, [dashboard.tasks, taskFilterMode, selectedDate]);

  const schedule = dashboard.user.scheduleJson || [];
  const nextTrack = nextUnfinishedTrack();
  const nextTrackNames: Record<string, string> = {
    english: 'Англійська B2→C1',
    debates: 'Дебати',
    self_dev: 'Щось нове',
    screenwriting: 'Сценаристика',
  };

  return (
    <div className="space-y-6">
      {/* Top Today Header Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium capitalize text-slate-500 dark:text-slate-400">
              {formatKyivDate(dashboard.today)}
              {plan.isMinimalDay && ' · Мінімальний день'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
              Виконано {completedCount} з 5
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {dashboard.adaptive.messageUk}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onOpenTrack(nextTrack)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <span>
                {completedCount === 5
                  ? 'Повторити матеріал'
                  : `Продовжити · ${nextTrackNames[nextTrack]}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              onClick={() => setTaskModalTrack('general')}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Завдання
            </button>

            <button
              onClick={() => setNoteModalTrack('general')}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <StickyNote className="h-4 w-4" />
              Нотатка
            </button>

            {!plan.isMinimalDay && completedCount < 5 && (
              <button
                onClick={handleMinimalDay}
                disabled={minimalLoading}
                className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {minimalLoading ? 'Збереження...' : 'Мінімальний день'}
              </button>
            )}
          </div>
        </div>

        {minimalMessage && (
          <p className="mt-4 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 pt-3 dark:border-slate-800">
            {minimalMessage}
          </p>
        )}

        {/* Daily Schedule Strip */}
        {schedule.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {schedule.map((item) => {
              const trackDone =
                (item.track === 'yoga' && plan.yogaDone) ||
                (item.track === 'english' && plan.englishDone) ||
                (item.track === 'debates' && plan.debatesDone) ||
                ((item.track === 'self_dev' || item.track === 'reading') && plan.selfDevDone) ||
                (item.track === 'screenwriting' && plan.scriptDone);

              const handleScheduleClick = () => {
                if (item.track === 'yoga') {
                  handleToggleYoga();
                  return;
                }
                if (item.track === 'reading' || item.track === 'self_dev') {
                  onOpenTrack('self_dev');
                  return;
                }
                if (
                  item.track === 'english' ||
                  item.track === 'debates' ||
                  item.track === 'screenwriting'
                ) {
                  onOpenTrack(item.track);
                }
              };

              return (
                <button
                  key={item.id}
                  onClick={handleScheduleClick}
                  className="min-h-[48px] flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-slate-800/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.time}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.duration}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                      {item.title}
                    </p>
                  </div>
                  {trackDone ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-300 dark:text-slate-700" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal Tasks by Day & Mandatory Deadlines */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Мої завдання за днями та дедлайни
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Плануй будь-яку дату — кожне завдання має дедлайн і приходить у Telegram-нагадуваннях.
              </p>
            </div>
          </div>

          <button
            onClick={() => setTaskModalTrack('general')}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Додати завдання з дедлайном
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setTaskFilterMode('date');
              setSelectedDate(dashboard.today);
            }}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition-colors ${
              taskFilterMode === 'date' && selectedDate === dashboard.today
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Сьогодні ({dashboard.today.slice(5)})
          </button>
          <button
            onClick={() => {
              setTaskFilterMode('date');
              setSelectedDate(tomorrowDate);
            }}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition-colors ${
              taskFilterMode === 'date' && selectedDate === tomorrowDate
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Завтра ({tomorrowDate.slice(5)})
          </button>
          <button
            onClick={() => setTaskFilterMode('all_open')}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition-colors ${
              taskFilterMode === 'all_open'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Усі активні ({(dashboard.tasks || []).filter((t) => !t.completed).length})
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setTaskFilterMode('date');
            }}
            aria-label="Вибрати дату завдань"
            className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        {visibleTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            На вибрану дату завдань поки немає. Натисни «+ Додати завдання з дедлайном» або надішли боту команду{' '}
            <code>/add {selectedDate} | Завдання | {selectedDate} 20:00</code>.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleTasks.map((task) => {
              const overdue = isDeadlineOverdue(task);
              return (
                <li
                  key={task.id}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      onClick={() => handleToggleTask(task)}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        task.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-950'
                      }`}
                      aria-label={task.completed ? 'Позначити невиконаним' : 'Позначити виконаним'}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">
                          {TRACK_LABELS[task.track] || task.track} · дата: {task.scheduledDate}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            overdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : task.completed
                                ? 'text-slate-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {overdue && <AlertTriangle className="h-3 w-3" />}
                          Дедлайн: {formatDeadline(task.deadlineAt)}
                        </span>
                      </div>
                      {task.note && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                          {task.note}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteTask(task.id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600"
                    aria-label="Видалити завдання"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Primary Track Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Card 1: Йога (One-tap daily check-in, NO timer or workspace) */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Sun className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Йога</h2>
              </div>
              <span
                className={`text-xs font-semibold ${
                  plan.yogaDone
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {plan.yogaDone ? 'Пройшла' : 'Не пройшла'}
              </span>
            </div>

            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Проста щоденна відмітка без зайвих таймерів: зафіксуй, чи відбулася практика сьогодні.
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Серія: {dashboard.streaks.yoga} дн.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              onClick={handleToggleYoga}
              disabled={yogaLoading}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                plan.yogaDone
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200'
              }`}
            >
              {plan.yogaDone ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Пройшла сьогодні ✓ (натисни, щоб зняти)
                </>
              ) : (
                <>
                  <Circle className="h-4 w-4" />
                  Позначити: я пройшла йогу сьогодні
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTaskModalTrack('yoga')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Завдання
              </button>
              <button
                onClick={() => setNoteModalTrack('yoga')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <StickyNote className="h-3.5 w-3.5" />
                Нотатка
              </button>
            </div>
          </div>
        </article>

        {/* Card 2: Англійська B2 -> C1 (Нові слова + повторення + вправи + репетитор) */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Languages className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Англійська B2 → C1
                </h2>
              </div>
              <span
                className={`text-xs font-semibold ${
                  plan.englishDone
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {plan.englishDone ? 'Виконано' : 'У плані'}
              </span>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-medium text-slate-900 dark:text-slate-100">
                {dashboard.latestTutorFeedback
                  ? `Наступний фокус (репетитор): ${dashboard.latestTutorFeedback.nextLessonTopicUk}`
                  : `Тиждень ${dashboard.currentLesson?.orderNum}: ${dashboard.currentLesson?.topicUk}`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Нові слова: {dashboard.newWordsCount} · Повторення зі словника: {dashboard.reviewWordsCount} · Фрази: {dashboard.phrasesCount}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Транскрипція «як читати», переклад тексту й питань, вправи зі слів і фраз
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              onClick={() => onOpenTrack('english', 'daily')}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Відкрити слова дня і вправи
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onOpenTrack('english', 'words_practice')}
                className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                5 ігор зі слів
              </button>
              <button
                onClick={() => onOpenTrack('english', 'translation')}
                className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Текст і питання
              </button>
              <button
                onClick={() => onOpenTrack('english', 'phrases')}
                className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Фрази й вирази
              </button>
              <button
                onClick={() => onOpenTrack('english', 'tutor_feedback')}
                className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Фідбек репетитора
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTaskModalTrack('english')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Завдання
              </button>
              <button
                onClick={() => setNoteModalTrack('english')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <StickyNote className="h-3.5 w-3.5" />
                Нотатка
              </button>
            </div>
          </div>
        </article>

        {/* Card 3: Дебати (1 год спілкування + інсайти) */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MessageCircle className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Дебати · 1 год
                </h2>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  plan.debatesDone
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {dashboard.todayDebatesMinutes} / 60 хв
              </span>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-medium text-slate-900 dark:text-slate-100">
                Жива практика аргументації англійською або українською
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Сесій сьогодні: {dashboard.todayDebatesCount} · Серія: {dashboard.streaks.debates} дн.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              onClick={() => onOpenTrack('debates')}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Записати годину й інсайти
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTaskModalTrack('debates')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Завдання
              </button>
              <button
                onClick={() => setNoteModalTrack('debates')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <StickyNote className="h-3.5 w-3.5" />
                Нотатка
              </button>
            </div>
          </div>
        </article>

        {/* Card 4: Щось нове (проста відмітка + нотатка) */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Щось нове
                </h2>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  plan.selfDevDone
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {plan.selfDevDone ? 'Виконано' : 'У плані'}
                {dashboard.todaySelfDevCount > 0 ? ` · ${dashboard.todaySelfDevCount}` : ''}
              </span>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">
                Щоденна відмітка та проста нотатка про щось нове за день.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Серія: {dashboard.streaks.selfDev} дн.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              onClick={handleToggleSelfDev}
              disabled={selfDevLoading}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                plan.selfDevDone
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200'
              }`}
            >
              {plan.selfDevDone ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Виконано сьогодні ✓ (зняти)
                </>
              ) : (
                <>
                  <Circle className="h-4 w-4" />
                  Позначити: сьогодні було щось нове
                </>
              )}
            </button>
            <button
              onClick={() => onOpenTrack('self_dev')}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Нотатка
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTaskModalTrack('self_dev')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Завдання
              </button>
              <button
                onClick={() => setNoteModalTrack('self_dev')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <StickyNote className="h-3.5 w-3.5" />
                Швидка нотатка
              </button>
            </div>
          </div>
        </article>

        {/* Card 5: Сценаристика (Приклади аналізу відомих сценаріїв) */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Feather className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Сценаристика
                </h2>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  plan.scriptDone
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {plan.scriptDone ? 'Розібрано сьогодні' : `${dashboard.screenplayCount} фільмів`}
              </span>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-medium text-slate-900 dark:text-slate-100">
                Приклади аналізу відомих сценаріїв
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Parasite, Whiplash, The Social Network, Anatomy of a Fall, Past Lives — що саме там побачити.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              onClick={() => onOpenTrack('screenwriting')}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Відкрити розбір сценаріїв
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTaskModalTrack('screenwriting')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Завдання
              </button>
              <button
                onClick={() => setNoteModalTrack('screenwriting')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <StickyNote className="h-3.5 w-3.5" />
                Нотатка
              </button>
            </div>
          </div>
        </article>

        {/* Card 6: Прогрес і навички */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Прогрес і серії
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {dashboard.accuracy7d}% точність
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 tabular-nums text-xs">
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950/60">
                <span className="text-slate-500">Англійська</span>
                <p className="mt-0.5 text-base font-bold">{dashboard.streaks.english} дн.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950/60">
                <span className="text-slate-500">Йога</span>
                <p className="mt-0.5 text-base font-bold">{dashboard.streaks.yoga} дн.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950/60">
                <span className="text-slate-500">Дебати</span>
                <p className="mt-0.5 text-base font-bold">{dashboard.streaks.debates} дн.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950/60">
                <span className="text-slate-500">Щось нове / Сцен.</span>
                <p className="mt-0.5 text-base font-bold">
                  {dashboard.streaks.selfDev} / {dashboard.streaks.screenwriting} дн.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button
              onClick={() => onOpenTrack('progress')}
              className="min-h-[44px] text-sm font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Графіки й огляд →
            </button>
            <button
              onClick={() => onOpenTrack('notes')}
              className="min-h-[44px] text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Усі нотатки
            </button>
          </div>
        </article>
      </section>

      {taskModalTrack && (
        <QuickTaskModal
          defaultDate={selectedDate}
          defaultTrack={taskModalTrack}
          onClose={() => setTaskModalTrack(null)}
          onSaved={onRefresh}
        />
      )}

      {noteModalTrack && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack={noteModalTrack}
          onClose={() => setNoteModalTrack(null)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
