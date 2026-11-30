import React, { useEffect, useState } from 'react';
import { apiFetch, speakEnglishWord } from '../lib/api.ts';
import { ipaOrWordToUkrainianReading } from '../lib/phonetics.ts';
import type { SynonymItem, WordCategoryItem, WordItem } from '../types/app.ts';
import {
  AlertTriangle,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';

interface DictionaryViewProps {
  accent: 'US' | 'UK';
  onWordsChanged?: () => void;
}

interface PreviewResponse {
  duplicate: WordItem | null;
  preview: {
    enNormalized: string;
    spellingWarning: string | null;
    translationMatch: boolean;
    suggestedTranslationUk: string | null;
    ipa: string;
    readingUk?: string;
    audioUrl: string;
    isIpaAiGenerated: boolean;
    partOfSpeech: string;
    examples: Array<{ en: string; uk: string }>;
    collocations: string[];
    similarMistakes: string[];
    zipfScore: number;
    frequencyLabel: string;
    isNgsl: boolean;
    spokenUsage: string;
    isAiEstimated: boolean;
    register: string;
    dataSource: string;
    suggestedCategories: Array<{ name: string; type: 'тема' | 'тип' | 'рівень' | 'ситуація' }>;
    synonyms: SynonymItem[];
    antonyms?: string[];
  };
}

const TOPICS = [
  'дім', 'їжа', 'покупки', 'робота', 'подорожі', 'здоров’я',
  'емоції', 'стосунки', 'навчання', 'кіно та сценарії', 'йога',
];
const TYPES = ['слово', 'фразове дієслово', 'ідіома', 'сталий вираз', 'розмовна фраза'];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const SITUATIONS = ['привітання', 'прохання', 'згода й незгода', 'телефонна розмова'];
const STATUSES = ['нове', 'не знаю', 'вчу', 'вивчила', 'знаю'];
const REGISTERS = ['нейтральне', 'розмовне', 'офіційне', 'сленг', 'грубе', 'застаріле'];

export const DictionaryView: React.FC<DictionaryViewProps> = ({ accent, onWordsChanged }) => {
  const [wordsList, setWordsList] = useState<WordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('усі');
  const [topicFilter, setTopicFilter] = useState<string>('усі');
  const [selectedWord, setSelectedWord] = useState<WordItem | null>(null);

  // Add / Preview state
  const [showAddModal, setShowAddModal] = useState(false);
  const [enInput, setEnInput] = useState('');
  const [ukInput, setUkInput] = useState('');
  const [whereFound, setWhereFound] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewData, setPreviewData] = useState<PreviewResponse | null>(null);
  const [editIpa, setEditIpa] = useState('');
  const [editReadingUk, setEditReadingUk] = useState('');
  const [editPartOfSpeech, setEditPartOfSpeech] = useState('');
  const [editRegister, setEditRegister] = useState('нейтральне');
  const [editCats, setEditCats] = useState<Array<{ name: string; type: 'тема' | 'тип' | 'рівень' | 'ситуація' }>>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit existing word modal
  const [editingWord, setEditingWord] = useState<WordItem | null>(null);
  const [editWordEn, setEditWordEn] = useState('');
  const [editWordUk, setEditWordUk] = useState('');
  const [editWordIpa, setEditWordIpa] = useState('');
  const [editWordReadingUk, setEditWordReadingUk] = useState('');
  const [editWordStatus, setEditWordStatus] = useState('вчу');
  const [editWordRegister, setEditWordRegister] = useState('нейтральне');
  const [editWordAntonyms, setEditWordAntonyms] = useState('');

  // CSV Import modal
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const loadWords = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<WordItem[]>('/api/words');
      setWordsList(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWords();
  }, []);

  const handlePreview = async () => {
    if (!enInput.trim() || !ukInput.trim()) {
      setFormError('Заповніть обидва обов’язкові поля: «Англійською» та «Українською».');
      return;
    }
    setFormError(null);
    setPreviewLoading(true);
    try {
      const res = await apiFetch<PreviewResponse>('/api/words/preview', {
        method: 'POST',
        body: JSON.stringify({ en: enInput.trim(), uk: ukInput.trim() }),
      });
      setPreviewData(res);
      setEditIpa(res.preview.ipa || '');
      setEditReadingUk(
        res.preview.readingUk || ipaOrWordToUkrainianReading(enInput.trim(), res.preview.ipa)
      );
      setEditPartOfSpeech(res.preview.partOfSpeech || '');
      setEditRegister(res.preview.register || 'нейтральне');
      setEditCats(res.preview.suggestedCategories || []);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Помилка перевірки');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveWord = async (allowAppendMeaning = false) => {
    if (!enInput.trim() || !ukInput.trim()) return;
    setSaving(true);
    setFormError(null);
    try {
      const p = previewData?.preview;
      await apiFetch('/api/words', {
        method: 'POST',
        body: JSON.stringify({
          en: enInput.trim(),
          uk: ukInput.trim(),
          whereFound: whereFound.trim(),
          ipa: editIpa || p?.ipa || '',
          readingUk:
            editReadingUk ||
            p?.readingUk ||
            ipaOrWordToUkrainianReading(enInput.trim(), editIpa || p?.ipa || ''),
          audioUrl: p?.audioUrl || '',
          partOfSpeech: editPartOfSpeech || p?.partOfSpeech || '',
          examples: p?.examples || [],
          collocations: p?.collocations || [],
          similarMistakes: p?.similarMistakes || [],
          zipfScore: p?.zipfScore ?? null,
          frequencyLabel: p?.frequencyLabel || 'Інколи',
          isNgsl: p?.isNgsl || false,
          spokenUsage: p?.spokenUsage || 'інколи',
          isAiEstimated: p?.isAiEstimated || false,
          isIpaAiGenerated: p?.isIpaAiGenerated || false,
          register: editRegister,
          dataSource: p?.dataSource || 'manual',
          categories: editCats,
          synonyms: p?.synonyms || [],
          antonyms: p?.antonyms || [],
          allowAppendMeaning,
        }),
      });
      setShowAddModal(false);
      setEnInput('');
      setUkInput('');
      setWhereFound('');
      setEditReadingUk('');
      setPreviewData(null);
      await loadWords();
      onWordsChanged?.();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Не вдалося зберегти');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddSynonym = async (syn: SynonymItem) => {
    setActionFeedback(null);
    try {
      const prev = await apiFetch<PreviewResponse>('/api/words/preview', {
        method: 'POST',
        body: JSON.stringify({ en: syn.synonymEn, uk: syn.translationUk }),
      });
      await apiFetch('/api/words', {
        method: 'POST',
        body: JSON.stringify({
          en: syn.synonymEn,
          uk: syn.translationUk,
          whereFound: 'Додано із синонімів',
          ...prev.preview,
          categories: prev.preview.suggestedCategories,
        }),
      });
      setActionFeedback(`Слово «${syn.synonymEn}» додано до словника.`);
      await loadWords();
      onWordsChanged?.();
    } catch (err: unknown) {
      setActionFeedback(err instanceof Error ? err.message : 'Помилка додавання синоніма');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingWord) return;
    const parsedAntonyms = editWordAntonyms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await apiFetch(`/api/words/${editingWord.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        en: editWordEn,
        uk: editWordUk,
        ipa: editWordIpa,
        readingUk:
          editWordReadingUk.trim() || ipaOrWordToUkrainianReading(editWordEn, editWordIpa),
        status: editWordStatus,
        register: editWordRegister,
        antonymsJson: parsedAntonyms,
      }),
    });
    setEditingWord(null);
    await loadWords();
    onWordsChanged?.();
  };

  const handleDeleteWord = async (id: number) => {
    await apiFetch(`/api/words/${id}`, { method: 'DELETE' });
    if (selectedWord?.id === id) setSelectedWord(null);
    await loadWords();
    onWordsChanged?.();
  };

  const handleExportCsv = async () => {
    const { isStaticLocalMode, resolveApiUrl } = await import('../config/appConfig.ts');
    const { auth } = await import('../lib/firebase.ts');
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    if (!isStaticLocalMode() && token) {
      try {
        const r = await fetch(resolveApiUrl('/api/words/export-csv'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (r.ok) {
          const blob = await r.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'rytm-dnya-dictionary.csv';
          a.click();
          URL.revokeObjectURL(url);
          return;
        }
      } catch {
        // fallback to client CSV generation
      }
    }
    const header = 'en,uk,ipa,partOfSpeech,frequencyLabel,register,status,whereFound';
    const rows = wordsList.map((w) =>
      [w.en, w.uk, w.ipa || '', w.partOfSpeech || '', w.frequencyLabel, w.register, w.status, w.whereFound || '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rytm-dnya-dictionary.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async () => {
    setCsvFeedback(null);
    try {
      const res = await apiFetch<{ importedCount: number }>('/api/words/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csv: csvText }),
      });
      setCsvFeedback(`Імпортовано слів: ${res.importedCount}`);
      setCsvText('');
      await loadWords();
      onWordsChanged?.();
    } catch (err: unknown) {
      setCsvFeedback(err instanceof Error ? err.message : 'Помилка імпорту');
    }
  };

  const filtered = wordsList.filter((w) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      w.en.toLowerCase().includes(q) ||
      w.uk.toLowerCase().includes(q) ||
      (w.whereFound || '').toLowerCase().includes(q);
    const matchStatus =
      statusFilter === 'усі' ||
      (statusFilter === 'перевірити' ? w.needsReview : w.status === statusFilter);
    const matchTopic =
      topicFilter === 'усі' ||
      (w.categories || []).some((c) => c.name === topicFilter);
    return matchQuery && matchStatus && matchTopic;
  });

  const toggleCat = (name: string, type: 'тема' | 'тип' | 'рівень' | 'ситуація') => {
    const exists = editCats.some((c) => c.name === name && c.type === type);
    if (exists) {
      setEditCats(editCats.filter((c) => !(c.name === name && c.type === type)));
    } else {
      setEditCats([...editCats, { name, type }]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Словник
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              Усього слів: {wordsList.length} · Вимова за замовчуванням: {accent}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowAddModal(true)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Додати слово
            </button>
            <button
              onClick={handleExportCsv}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Експорт CSV
            </button>
            <button
              onClick={() => setShowCsvModal(true)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4" />
              Імпорт CSV
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук за словом, перекладом або контекстом..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            {['усі', ...STATUSES, 'перевірити'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="усі">Усі теми й категорії</option>
            {TOPICS.map((t) => (
              <option key={t} value={t}>
                Тема: {t}
              </option>
            ))}
            {TYPES.map((t) => (
              <option key={t} value={t}>
                Тип: {t}
              </option>
            ))}
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                Рівень: {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Word List + Word Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Завантаження словника...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Немає слів за вибраними фільтрами. Натисніть «Додати слово» або надішліть слово Telegram-боту.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((w) => (
                <li
                  key={w.id}
                  className={`flex items-center justify-between gap-2 px-5 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    selectedWord?.id === w.id ? 'bg-slate-50 dark:bg-slate-800/70' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedWord(w)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {w.en}
                      </span>
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        [{w.readingUk || ipaOrWordToUkrainianReading(w.en, w.ipa)}]
                      </span>
                      {w.ipa && (
                        <span className="font-mono-script text-xs text-slate-500 dark:text-slate-400">
                          {w.ipa}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-slate-600 dark:text-slate-300">
                      {w.uk}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {w.frequencyLabel} · {w.register} · стан: {w.status}
                      {w.needsReview ? ' · перевірити переклад' : ''}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => speakEnglishWord(w.en, accent, w.audioUrl)}
                    className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    aria-label={`Озвучити ${w.en}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Selected Word Full Card */}
        <div className="lg:col-span-6">
          {selectedWord ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                      {selectedWord.en}
                    </h2>
                    <button
                      onClick={() =>
                        speakEnglishWord(selectedWord.en, accent, selectedWord.audioUrl)
                      }
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      aria-label="Прослухати вимову"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    Як читати: [{selectedWord.readingUk || ipaOrWordToUkrainianReading(selectedWord.en, selectedWord.ipa)}]
                  </p>
                  <p className="mt-0.5 font-mono-script text-xs text-slate-500 dark:text-slate-400">
                    {selectedWord.ipa || 'IPA не вказано'}
                    {selectedWord.isIpaAiGenerated && ' (згенеровано, перевірте)'}
                    {selectedWord.partOfSpeech && ` · ${selectedWord.partOfSpeech}`}
                  </p>
                  <p className="mt-2 text-lg font-medium text-slate-900 dark:text-slate-100">
                    {selectedWord.uk}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setEditingWord(selectedWord);
                      setEditWordEn(selectedWord.en);
                      setEditWordUk(selectedWord.uk);
                      setEditWordIpa(selectedWord.ipa || '');
                      setEditWordReadingUk(
                        selectedWord.readingUk ||
                          ipaOrWordToUkrainianReading(selectedWord.en, selectedWord.ipa)
                      );
                      setEditWordStatus(selectedWord.status);
                      setEditWordRegister(selectedWord.register);
                      setEditWordAntonyms((selectedWord.antonymsJson || []).join(', '));
                    }}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    aria-label="Редагувати"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteWord(selectedWord.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    aria-label="Видалити"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Frequency & Register Metadata (clean unboxed text) */}
              <div className="border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300 space-y-1">
                <p>
                  Частотність: <strong className="text-slate-900 dark:text-slate-100">{selectedWord.frequencyLabel}</strong>
                  {selectedWord.zipfScore ? ` (Zipf ${selectedWord.zipfScore})` : ''}
                  {selectedWord.isAiEstimated && ' · орієнтовно'}
                  {selectedWord.isNgsl && ' · базове слово (NGSL 1.2)'}
                </p>
                <p>
                  У розмові: <strong className="text-slate-900 dark:text-slate-100">{selectedWord.spokenUsage}</strong> · Регістр:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{selectedWord.register}</strong> · Стан:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{selectedWord.status}</strong>
                </p>
                {selectedWord.whereFound && <p>Де зустріла: {selectedWord.whereFound}</p>}
                {selectedWord.categories && selectedWord.categories.length > 0 && (
                  <p>
                    Категорії:{' '}
                    {selectedWord.categories.map((c) => `${c.name} (${c.type})`).join(' · ')}
                  </p>
                )}
              </div>

              {/* Examples */}
              {selectedWord.examplesJson && selectedWord.examplesJson.length > 0 && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Приклади вживання
                  </h3>
                  <ul className="mt-2.5 space-y-2.5">
                    {selectedWord.examplesJson.map((ex, i) => (
                      <li key={i} className="text-sm">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{ex.en}</p>
                        <p className="text-slate-600 dark:text-slate-400">{ex.uk}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Collocations, Antonyms & Similar Mistakes */}
              {((selectedWord.collocationsJson?.length ?? 0) > 0 ||
                (selectedWord.antonymsJson?.length ?? 0) > 0 ||
                (selectedWord.similarMistakesJson?.length ?? 0) > 0) && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  {selectedWord.collocationsJson && selectedWord.collocationsJson.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Типові словосполучення
                      </h3>
                      <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                        {selectedWord.collocationsJson.join(' · ')}
                      </p>
                    </div>
                  )}
                  {selectedWord.antonymsJson && selectedWord.antonymsJson.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Антоніми
                      </h3>
                      <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                        {selectedWord.antonymsJson.join(' · ')}
                      </p>
                    </div>
                  )}
                  {selectedWord.similarMistakesJson && selectedWord.similarMistakesJson.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Схожі помилки / плутанина
                      </h3>
                      <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                        {selectedWord.similarMistakesJson.join(' · ')}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Synonyms Table */}
              {selectedWord.synonyms && selectedWord.synonyms.length > 0 && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Синоніми та відтінки значення
                  </h3>
                  <div className="mt-2.5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <th className="py-2 pr-3 font-medium">Синонім</th>
                          <th className="py-2 pr-3 font-medium">Переклад</th>
                          <th className="py-2 pr-3 font-medium">Як часто</th>
                          <th className="py-2 pr-3 font-medium">Коли вживати</th>
                          <th className="py-2 font-medium">Дія</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {selectedWord.synonyms.map((s, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                              {s.synonymEn}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                              {s.translationUk}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">
                              {s.frequencyLabel}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">
                              {s.nuanceUk}
                            </td>
                            <td className="py-2.5">
                              <button
                                onClick={() => handleQuickAddSynonym(s)}
                                className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                              >
                                + Вчити
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {actionFeedback && (
                    <p className="mt-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {actionFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Виберіть слово ліворуч, щоб побачити як читати англійську, IPA, частотність, приклади та синоніми.
            </div>
          )}
        </div>
      </div>

      {/* Add Word Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                Додати слово чи вираз
              </h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Англійською *
                </label>
                <input
                  type="text"
                  value={enInput}
                  onChange={(e) => setEnInput(e.target.value)}
                  placeholder="Напр.: figure out"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Українською *
                </label>
                <input
                  type="text"
                  value={ukInput}
                  onChange={(e) => setUkInput(e.target.value)}
                  placeholder="Напр.: розібратися, з’ясувати"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Де зустріла (за бажанням)
              </label>
              <input
                type="text"
                value={whereFound}
                onChange={(e) => setWhereFound(e.target.value)}
                placeholder="Книга, фільм, подкаст, розмова..."
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {formError && (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {formError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={handlePreview}
                disabled={previewLoading}
                className="min-h-[44px] rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-60"
              >
                {previewLoading ? 'Аналізую...' : 'Перевірити та заповнити автоматично'}
              </button>
              <button
                onClick={() => handleSaveWord(false)}
                disabled={saving}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Зберегти вручну одразу
              </button>
            </div>

            {previewData && (
              <div className="mt-6 space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
                {previewData.duplicate && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                    <p className="font-semibold flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Слово «{previewData.duplicate.en}» вже є у словнику ({previewData.duplicate.uk}).
                    </p>
                    <button
                      onClick={() => handleSaveWord(true)}
                      className="mt-2 min-h-[36px] rounded-lg bg-amber-700 px-3 py-1 text-xs font-medium text-white"
                    >
                      Додати як нове значення до наявного
                    </button>
                  </div>
                )}

                {previewData.preview.spellingWarning && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                    Правопис: {previewData.preview.spellingWarning} · Можливий варіант:{' '}
                    <button
                      onClick={() => setEnInput(previewData.preview.enNormalized)}
                      className="underline font-semibold"
                    >
                      {previewData.preview.enNormalized}
                    </button>
                  </div>
                )}

                {!previewData.preview.translationMatch &&
                  previewData.preview.suggestedTranslationUk && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                      Сумнівний переклад — пропонований варіант:{' '}
                      <strong>{previewData.preview.suggestedTranslationUk}</strong>{' '}
                      <button
                        onClick={() => setUkInput(previewData.preview.suggestedTranslationUk || ukInput)}
                        className="ml-2 underline font-semibold"
                      >
                        Прийняти варіант
                      </button>
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500">Як читати українською</label>
                    <input
                      type="text"
                      value={editReadingUk}
                      onChange={(e) => setEditReadingUk(e.target.value)}
                      placeholder="Напр.: рі-ЗІЛ-і-ент"
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-emerald-800 dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">
                      Транскрипція IPA {previewData.preview.isIpaAiGenerated ? '(згенеровано, перевірте)' : ''}
                    </label>
                    <input
                      type="text"
                      value={editIpa}
                      onChange={(e) => setEditIpa(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-script text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">Частина мови</label>
                    <input
                      type="text"
                      value={editPartOfSpeech}
                      onChange={(e) => setEditPartOfSpeech(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">Регістр</label>
                    <select
                      value={editRegister}
                      onChange={(e) => setEditRegister(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      {REGISTERS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Частотність: <strong>{previewData.preview.frequencyLabel}</strong> (Zipf{' '}
                  {previewData.preview.zipfScore}
                  {previewData.preview.isAiEstimated ? ', орієнтовно' : ''})
                  {previewData.preview.isNgsl ? ' · базове слово (NGSL 1.2)' : ''} · У розмові:{' '}
                  <strong>{previewData.preview.spokenUsage}</strong>
                </div>

                {/* Editable Categories */}
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    Категорії (можна виправити перед збереженням):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {TOPICS.map((t) => {
                      const active = editCats.some((c) => c.name === t && c.type === 'тема');
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleCat(t, 'тема')}
                          className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs transition-colors ${
                            active
                              ? 'bg-emerald-700 text-white'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                    {SITUATIONS.map((s) => {
                      const active = editCats.some((c) => c.name === s && c.type === 'ситуація');
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleCat(s, 'ситуація')}
                          className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs transition-colors ${
                            active
                              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => handleSaveWord(false)}
                  disabled={saving || Boolean(previewData.duplicate)}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {saving ? 'Збереження...' : 'Зберегти у словник'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Existing Word Modal */}
      {editingWord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
              Редагувати слово
            </h2>
            <div>
              <label className="text-xs text-slate-500">Англійською</label>
              <input
                value={editWordEn}
                onChange={(e) => setEditWordEn(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Українською</label>
              <input
                value={editWordUk}
                onChange={(e) => setEditWordUk(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Як читати українською</label>
              <input
                value={editWordReadingUk}
                onChange={(e) => setEditWordReadingUk(e.target.value)}
                placeholder="Напр.: рі-ЗІЛ-і-ент"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-emerald-800 dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500">IPA</label>
                <input
                  value={editWordIpa}
                  onChange={(e) => setEditWordIpa(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-script text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Стан</label>
                <select
                  value={editWordStatus}
                  onChange={(e) => setEditWordStatus(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-500">Регістр</label>
              <select
                value={editWordRegister}
                onChange={(e) => setEditWordRegister(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {REGISTERS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500">Антоніми (через кому)</label>
              <input
                value={editWordAntonyms}
                onChange={(e) => setEditWordAntonyms(e.target.value)}
                placeholder="Напр.: fragile, temporary"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleSaveEdit}
                className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 text-sm font-semibold text-white"
              >
                Зберегти
              </button>
              <button
                onClick={() => setEditingWord(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Імпорт зі списку CSV</h2>
              <button
                onClick={() => setShowCsvModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Формат: <code>en,uk,ipa,partOfSpeech,frequencyLabel,register,status,whereFound</code>
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={'resilient,стійкий,/rɪˈzɪliənt/,прикметник,Інколи,нейтральне,вчу,книга'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono-script text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            {csvFeedback && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{csvFeedback}</p>}
            <button
              onClick={handleImportCsv}
              className="w-full min-h-[44px] rounded-xl bg-emerald-700 text-sm font-semibold text-white"
            >
              Імпортувати
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
