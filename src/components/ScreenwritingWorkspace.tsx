import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import type { DashboardResponse, ScreenplayAnalysisNoteItem } from '../types/app.ts';
import type { ScreenplayBreakdown } from '../data/curriculumData.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import screenwritingDeskImg from '../assets/images/screenwriting_desk_scene_1796024926844.jpg';
import { ArrowLeft, CheckCircle2, Eye, FileText, Film, Plus, Trash2 } from 'lucide-react';

interface ScreenwritingWorkspaceProps {
  dashboard: DashboardResponse;
  onBack: () => void;
  onRefresh: () => void;
}

interface ScreenwritingResponse {
  breakdowns: ScreenplayBreakdown[];
  analysisNotes: ScreenplayAnalysisNoteItem[];
}

export const ScreenwritingWorkspace: React.FC<ScreenwritingWorkspaceProps> = ({
  dashboard,
  onBack,
  onRefresh,
}) => {
  const [data, setData] = useState<ScreenwritingResponse | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [customFilm, setCustomFilm] = useState('');
  const [observations, setObservations] = useState('');
  const [keyTakeaway, setKeyTakeaway] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const loadData = async () => {
    const res = await apiFetch<ScreenwritingResponse>('/api/screenwriting');
    setData(res);
    if (res.breakdowns[0] && !customFilm) {
      setCustomFilm(res.breakdowns[0].filmTitle);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Завантаження розборів сценаріїв...
      </div>
    );
  }

  const activeFilm = data.breakdowns[selectedIdx] || data.breakdowns[0];

  const handleSaveObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetFilm = customFilm.trim() || activeFilm.filmTitle;
    if (!observations.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch('/api/screenwriting/analysis-note', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          filmTitle: targetFilm,
          observations: observations.trim(),
          keyTakeaway: keyTakeaway.trim() || null,
        }),
      });
      setObservations('');
      setKeyTakeaway('');
      setFeedback('Спостереження збережено й додано в Нотатки!');
      await loadData();
      onRefresh();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Помилка збереження');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (id: number) => {
    await apiFetch(`/api/screenwriting/analysis-note/${id}`, { method: 'DELETE' });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Назад"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
              Сценаристика · Розбір відомих сценаріїв
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Приклади аналізу сильних сцен: що саме там побачити і як це працює
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTaskModal(true)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            Додати завдання
          </button>
          <button
            onClick={() => setShowNoteModal(true)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FileText className="h-4 w-4" />
            Нотатка
          </button>
        </div>
      </div>

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
        <img
          src={screenwritingDeskImg}
          alt="Розбір сценаріїв"
          referrerPolicy="no-referrer"
          className="h-40 sm:h-48 w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex flex-col justify-end p-5 sm:p-7">
          <p className="text-xs text-emerald-200">
            Аналіз драматургії · Відомі фільми та ключові сцени
          </p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold text-white">
            Вчимося бачити структуру, підтекст і повороти у майстрів
          </h2>
        </div>
      </div>

      {/* Film Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {data.breakdowns.map((film, idx) => (
          <button
            key={film.id}
            onClick={() => {
              setSelectedIdx(idx);
              setCustomFilm(film.filmTitle);
            }}
            className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
              selectedIdx === idx
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            {film.filmTitle}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Detailed Breakdown of Famous Screenplay */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {activeFilm.year} · {activeFilm.writerDirector}
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-50">
                {activeFilm.filmTitle}: {activeFilm.sceneTitleUk}
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                Принцип: {activeFilm.focusPrincipleUk}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {activeFilm.sceneExcerptEn}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Eye className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Що саме тут побачити (покроково)
              </h3>
              <div className="space-y-2.5">
                {activeFilm.whatToWatchFor.map((point) => (
                  <div
                    key={point.aspectUk}
                    className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950/60"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {point.aspectUk}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {point.detailUk}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-2">
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                Висновок розбору
              </p>
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {activeFilm.sceneAnalysisUk}
              </p>
            </div>

            <div className="space-y-1.5 pt-2">
              <p className="text-xs font-semibold text-slate-500">Запитання для твого перегляду:</p>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                {activeFilm.selfCheckQuestionsUk.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: User's Own Observations & Saved Breakdown Notes */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleSaveObservation}
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <h3 className="text-base font-bold">Твої спостереження до фільму / сцени</h3>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Фільм або серіал</label>
              <input
                value={customFilm}
                onChange={(e) => setCustomFilm(e.target.value)}
                placeholder="Напр.: Паразити або власний обраний фільм"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Що ти помітила у сцені? (структура, підтекст, дія, звук) *
              </label>
              <textarea
                rows={4}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Опиши, де змінюється баланс сил, що працює без слів або як побудовано поворот..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Головний прийом, який забираєш собі (за бажанням)
              </label>
              <input
                value={keyTakeaway}
                onChange={(e) => setKeyTakeaway(e.target.value)}
                placeholder="Напр.: Почати сцену в м’якому тоні, щоб контраст різкіше вдарив"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {feedback && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{feedback}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Збереження...' : 'Зберегти розбір і зарахувати день'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h3 className="text-sm font-bold">Мої попередні розбори ({data.analysisNotes.length})</h3>
            {data.analysisNotes.length === 0 ? (
              <p className="text-xs text-slate-500">
                Запиши перші спостереження, щоб зібрати власну бібліотеку сценарних прийомів.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.analysisNotes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {n.date} · {n.filmTitle}
                        </p>
                        <p className="mt-1 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {n.observations}
                        </p>
                        {n.keyTakeaway && (
                          <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                            Прийом: {n.keyTakeaway}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteNote(n.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Видалити"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="screenwriting"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="screenwriting"
          defaultTitle={`Сценарій: ${activeFilm.filmTitle}`}
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
