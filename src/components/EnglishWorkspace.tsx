import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch, speakEnglishWord } from '../lib/api.ts';
import { APP_CONFIG } from '../config/appConfig.ts';
import { WEEKLY_B2_C1_LESSONS } from '../data/curriculumData.ts';
import { ipaOrWordToUkrainianReading } from '../lib/phonetics.ts';
import type {
  DailyEnglishPack,
  DashboardResponse,
  LessonItem,
  PhraseDrillItem,
  QuestionDrillItem,
  SingleTranslationCheckResult,
  TutorFeedbackItem,
  WordItem,
} from '../types/app.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Brain,
  CheckCircle2,
  FileText,
  HelpCircle,
  Layers,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';

interface EnglishWorkspaceProps {
  dashboard: DashboardResponse;
  initialLessonId?: number | null;
  initialTab?: EnglishTab;
  onBack: () => void;
  onRefresh: () => void;
}

export type EnglishTab =
  | 'daily'
  | 'words_practice'
  | 'translation'
  | 'phrases'
  | 'weekly'
  | 'tutor_feedback'
  | 'mistakes';

type WordExerciseMode = 'flipcards' | 'fill_blank' | 'match_pairs' | 'synonyms' | 'antonyms';
type PoolScope = 'both' | 'new' | 'review';

interface DueCard {
  word: WordItem;
  card: {
    due: string;
    scheduledDays: number;
    reps: number;
    lapses: number;
  };
}

interface SentenceCheckItem {
  status: 'green' | 'blue' | 'yellow' | 'red';
  original: string;
  correction: string;
  explanation_uk: string;
  rule: string;
  alternatives: string[];
}

interface MistakeItem {
  id: number;
  originalText: string;
  userFragment: string;
  correction: string;
  explanationUk: string;
  ruleUk: string;
  resolved: boolean;
  createdAt: string;
}

// Read-only C1 practice preview ONLY when the user has not yet added personal words (never saved to DB)
const READONLY_PRACTICE_SAMPLE: WordItem[] = [
  {
    id: -1,
    en: 'eloquent',
    uk: 'красномовний, виразний',
    whereFound: 'Демо-приклад (не збережено у словник)',
    ipa: '/ˈeləkwənt/',
    readingUk: 'Е-ло-квент',
    audioUrl: null,
    partOfSpeech: 'прикметник',
    examplesJson: [
      {
        en: 'Her eloquent rebuttal shifted the mood of the entire debate.',
        uk: 'Її красномовне спростування змінило настрій усієї дискусії.',
      },
    ],
    collocationsJson: ['eloquent speech', 'eloquent silence'],
    antonymsJson: ['inarticulate', 'tongue-tied', 'halting'],
    similarMistakesJson: [],
    zipfScore: 4.1,
    frequencyLabel: 'Інколи',
    isNgsl: false,
    spokenUsage: 'інколи',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'офіційне',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'articulate', translationUk: 'чіткий, виразний', frequencyLabel: 'Інколи', nuanceUk: 'чітка логіка мови' },
    ],
  },
  {
    id: -2,
    en: 'ambiguous',
    uk: 'неоднозначний, двозначний',
    whereFound: 'Демо-приклад (не збережено у словник)',
    ipa: '/æmˈbɪɡjuəs/',
    readingUk: 'ем-БІҐ-ю-ес',
    audioUrl: null,
    partOfSpeech: 'прикметник',
    examplesJson: [
      {
        en: 'The ending remains deliberately ambiguous so the viewer draws their own conclusion.',
        uk: 'Фінал залишається навмисно неоднозначним, щоб глядач зробив власний висновок.',
      },
    ],
    collocationsJson: ['remain ambiguous', 'ambiguous remark'],
    antonymsJson: ['unambiguous', 'explicit', 'clear-cut'],
    similarMistakesJson: [],
    zipfScore: 4.2,
    frequencyLabel: 'Інколи',
    isNgsl: false,
    spokenUsage: 'інколи',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'нейтральне',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'equivocal', translationUk: 'ухильний, двозначний', frequencyLabel: 'Рідко', nuanceUk: 'книжний відтінок' },
    ],
  },
  {
    id: -3,
    en: 'resilient',
    uk: 'стійкий, здатний швидко відновлюватися',
    whereFound: 'Демо-приклад (не збережено у словник)',
    ipa: '/rɪˈzɪliənt/',
    readingUk: 'рі-ЗІЛ-і-ент',
    audioUrl: null,
    partOfSpeech: 'прикметник',
    examplesJson: [
      {
        en: 'Consistent small habits build a far more resilient routine than bursts of intensity.',
        uk: 'Послідовні невеликі звички формують значно стійкіший ритм, ніж спалахи інтенсивності.',
      },
    ],
    collocationsJson: ['resilient mindset', 'remarkably resilient'],
    antonymsJson: ['fragile', 'vulnerable', 'brittle'],
    similarMistakesJson: [],
    zipfScore: 4.3,
    frequencyLabel: 'Інколи',
    isNgsl: false,
    spokenUsage: 'щодня',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'нейтральне',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'hardy', translationUk: 'витривалий', frequencyLabel: 'Інколи', nuanceUk: 'фізична або психологічна витривалість' },
    ],
  },
  {
    id: -4,
    en: 'meticulous',
    uk: 'прискіпливий до деталей, скрупульозний',
    whereFound: 'Демо-приклад (не збережено у словник)',
    ipa: '/məˈtɪkjələs/',
    readingUk: 'ме-ТІК-ю-лес',
    audioUrl: null,
    partOfSpeech: 'прикметник',
    examplesJson: [
      {
        en: 'The profile praises her meticulous attention to fabric and silhouette.',
        uk: 'Профіль відзначає її скрупульозну увагу до тканини й силуету.',
      },
    ],
    collocationsJson: ['meticulous research', 'meticulous planning'],
    antonymsJson: ['careless', 'sloppy', 'negligent'],
    similarMistakesJson: [],
    zipfScore: 3.9,
    frequencyLabel: 'Інколи',
    isNgsl: false,
    spokenUsage: 'інколи',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'нейтральне',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'scrupulous', translationUk: 'сумлінний, ретельний', frequencyLabel: 'Рідко', nuanceUk: 'високий стандарт точності' },
    ],
  },
];

const FALLBACK_DISTRACTORS_SYN = ['arbitrary', 'superficial', 'redundant', 'transient', 'tentative', 'pragmatic'];
const FALLBACK_DISTRACTORS_ANT = ['indifferent', 'abrupt', 'complacent', 'superficial', 'chaotic', 'vague'];

export const EnglishWorkspace: React.FC<EnglishWorkspaceProps> = ({
  dashboard,
  initialLessonId,
  initialTab = 'daily',
  onBack,
  onRefresh,
}) => {
  const [tab, setTab] = useState<EnglishTab>(initialTab);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [manualAddMsg, setManualAddMsg] = useState<string | null>(null);

  // Daily Pack (New words + Review words + Phrases + Tutor Feedbacks)
  const [dailyPack, setDailyPack] = useState<DailyEnglishPack | null>(null);
  const [userWords, setUserWords] = useState<WordItem[]>([]);
  const [dueCards, setDueCards] = useState<DueCard[]>([]);
  const [lessonsList, setLessonsList] = useState<LessonItem[]>([]);
  const [mistakesList, setMistakesList] = useState<MistakeItem[]>([]);

  // Word Exercises (5 games + Pool filter)
  const [poolScope, setPoolScope] = useState<PoolScope>('both');
  const [exMode, setExMode] = useState<WordExerciseMode>('flipcards');
  const [useDemoSample, setUseDemoSample] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [exIdx, setExIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [exResult, setExResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [matchSelectedEn, setMatchSelectedEn] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [matchErrorId, setMatchErrorId] = useState<number | null>(null);

  // Translation: Passage UK->EN & Questions UK->EN
  const [transDirection, setTransDirection] = useState<'uk_to_en' | 'en_to_uk'>('uk_to_en');
  const [transTopic, setTransTopic] = useState('мікс часів, дебати та щось нове');
  const [sourceText, setSourceText] = useState('');
  const [passageMeta, setPassageMeta] = useState<{
    usedWords: string[];
    idealEn?: string;
    notesUk?: string;
  } | null>(null);
  const [showPassageIdeal, setShowPassageIdeal] = useState(false);
  const [userTranslation, setUserTranslation] = useState('');
  const [passageGenerating, setPassageGenerating] = useState(false);
  const [transChecking, setTransChecking] = useState(false);
  const [transResult, setTransResult] = useState<{
    overallSummaryUk: string;
    sentences: SentenceCheckItem[];
  } | null>(null);
  const [disagreeOpenIdx, setDisagreeOpenIdx] = useState<number | null>(null);
  const [disagreeReason, setDisagreeReason] = useState('');

  // Question Drills
  const [questionItems, setQuestionItems] = useState<QuestionDrillItem[]>([]);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});
  const [questionCheckingId, setQuestionCheckingId] = useState<string | null>(null);
  const [questionResults, setQuestionResults] = useState<Record<string, SingleTranslationCheckResult>>({});

  // Phrase Drills
  const [phraseItems, setPhraseItems] = useState<PhraseDrillItem[]>([]);
  const [phraseLoading, setPhraseLoading] = useState(false);
  const [phraseAnswers, setPhraseAnswers] = useState<Record<string, string>>({});
  const [phraseCheckingId, setPhraseCheckingId] = useState<string | null>(null);
  const [phraseResults, setPhraseResults] = useState<Record<string, SingleTranslationCheckResult>>({});

  // Weekly B2 -> C1 Topics
  const [selectedWeekOrder, setSelectedWeekOrder] = useState<number>(
    initialLessonId || dashboard.currentLesson?.orderNum || 1
  );
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [completingWeek, setCompletingWeek] = useState(false);
  const [weekFeedback, setWeekFeedback] = useState<string | null>(null);

  // Tutor Feedback Analyzer
  const [tutorInput, setTutorInput] = useState('');
  const [tutorAnalyzing, setTutorAnalyzing] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [tutorSubmitNotice, setTutorSubmitNotice] = useState<string | null>(null);
  const [tutorHistory, setTutorHistory] = useState<TutorFeedbackItem[]>([]);

  const loadWorkspaceData = async () => {
    try {
      const [pack, l, w, due, m, tf] = await Promise.all([
        apiFetch<DailyEnglishPack>('/api/english/daily-pack').catch(() => null),
        apiFetch<LessonItem[]>('/api/lessons'),
        apiFetch<WordItem[]>('/api/words'),
        apiFetch<DueCard[]>('/api/cards/due'),
        apiFetch<MistakeItem[]>('/api/mistakes').catch(() => []),
        apiFetch<TutorFeedbackItem[]>('/api/tutor-feedback').catch(() => []),
      ]);
      if (pack) setDailyPack(pack);
      setLessonsList(l);
      setUserWords(w);
      setDueCards(due);
      setMistakesList(m);
      setTutorHistory(tf);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, []);

  const newWordsList = dailyPack?.newWords || userWords.filter((w) => w.status === 'нове');
  const reviewWordsList = dailyPack?.reviewWords || userWords.filter((w) => w.status !== 'нове');

  // Auto-load initial questions or phrases when opening those tabs for convenience
  useEffect(() => {
    if (tab === 'translation' && questionItems.length === 0 && !questionLoading) {
      void handleGenerateQuestions();
    }
    if (tab === 'phrases' && phraseItems.length === 0 && !phraseLoading) {
      void handleGeneratePhrases();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const weeklyMeta =
    WEEKLY_B2_C1_LESSONS.find((w) => w.orderNum === selectedWeekOrder) || WEEKLY_B2_C1_LESSONS[0];
  const dbLesson = lessonsList.find((l) => l.orderNum === selectedWeekOrder);

  const handleManualAddWord = async (vocab: {
    en: string;
    uk: string;
    ipa?: string;
    readingUk?: string;
    partOfSpeech?: string;
    sourceLabel: string;
  }) => {
    setManualAddMsg(null);
    try {
      let enriched: Record<string, unknown> = {};
      try {
        const prev = await apiFetch<{ preview: Record<string, unknown> }>('/api/words/preview', {
          method: 'POST',
          body: JSON.stringify({ en: vocab.en, uk: vocab.uk }),
        });
        enriched = prev.preview || {};
      } catch {
        // proceed with manual fields
      }
      await apiFetch('/api/words', {
        method: 'POST',
        body: JSON.stringify({
          en: vocab.en,
          uk: vocab.uk,
          whereFound: vocab.sourceLabel,
          ipa: vocab.ipa || enriched.ipa || '',
          readingUk:
            vocab.readingUk ||
            (enriched.readingUk as string) ||
            ipaOrWordToUkrainianReading(vocab.en, vocab.ipa),
          partOfSpeech: vocab.partOfSpeech || enriched.partOfSpeech || '',
          ...enriched,
          categories: (enriched.suggestedCategories as unknown[]) || [{ name: 'B2–C1', type: 'рівень' }],
        }),
      });
      setManualAddMsg(`Додано до твого словника: «${vocab.en}» — ${vocab.uk}`);
      await loadWorkspaceData();
      onRefresh();
    } catch (err: unknown) {
      setManualAddMsg(err instanceof Error ? err.message : 'Слово вже у словнику або помилка');
    }
  };

  const handleCompleteWeek = async () => {
    setCompletingWeek(true);
    setWeekFeedback(null);
    try {
      const idToComplete = dbLesson?.id || weeklyMeta.orderNum;
      await apiFetch(`/api/lessons/${idToComplete}/complete`, {
        method: 'POST',
        body: JSON.stringify({ accuracy: 92 }),
      });
      setWeekFeedback('Тему тижня зараховано! День з англійської відмічено як виконаний.');
      await loadWorkspaceData();
      onRefresh();
    } catch (err: unknown) {
      setWeekFeedback(err instanceof Error ? err.message : 'Помилка збереження');
    } finally {
      setCompletingWeek(false);
    }
  };

  // Words pool for the 5 exercises filtered by scope (Нові / Повторення / Усі)
  const activeWordPool = useMemo(() => {
    if (useDemoSample && userWords.length === 0) return READONLY_PRACTICE_SAMPLE;
    if (poolScope === 'new') {
      return newWordsList.length > 0 ? newWordsList : userWords;
    }
    if (poolScope === 'review') {
      return reviewWordsList.length > 0 ? reviewWordsList : userWords;
    }
    return userWords;
  }, [userWords, newWordsList, reviewWordsList, poolScope, useDemoSample]);

  const flipDeck = useMemo(() => {
    if (useDemoSample && userWords.length === 0) {
      return READONLY_PRACTICE_SAMPLE.map((w) => ({
        word: w,
        card: { due: '', scheduledDays: 0, reps: 0, lapses: 0 },
      }));
    }
    if (poolScope === 'both' && dueCards.length > 0) return dueCards;
    return activeWordPool.map((w) => ({
      word: w,
      card: {
        due: w.card?.due || '',
        scheduledDays: w.card?.scheduledDays || 0,
        reps: w.card?.reps || 0,
        lapses: w.card?.lapses || 0,
      },
    }));
  }, [dueCards, activeWordPool, poolScope, useDemoSample, userWords.length]);

  const currentFlipCard = flipDeck[cardIndex] || null;
  const currentDrillWord = activeWordPool[exIdx % Math.max(1, activeWordPool.length)] || null;

  const getReadingUk = (w: WordItem) =>
    w.readingUk?.trim() || ipaOrWordToUkrainianReading(w.en, w.ipa);

  const handleFlipRate = async (rating: 1 | 2 | 3 | 4) => {
    if (!currentFlipCard) return;
    if (currentFlipCard.word.id > 0) {
      await apiFetch(`/api/cards/${currentFlipCard.word.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating }),
      });
      onRefresh();
    }
    setIsFlipped(false);
    if (cardIndex + 1 < flipDeck.length) {
      setCardIndex(cardIndex + 1);
    } else {
      setCardIndex(0);
      if (currentFlipCard.word.id > 0) await loadWorkspaceData();
    }
  };

  // Fill in the blank
  const blankQuestion = useMemo(() => {
    if (!currentDrillWord) return null;
    const rawEx = currentDrillWord.examplesJson?.[0]?.en || '';
    const regex = new RegExp(`\\b${currentDrillWord.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const sentenceWithBlank =
      rawEx && regex.test(rawEx)
        ? rawEx.replace(regex, '_____')
        : `У цьому контексті потрібне слово зі значенням «${currentDrillWord.uk}»: She chose "_____" to express the point clearly.`;

    const distractors = activeWordPool
      .filter((w) => w.id !== currentDrillWord.id)
      .map((w) => w.en)
      .slice(0, 3);
    while (distractors.length < 3) {
      const candidate = FALLBACK_DISTRACTORS_SYN[distractors.length % FALLBACK_DISTRACTORS_SYN.length];
      if (!distractors.includes(candidate) && candidate !== currentDrillWord.en) {
        distractors.push(candidate);
      }
    }
    const options = [currentDrillWord.en, ...distractors].sort((a, b) => a.localeCompare(b));
    return { sentenceWithBlank, correct: currentDrillWord.en, options };
  }, [currentDrillWord, activeWordPool]);

  const synonymQuestion = useMemo(() => {
    if (!currentDrillWord) return null;
    const syn = currentDrillWord.synonyms?.[0]?.synonymEn;
    if (!syn) return null;
    const distractors = FALLBACK_DISTRACTORS_SYN.filter(
      (d) => d.toLowerCase() !== syn.toLowerCase() && d.toLowerCase() !== currentDrillWord.en.toLowerCase()
    ).slice(0, 3);
    const options = [syn, ...distractors].sort((a, b) => a.localeCompare(b));
    return { correct: syn, nuance: currentDrillWord.synonyms?.[0]?.nuanceUk || '', options };
  }, [currentDrillWord]);

  const antonymQuestion = useMemo(() => {
    if (!currentDrillWord) return null;
    const ant = currentDrillWord.antonymsJson?.[0];
    if (!ant) return null;
    const distractors = FALLBACK_DISTRACTORS_ANT.filter(
      (d) => d.toLowerCase() !== ant.toLowerCase() && d.toLowerCase() !== currentDrillWord.en.toLowerCase()
    ).slice(0, 3);
    const options = [ant, ...distractors].sort((a, b) => a.localeCompare(b));
    return { correct: ant, options };
  }, [currentDrillWord]);

  const matchBatch = useMemo(() => activeWordPool.slice(0, 6), [activeWordPool]);
  const shuffledUkBatch = useMemo(
    () => [...matchBatch].sort((a, b) => a.uk.localeCompare(b.uk)),
    [matchBatch]
  );

  const handleOptionAnswer = async (
    picked: string,
    correct: string,
    type: 'fill_blank' | 'synonym' | 'antonym'
  ) => {
    if (!currentDrillWord) return;
    setSelectedOption(picked);
    const ok = picked.toLowerCase() === correct.toLowerCase();
    setExResult({
      ok,
      msg: ok
        ? `Точно! «${correct}» — правильна відповідь.`
        : `Не зовсім: правильна відповідь — «${correct}» (${currentDrillWord.uk}).`,
    });
    if (currentDrillWord.id > 0) {
      await apiFetch('/api/exercises/attempt', {
        method: 'POST',
        body: JSON.stringify({
          wordId: currentDrillWord.id,
          exerciseType: type,
          userAnswer: picked,
          isCorrect: ok,
        }),
      }).catch(() => {});
    }
  };

  const handleMatchUkTap = async (ukWord: WordItem) => {
    if (matchSelectedEn === null) return;
    if (matchSelectedEn === ukWord.id) {
      setMatchedIds((prev) => [...prev, ukWord.id]);
      setMatchSelectedEn(null);
      setMatchErrorId(null);
      if (ukWord.id > 0) {
        await apiFetch('/api/exercises/attempt', {
          method: 'POST',
          body: JSON.stringify({
            wordId: ukWord.id,
            exerciseType: 'match_pairs',
            userAnswer: ukWord.uk,
            isCorrect: true,
          }),
        }).catch(() => {});
      }
    } else {
      setMatchErrorId(ukWord.id);
      setTimeout(() => setMatchErrorId(null), 700);
    }
  };

  // Passage generation & check
  const handleGeneratePassage = async () => {
    setPassageGenerating(true);
    setTransResult(null);
    setUserTranslation('');
    setShowPassageIdeal(false);
    try {
      const res = await apiFetch<{
        titleUk?: string;
        textUk?: string;
        titleEn?: string;
        textEn?: string;
        usedWords?: string[];
        idealEn?: string;
        notesUk?: string;
      }>('/api/exercises/generate-passage', {
        method: 'POST',
        body: JSON.stringify({ direction: transDirection, topic: transTopic }),
      });
      setSourceText(res.textUk || res.textEn || '');
      setPassageMeta({
        usedWords: res.usedWords || [],
        idealEn: res.idealEn,
        notesUk: res.notesUk,
      });
    } catch {
      setSourceText(
        'Хоча ще рік тому ми сумнівалися, чи зміниться наш підхід до складних розмов, сьогодні стає зрозуміло, наскільки впевненіше ми звучатимемо, якщо звертатимемо увагу на точні прийменники й артиклі.'
      );
    } finally {
      setPassageGenerating(false);
    }
  };

  const handleCheckTranslation = async (disagreeText?: string) => {
    if (!sourceText.trim() || !userTranslation.trim()) return;
    setTransChecking(true);
    try {
      const res = await apiFetch<{ overallSummaryUk: string; sentences: SentenceCheckItem[] }>(
        '/api/exercises/check-translation',
        {
          method: 'POST',
          body: JSON.stringify({
            sourceText: sourceText.trim(),
            userTranslation: userTranslation.trim(),
            direction: transDirection,
            disagreeReason: disagreeText,
          }),
        }
      );
      setTransResult(res);
      setDisagreeOpenIdx(null);
      setDisagreeReason('');
      await loadWorkspaceData();
    } finally {
      setTransChecking(false);
    }
  };

  // Questions generation & instant per-question check
  const handleGenerateQuestions = async () => {
    setQuestionLoading(true);
    setQuestionResults({});
    try {
      const res = await apiFetch<{ items: QuestionDrillItem[] }>(
        '/api/exercises/generate-question-drill',
        { method: 'POST', body: JSON.stringify({}) }
      );
      setQuestionItems(res.items || []);
    } catch (err) {
      console.error(err);
    } finally {
      setQuestionLoading(false);
    }
  };

  const handleCheckSingleQuestion = async (item: QuestionDrillItem) => {
    const ans = (questionAnswers[item.id] || '').trim();
    if (!ans) return;
    setQuestionCheckingId(item.id);
    try {
      const res = await apiFetch<SingleTranslationCheckResult>('/api/exercises/check-question', {
        method: 'POST',
        body: JSON.stringify({
          promptUk: item.promptUk,
          idealEn: item.idealEn,
          grammarFocusUk: item.grammarFocusUk,
          userAnswer: ans,
        }),
      });
      setQuestionResults((prev) => ({ ...prev, [item.id]: res }));
      await loadWorkspaceData();
    } finally {
      setQuestionCheckingId(null);
    }
  };

  // Phrases generation & instant check
  const handleGeneratePhrases = async () => {
    setPhraseLoading(true);
    setPhraseResults({});
    try {
      const res = await apiFetch<{ items: PhraseDrillItem[] }>(
        '/api/exercises/generate-phrase-drill',
        { method: 'POST', body: JSON.stringify({}) }
      );
      setPhraseItems(res.items || []);
    } catch (err) {
      console.error(err);
    } finally {
      setPhraseLoading(false);
    }
  };

  const handleCheckSinglePhrase = async (item: PhraseDrillItem) => {
    const ans = (phraseAnswers[item.id] || '').trim();
    if (!ans) return;
    setPhraseCheckingId(item.id);
    try {
      const res = await apiFetch<SingleTranslationCheckResult>('/api/exercises/check-phrase', {
        method: 'POST',
        body: JSON.stringify({
          promptUk: item.promptUk,
          idealEn: item.idealEn,
          phraseEn: item.phraseEn,
          userAnswer: ans,
        }),
      });
      setPhraseResults((prev) => ({ ...prev, [item.id]: res }));
      await loadWorkspaceData();
    } finally {
      setPhraseCheckingId(null);
    }
  };

  // Tutor Feedback Submission
  const handleSubmitTutorFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorInput.trim()) return;
    setTutorAnalyzing(true);
    setTutorError(null);
    setTutorSubmitNotice(null);
    try {
      const res = await apiFetch<{
        foundCount?: number;
        processedCount?: number;
        skippedPreviousCount?: number;
        addedWords?: Array<{ en: string }>;
      }>('/api/tutor-feedback', {
        method: 'POST',
        body: JSON.stringify({ rawText: tutorInput.trim() }),
      });
      const found = res.foundCount ?? res.addedWords?.length ?? 0;
      const processed = res.processedCount ?? res.addedWords?.length ?? 0;
      const skipped = res.skippedPreviousCount ?? 0;
      setTutorSubmitNotice(
        `Знайдено у фідбеку: ${found} · Опрацьовано (з нового фідбеку, без повтору попередніх): ${processed}${
          skipped > 0 ? ` · Пропущено вже відомих: ${skipped}` : ''
        }.`
      );
      setTutorInput('');
      await loadWorkspaceData();
      onRefresh();
    } catch (err: unknown) {
      setTutorError(err instanceof Error ? err.message : 'Не вдалося проаналізувати фідбек');
    } finally {
      setTutorAnalyzing(false);
    }
  };

  const handleDeleteTutorFeedback = async (id: number) => {
    await apiFetch(`/api/tutor-feedback/${id}`, { method: 'DELETE' });
    await loadWorkspaceData();
    onRefresh();
  };

  const handleResolveMistake = async (id: number) => {
    await apiFetch(`/api/mistakes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ resolved: true }),
    });
    await loadWorkspaceData();
  };

  const latestFeedback = dailyPack?.latestTutorFeedback || tutorHistory[0] || null;

  return (
    <div className="space-y-6">
      {/* Header */}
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
              Англійська · Рівень {APP_CONFIG.targetLevelLabel}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Нові слова та повторення · Як читати англійську · Текст і питання · Фрази · Фідбек репетитора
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

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-900">
        {[
          { id: 'daily', label: `Слова дня (${newWordsList.length}+${reviewWordsList.length})` },
          { id: 'words_practice', label: `5 ігор (${userWords.length})` },
          { id: 'translation', label: 'Текст і питання (UK→EN)' },
          { id: 'phrases', label: 'Фрази й вирази' },
          { id: 'tutor_feedback', label: `Фідбек репетитора (${tutorHistory.length})` },
          { id: 'weekly', label: 'Тема тижня' },
          { id: 'mistakes', label: `Помилки (${mistakesList.filter((m) => !m.resolved).length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as EnglishTab)}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {manualAddMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          {manualAddMsg}
        </div>
      )}

      {/* TAB 1: DAILY ENGLISH (NEW WORDS + REVIEW WORDS + TUTOR SUMMARY) */}
      {tab === 'daily' && (
        <div className="space-y-5">
          {/* Latest Tutor Feedback Spotlight */}
          {latestFeedback && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/25 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Останній аналіз фідбеку репетитора ({latestFeedback.date})
                  </p>
                </div>
                <button
                  onClick={() => setTab('tutor_feedback')}
                  className="text-xs font-semibold text-emerald-700 underline dark:text-emerald-400"
                >
                  Усі деталі й новий фідбек →
                </button>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Наступний урок: {latestFeedback.nextLessonTopicUk}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {latestFeedback.summaryUk}
              </p>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                Знайдено у фідбеку: {latestFeedback.foundCount ?? latestFeedback.wordsToAddJson?.length ?? 0} · Опрацьовано (без повтору попередніх):{' '}
                {latestFeedback.processedCount ?? latestFeedback.wordsToAddJson?.length ?? 0}
                {(latestFeedback.skippedPreviousCount ?? 0) > 0
                  ? ` · Пропущено вже відомих: ${latestFeedback.skippedPreviousCount}`
                  : ''}
              </p>
            </div>
          )}

          {/* Action Shortcuts for Daily Exercises */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => {
                setPoolScope('new');
                setCardIndex(0);
                setExIdx(0);
                setTab('words_practice');
              }}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-600 transition-colors dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Крок 1 · Нові слова з фідбеку й словника
              </p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                Вчити {newWordsList.length} нових слів у 5 іграх
              </p>
            </button>
            <button
              onClick={() => {
                setPoolScope('review');
                setCardIndex(0);
                setExIdx(0);
                setTab('words_practice');
              }}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-600 transition-colors dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Крок 2 · Повторення зі словника
              </p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                Повторити {reviewWordsList.length} знайомих слів
              </p>
            </button>
            <button
              onClick={() => setTab('translation')}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-600 transition-colors dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Крок 3 · Практика правил і перекладу
              </p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                Перекласти текст і питання з цих слів
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* New Words List (ALL words, no cap) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Вивчення нових слів ({newWordsList.length})
                </h2>
                <span className="text-xs text-slate-500">Усі слова без ліміту</span>
              </div>
              {newWordsList.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  Нових слів поки немає. Додай у вкладці «Словник» або надішли слово чи фідбек репетитора Telegram-боту.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {newWordsList.map((w) => (
                    <li key={w.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-base font-bold text-slate-900 dark:text-slate-50">
                            {w.en}
                          </span>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            [{getReadingUk(w)}]
                          </span>
                          {w.ipa && (
                            <span className="font-mono-script text-xs text-slate-400">
                              {w.ipa}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{w.uk}</p>
                        {w.examplesJson?.[0]?.en && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 italic">
                            {w.examplesJson[0].en}
                          </p>
                        )}
                        {w.whereFound && (
                          <p className="mt-0.5 text-[11px] text-slate-400">{w.whereFound}</p>
                        )}
                      </div>
                      <button
                        onClick={() => speakEnglishWord(w.en, dashboard.user.accent, w.audioUrl)}
                        className="p-2 text-slate-400 hover:text-emerald-700 shrink-0"
                        title="Озвучити за бажанням"
                        aria-label={`Озвучити ${w.en}`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Review Words List */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Повторення слів зі словника ({reviewWordsList.length})
                </h2>
                <span className="text-xs text-slate-500">Раніше додані / FSRS</span>
              </div>
              {reviewWordsList.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  Тут з’являтимуться твої раніше вивчені слова зі словника за інтервальним повторенням.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reviewWordsList.map((w) => (
                    <li key={w.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-base font-bold text-slate-900 dark:text-slate-50">
                            {w.en}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            [{getReadingUk(w)}]
                          </span>
                          {w.ipa && (
                            <span className="font-mono-script text-xs text-slate-400">
                              {w.ipa}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{w.uk}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Стан: {w.status}</p>
                      </div>
                      <button
                        onClick={() => speakEnglishWord(w.en, dashboard.user.accent, w.audioUrl)}
                        className="p-2 text-slate-400 hover:text-emerald-700 shrink-0"
                        title="Озвучити за бажанням"
                        aria-label={`Озвучити ${w.en}`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Dynamic Tutor Grammar Rules & Drills from Latest Feedback */}
          {latestFeedback?.rulesJson && latestFeedback.rulesJson.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Нові правила й дрили за стилем репетитора ({latestFeedback.rulesJson.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Автоматично сформовані з останнього фідбеку ({latestFeedback.date}) — проговори дрили вголос або переклади в тренажері.
                  </p>
                </div>
                <button
                  onClick={() => setTab('translation')}
                  className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  Тренувати в реченнях →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {latestFeedback.rulesJson.map((rule, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-2"
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {idx + 1}. {rule.titleUk}
                    </p>
                    {rule.wrongEn && rule.wrongEn !== '—' && (
                      <div className="text-xs space-y-0.5">
                        <p className="text-rose-700 dark:text-rose-300">
                          ✗ {rule.wrongEn}
                        </p>
                        <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                          ✓ {rule.betterEn}
                        </p>
                      </div>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {rule.ruleUk}
                    </p>
                    {rule.drillEn && (
                      <p className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-800 border border-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800">
                        <strong>Drill:</strong> {rule.drillEn}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: 5 WORD LEARNING EXERCISES (WITH NEW vs REVIEW FILTER & READABLE UK PRONUNCIATION) */}
      {tab === 'words_practice' && (
        <div className="space-y-5">
          {/* Scope Selector: New / Review / Both */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'both', label: `Усі слова (${userWords.length})` },
                { id: 'new', label: `Лише нові (${newWordsList.length})` },
                { id: 'review', label: `Лише повторення (${reviewWordsList.length})` },
              ].map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => {
                    setPoolScope(sc.id as PoolScope);
                    setCardIndex(0);
                    setExIdx(0);
                    setSelectedOption(null);
                    setExResult(null);
                    setMatchedIds([]);
                  }}
                  className={`min-h-[36px] rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                    poolScope === sc.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              На всіх картках вказано, як читати англійську
            </span>
          </div>

          {/* Sub-mode switcher for 5 exercises */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
            {[
              { id: 'flipcards', label: '1. Картки, що перевертаються' },
              { id: 'fill_blank', label: '2. Вставити слово в речення' },
              { id: 'match_pairs', label: '3. Знайти відповідник (UK↔EN)' },
              { id: 'synonyms', label: '4. Знайти синонім' },
              { id: 'antonyms', label: '5. Знайти антонім' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setExMode(m.id as WordExerciseMode);
                  setSelectedOption(null);
                  setExResult(null);
                  setIsFlipped(false);
                }}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  exMode === m.id
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {activeWordPool.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <Layers className="h-8 w-8 mx-auto text-emerald-700 dark:text-emerald-400" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Твій особистий словник поки порожній
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                  Ми не додаємо чужих слів автоматично — додай слова у «Словнику», через Telegram-бота або встав фідбек від репетитора. Поки що можеш протестувати всі 5 ігор на демо-наборі.
                </p>
              </div>
              <button
                onClick={() => setUseDemoSample(true)}
                className="min-h-[44px] rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                Спробувати 5 вправ на демо-прикладі (не зберігає слова)
              </button>
            </div>
          ) : (
            <>
              {useDemoSample && userWords.length === 0 && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <span>Режим попереднього перегляду вправ (демо-слова не додаються у твій словник).</span>
                  <button onClick={() => setUseDemoSample(false)} className="font-semibold underline">
                    Сховати демо
                  </button>
                </div>
              )}

              {/* EXERCISE 1: 3D FLIPPING CARDS WITH READABLE TRANSCRIPTION */}
              {exMode === 'flipcards' && currentFlipCard && (
                <div className="mx-auto max-w-xl space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      Картка {cardIndex + 1} з {flipDeck.length}
                    </span>
                    <button
                      onClick={() =>
                        speakEnglishWord(
                          currentFlipCard.word.en,
                          dashboard.user.accent,
                          currentFlipCard.word.audioUrl
                        )
                      }
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-700"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Звук
                    </button>
                  </div>

                  <div className="flip-perspective">
                    <div
                      onClick={() => setIsFlipped(!isFlipped)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setIsFlipped(!isFlipped);
                        }
                      }}
                      className={`flip-inner cursor-pointer min-h-[300px] w-full ${
                        isFlipped ? 'is-flipped' : ''
                      }`}
                    >
                      {/* Front Face: Word + How to Read in Ukrainian + IPA */}
                      <div className="flip-face absolute inset-0 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col items-center justify-center text-center dark:border-slate-800 dark:bg-slate-900">
                        <p className="text-xs uppercase tracking-wider text-slate-400 mb-3">
                          Натисни, щоб перевернути картку
                        </p>
                        <h3 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50">
                          {currentFlipCard.word.en}
                        </h3>
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-1.5 dark:border-emerald-900 dark:bg-emerald-950/40">
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">
                            Як читати: <strong className="text-sm">{getReadingUk(currentFlipCard.word)}</strong>
                          </p>
                        </div>
                        {currentFlipCard.word.ipa && (
                          <p className="mt-2 font-mono-script text-sm text-slate-500">
                            {currentFlipCard.word.ipa}
                          </p>
                        )}
                        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <RotateCw className="h-3.5 w-3.5" />
                          Перевернути
                        </span>
                      </div>

                      {/* Back Face: Translation + Context + Synonyms/Antonyms */}
                      <div className="flip-face flip-face-back absolute inset-0 rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 flex flex-col justify-between dark:border-emerald-900/60 dark:bg-slate-900">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-400">
                              {currentFlipCard.word.en} [{getReadingUk(currentFlipCard.word)}]
                            </span>
                            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                              Натисни, щоб повернути
                            </span>
                          </div>
                          <h3 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
                            {currentFlipCard.word.uk}
                          </h3>
                          {currentFlipCard.word.examplesJson?.[0] && (
                            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
                              “{currentFlipCard.word.examplesJson[0].en}”
                            </p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 space-y-1">
                          {currentFlipCard.word.synonyms && currentFlipCard.word.synonyms.length > 0 && (
                            <p>
                              Синоніми:{' '}
                              <span className="text-slate-800 dark:text-slate-200">
                                {currentFlipCard.word.synonyms.map((s) => s.synonymEn).join(', ')}
                              </span>
                            </p>
                          )}
                          {currentFlipCard.word.antonymsJson && currentFlipCard.word.antonymsJson.length > 0 && (
                            <p>
                              Антоніми:{' '}
                              <span className="text-slate-800 dark:text-slate-200">
                                {currentFlipCard.word.antonymsJson.join(', ')}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {isFlipped && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        { r: 1 as const, label: 'Знову' },
                        { r: 2 as const, label: 'Важко' },
                        { r: 3 as const, label: 'Добре' },
                        { r: 4 as const, label: 'Легко' },
                      ].map((btn) => (
                        <button
                          key={btn.r}
                          onClick={() => handleFlipRate(btn.r)}
                          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* EXERCISE 2: FILL IN THE BLANK */}
              {exMode === 'fill_blank' && currentDrillWord && blankQuestion && (
                <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Вставити слово в речення ({exIdx + 1})</span>
                    <span>Підказка: {currentDrillWord.uk}</span>
                  </div>
                  <p className="text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-50">
                    {blankQuestion.sentenceWithBlank}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {blankQuestion.options.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => handleOptionAnswer(opt, blankQuestion.correct, 'fill_blank')}
                        className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold text-left transition-colors ${
                          selectedOption === opt
                            ? opt === blankQuestion.correct
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                              : 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {exResult && (
                    <div className="flex items-center justify-between pt-2">
                      <p className={`text-sm font-medium ${exResult.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                        {exResult.msg}
                      </p>
                      <button
                        onClick={() => {
                          setExIdx((i) => i + 1);
                          setSelectedOption(null);
                          setExResult(null);
                        }}
                        className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                      >
                        Далі →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* EXERCISE 3: MATCH UK <-> EN */}
              {exMode === 'match_pairs' && (
                <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Знайти відповідник: оберіть слово англійською, потім його переклад українською
                    </h3>
                    <button
                      onClick={() => {
                        setMatchedIds([]);
                        setMatchSelectedEn(null);
                      }}
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                    >
                      Скинути
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      {matchBatch.map((w) => {
                        const isMatched = matchedIds.includes(w.id);
                        const isSelected = matchSelectedEn === w.id;
                        return (
                          <button
                            key={w.id}
                            disabled={isMatched}
                            onClick={() => setMatchSelectedEn(w.id)}
                            className={`w-full min-h-[46px] rounded-xl border px-4 text-left transition-colors ${
                              isMatched
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 opacity-60 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
                                : isSelected
                                  ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-400 dark:bg-emerald-950/50'
                                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="text-sm font-semibold">{w.en}</span>
                            <span className="ml-2 text-xs text-slate-400">[{getReadingUk(w)}]</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-2">
                      {shuffledUkBatch.map((w) => {
                        const isMatched = matchedIds.includes(w.id);
                        const isErr = matchErrorId === w.id;
                        return (
                          <button
                            key={w.id}
                            disabled={isMatched}
                            onClick={() => handleMatchUkTap(w)}
                            className={`w-full min-h-[46px] rounded-xl border px-4 text-left text-sm transition-colors ${
                              isMatched
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 opacity-60 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
                                : isErr
                                  ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/50'
                                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                            }`}
                          >
                            {w.uk}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {matchedIds.length === matchBatch.length && matchBatch.length > 0 && (
                    <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      Усі відповідники знайдено! Чудова робота.
                    </p>
                  )}
                </div>
              )}

              {/* EXERCISE 4: FIND SYNONYM */}
              {exMode === 'synonyms' && currentDrillWord && (
                <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Знайти синонім ({exIdx + 1})</span>
                    <span>{currentDrillWord.uk}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    Який синонім найточніше відповідає «{currentDrillWord.en}» [{getReadingUk(currentDrillWord)}]?
                  </h3>
                  {synonymQuestion ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {synonymQuestion.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => handleOptionAnswer(opt, synonymQuestion.correct, 'synonym')}
                            className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold text-left ${
                              selectedOption === opt
                                ? opt === synonymQuestion.correct
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                                  : 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {exResult && (
                        <div className="flex items-center justify-between pt-2">
                          <p className={`text-sm font-medium ${exResult.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                            {exResult.msg} {synonymQuestion.nuance ? `(${synonymQuestion.nuance})` : ''}
                          </p>
                          <button
                            onClick={() => {
                              setExIdx((i) => i + 1);
                              setSelectedOption(null);
                              setExResult(null);
                            }}
                            className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                          >
                            Наступне слово →
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-500">
                        У цього слова ще не заповнені синоніми. Перейди до наступного слова або онови картку через автоперевірку у Словнику.
                      </p>
                      <button
                        onClick={() => setExIdx((i) => i + 1)}
                        className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                      >
                        Наступне слово →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* EXERCISE 5: FIND ANTONYM */}
              {exMode === 'antonyms' && currentDrillWord && (
                <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Знайти антонім ({exIdx + 1})</span>
                    <span>{currentDrillWord.uk}</span>
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    Яке слово є антонімом до «{currentDrillWord.en}» [{getReadingUk(currentDrillWord)}]?
                  </h3>
                  {antonymQuestion ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {antonymQuestion.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => handleOptionAnswer(opt, antonymQuestion.correct, 'antonym')}
                            className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold text-left ${
                              selectedOption === opt
                                ? opt === antonymQuestion.correct
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                                  : 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {exResult && (
                        <div className="flex items-center justify-between pt-2">
                          <p className={`text-sm font-medium ${exResult.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                            {exResult.msg}
                          </p>
                          <button
                            onClick={() => {
                              setExIdx((i) => i + 1);
                              setSelectedOption(null);
                              setExResult(null);
                            }}
                            className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                          >
                            Наступне слово →
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-500">
                        У цього слова поки не вказано антонім. Додай антонім у редагуванні слова або перейди до наступного слова.
                      </p>
                      <button
                        onClick={() => setExIdx((i) => i + 1)}
                        className="min-h-[40px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                      >
                        Наступне слово →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: TRANSLATION OF TEXT + INTERROGATIVE SENTENCES WITH INSTANT EXPLANATION */}
      {tab === 'translation' && (
        <div className="space-y-6">
          {/* PART A: Ukrainian Passage Built from User's New & Review Words */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Текст українською з твоїх слів (переклад + розбір помилок)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Вбудовує твої нові та повторювані слова у складні речення з міксом часів, артиклями та прийменниками.
                </p>
              </div>
              <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {[
                  { id: 'uk_to_en', label: 'Українська → Англійська' },
                  { id: 'en_to_uk', label: 'Англійська → Українська' },
                ].map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setTransDirection(d.id as 'uk_to_en' | 'en_to_uk')}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                      transDirection === d.id
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                value={transTopic}
                onChange={(e) => setTransTopic(e.target.value)}
                placeholder="Тема тексту..."
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                onClick={handleGeneratePassage}
                disabled={passageGenerating}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-700 px-4 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {passageGenerating ? 'Генерую...' : 'Згенерувати текст з моїх слів'}
              </button>
            </div>

            {passageMeta && passageMeta.usedWords.length > 0 && (
              <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-600 dark:bg-slate-950/60 dark:text-slate-300">
                Слова для використання у перекладі:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {passageMeta.usedWords.join(' · ')}
                </strong>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <textarea
                rows={5}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Натисни «Згенерувати текст з моїх слів» або встав свій український текст..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={5}
                value={userTranslation}
                onChange={(e) => setUserTranslation(e.target.value)}
                placeholder="Напиши свій переклад тут, і ми одразу підкажемо, що не так і чому..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => handleCheckTranslation()}
                disabled={transChecking}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {transChecking ? 'Перевірка...' : 'Перевірити переклад'}
              </button>

              {passageMeta?.idealEn && (
                <button
                  onClick={() => setShowPassageIdeal(!showPassageIdeal)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  {showPassageIdeal ? 'Сховати еталонний переклад' : 'Показати еталонний переклад'}
                </button>
              )}
            </div>

            {showPassageIdeal && passageMeta?.idealEn && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30 space-y-1.5">
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Еталонний переклад (B2→C1):
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {passageMeta.idealEn}
                </p>
                {passageMeta.notesUk && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{passageMeta.notesUk}</p>
                )}
              </div>
            )}

            {transResult && (
              <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {transResult.overallSummaryUk}
                </p>
                <div className="space-y-3">
                  {transResult.sentences.map((s, i) => {
                    const statusColor =
                      s.status === 'green'
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20'
                        : s.status === 'blue'
                          ? 'border-sky-200 bg-sky-50/40 dark:border-sky-900 dark:bg-sky-950/20'
                          : s.status === 'yellow'
                            ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/20'
                            : 'border-rose-200 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20';

                    return (
                      <div key={i} className={`rounded-xl border p-4 space-y-2 ${statusColor}`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Твій варіант: {s.original}
                          </p>
                          {s.status === 'green' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          ) : s.status === 'red' ? (
                            <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                          Правильний переклад: {s.correction}
                        </p>
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          <strong>Що не так і чому:</strong> {s.explanation_uk} · <em>Правило: {s.rule}</em>
                        </p>
                        <button
                          onClick={() => setDisagreeOpenIdx(disagreeOpenIdx === i ? null : i)}
                          className="text-xs font-medium text-slate-500 underline"
                        >
                          Я не згодна
                        </button>
                        {disagreeOpenIdx === i && (
                          <div className="flex gap-2 pt-1">
                            <input
                              value={disagreeReason}
                              onChange={(e) => setDisagreeReason(e.target.value)}
                              placeholder="Поясни, чому твій варіант підходить..."
                              className="flex-1 min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              onClick={() => handleCheckTranslation(disagreeReason)}
                              className="min-h-[38px] rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white"
                            >
                              Переглянути
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* PART B: Ukrainian Interrogative Sentences Drill */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <HelpCircle className="h-5 w-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    2. Питальні речення українською → переклад на англійську
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Складні, непрямі, заперечні питання та питання до підмета — натисни «Перевірити», щоб одразу побачити правильний переклад і пояснення «що не так і чому».
                  </p>
                </div>
              </div>
              <button
                onClick={handleGenerateQuestions}
                disabled={questionLoading}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${questionLoading ? 'animate-spin' : ''}`} />
                {questionLoading ? 'Оновлюю...' : 'Нові 5 питань'}
              </button>
            </div>

            {questionItems.length === 0 ? (
              <p className="text-sm text-slate-500">Завантаження питальних вправ...</p>
            ) : (
              <div className="space-y-4">
                {questionItems.map((q, idx) => {
                  const res = questionResults[q.id];
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Питання {idx + 1} · {q.grammarFocusUk}
                        </span>
                        {q.hintWords.length > 0 && (
                          <span className="text-slate-500">
                            Слова-орієнтири: <strong className="text-slate-800 dark:text-slate-200">{q.hintWords.join(', ')}</strong>
                          </span>
                        )}
                      </div>

                      <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                        {q.promptUk}
                      </p>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={questionAnswers[q.id] || ''}
                          onChange={(e) =>
                            setQuestionAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Напиши переклад цього питання англійською..."
                          className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                        />
                        <button
                          onClick={() => handleCheckSingleQuestion(q)}
                          disabled={questionCheckingId === q.id}
                          className="min-h-[44px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
                        >
                          {questionCheckingId === q.id ? 'Перевіряю...' : 'Перевірити'}
                        </button>
                      </div>

                      {res && (
                        <div
                          className={`rounded-xl border p-3.5 space-y-1.5 text-xs ${
                            res.isCorrect
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
                              : 'border-rose-200 bg-rose-50/60 text-rose-950 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100'
                          }`}
                        >
                          <p className="font-bold">
                            {res.isCorrect ? '✓ Правильно!' : '✗ Є помилка або кращий варіант'}
                          </p>
                          <p>
                            <strong>Правильний переклад:</strong> {res.correctedEn}
                          </p>
                          <p>
                            <strong>Чому саме так / що не так:</strong> {res.explanationUk}
                          </p>
                          <p className="text-[11px] opacity-80">Правило: {res.ruleUk}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: PHRASES & EXPRESSIONS DRILLS (WITH READABLE TRANSCRIPTION & CHECK) */}
      {tab === 'phrases' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <MessageSquareQuote className="h-5 w-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Вправи на вивчення фраз і виразів (B2 → C1)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Спершу бере фрази з твого словника й фідбеку репетитора + додає живі ідіоми. Показує, як читати фразу українською, і одразу перевіряє твоє речення.
                </p>
              </div>
            </div>
            <button
              onClick={handleGeneratePhrases}
              disabled={phraseLoading}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${phraseLoading ? 'animate-spin' : ''}`} />
              {phraseLoading ? 'Генерую...' : 'Оновити набір фраз'}
            </button>
          </div>

          {phraseItems.length === 0 ? (
            <p className="text-sm text-slate-500">Завантаження фраз і вправ...</p>
          ) : (
            <div className="space-y-4">
              {phraseItems.map((p) => {
                const res = phraseResults[p.id];
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                            {p.phraseEn}
                          </h3>
                          <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Як читати: {p.readingUk}
                          </span>
                          {p.ipa && (
                            <span className="font-mono-script text-xs text-slate-400">{p.ipa}</span>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                          {p.meaningUk}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {p.situationUk} · {p.usageNoteUk}
                        </p>
                      </div>

                      {!p.fromUserDictionary && (
                        <button
                          onClick={() =>
                            handleManualAddWord({
                              en: p.phraseEn,
                              uk: p.meaningUk,
                              ipa: p.ipa,
                              readingUk: p.readingUk,
                              partOfSpeech: 'сталий вираз',
                              sourceLabel: 'Вправа на фрази B2→C1',
                            })
                          }
                          className="min-h-[36px] shrink-0 rounded-xl border border-emerald-700 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400"
                        >
                          + В мій словник
                        </button>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
                      <p className="text-xs font-semibold text-slate-500 mb-1">
                        Переклади англійською, використавши цю фразу:
                      </p>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {p.promptUk}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={phraseAnswers[p.id] || ''}
                        onChange={(e) =>
                          setPhraseAnswers((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder={`Введи речення з "${p.phraseEn}"...`}
                        className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        onClick={() => handleCheckSinglePhrase(p)}
                        disabled={phraseCheckingId === p.id}
                        className="min-h-[44px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
                      >
                        {phraseCheckingId === p.id ? 'Перевіряю...' : 'Перевірити'}
                      </button>
                    </div>

                    {res && (
                      <div
                        className={`rounded-xl border p-3.5 space-y-1.5 text-xs ${
                          res.isCorrect
                            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
                            : 'border-rose-200 bg-rose-50/60 text-rose-950 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100'
                        }`}
                      >
                        <p className="font-bold">
                          {res.isCorrect ? '✓ Влучно й природно!' : '✗ Потрібна корекція'}
                        </p>
                        <p>
                          <strong>Правильний варіант:</strong> {res.correctedEn}
                        </p>
                        <p>
                          <strong>Чому так:</strong> {res.explanationUk}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: TUTOR FEEDBACK ANALYZER (SYNCS WITH @Eng_rythm_bot) */}
      {tab === 'tutor_feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSubmitTutorFeedback}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Фідбек від репетитора
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Скидай новий фідбек сюди або в Telegram-бот <strong>@Eng_rythm_bot</strong>. Система забирає <strong>усі</strong> слова й вирази з фідбеку (без ліміту, без пропусків і без повтору попередніх фідбеків), формує нові правила за стилем репетитора та показує точну кількість знайдених і опрацьованих слів.
            </p>
            <textarea
              rows={9}
              value={tutorInput}
              onChange={(e) => setTutorInput(e.target.value)}
              placeholder="Встав повний текст фідбеку від репетитора (Recommendations, Words to learn, Words used incorrectly)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {tutorError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{tutorError}</p>
            )}
            {tutorSubmitNotice && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                {tutorSubmitNotice}
              </p>
            )}
            <button
              type="submit"
              disabled={tutorAnalyzing}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {tutorAnalyzing
                ? 'Аналізую та розподіляю в ігри...'
                : 'Проаналізувати фідбек і взяти всі слова'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {tutorHistory.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Поки немає збереженого фідбеку. Надішли перший відгук репетитора боту або встав його ліворуч.
              </div>
            ) : (
              tutorHistory.map((fb) => {
                const foundCnt = fb.foundCount ?? fb.wordsToAddJson?.length ?? 0;
                const processedCnt = fb.processedCount ?? fb.wordsToAddJson?.length ?? 0;
                const skippedCnt = fb.skippedPreviousCount ?? 0;

                return (
                  <article
                    key={fb.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {fb.date} · джерело: {fb.source === 'telegram' ? 'Telegram-бот' : 'сайт'}
                        </p>
                        <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                          Наступний урок: {fb.nextLessonTopicUk}
                        </h3>
                      </div>
                      <button
                        onClick={() => handleDeleteTutorFeedback(fb.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                        aria-label="Видалити фідбек"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {fb.summaryUk}
                    </p>

                    {fb.rulesJson && fb.rulesJson.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Нові правила за стилем репетитора ({fb.rulesJson.length}):
                        </p>
                        <div className="space-y-2">
                          {fb.rulesJson.map((rule, rIdx) => (
                            <div
                              key={rIdx}
                              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60 text-xs space-y-1"
                            >
                              <p className="font-bold text-slate-900 dark:text-slate-100">
                                {rIdx + 1}. {rule.titleUk}
                              </p>
                              {rule.wrongEn && rule.wrongEn !== '—' && (
                                <p>
                                  <span className="text-rose-700 dark:text-rose-300">✗ {rule.wrongEn}</span>{' '}
                                  →{' '}
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    ✓ {rule.betterEn}
                                  </span>
                                </p>
                              )}
                              {rule.ruleUk && (
                                <p className="text-slate-600 dark:text-slate-300">{rule.ruleUk}</p>
                              )}
                              {rule.drillEn && (
                                <p className="text-slate-800 dark:text-slate-200">
                                  <strong>Drill:</strong> {rule.drillEn}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {fb.recommendationsJson && fb.recommendationsJson.length > 0 && (
                      <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950/60 space-y-1">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Рекомендації репетитора:
                        </p>
                        <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                          {fb.recommendationsJson.map((r, idx) => (
                            <li key={idx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {fb.wordsToAddJson && fb.wordsToAddJson.length > 0 && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/20 text-xs space-y-1.5">
                        <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                          Опрацьовані слова й вирази з цього фідбеку ({fb.wordsToAddJson.length}):
                        </p>
                        <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                          {fb.wordsToAddJson.map((w, idx) => (
                            <li key={idx}>
                              <strong>{w.en}</strong> [{w.readingUk}] — {w.uk}
                              {w.exampleEn && (
                                <span className="block text-[11px] text-slate-500 italic">
                                  Приклад: {w.exampleEn}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200 tabular-nums">
                      Знайдено у фідбеку: {foundCnt} · Опрацьовано (з нового фідбеку, без повтору попередніх): {processedCnt}
                      {skippedCnt > 0 ? ` · Пропущено вже відомих із попередніх: ${skippedCnt}` : ''}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 6: WEEKLY B2 -> C1 TOPIC */}
      {tab === 'weekly' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2 max-h-[650px] overflow-y-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1 pb-1">
              Програма на 12 тижнів (1 тема = 1 тиждень)
            </p>
            {WEEKLY_B2_C1_LESSONS.map((w) => {
              const done = lessonsList.find((x) => x.orderNum === w.orderNum)?.completed;
              const isSelected = selectedWeekOrder === w.orderNum;
              return (
                <button
                  key={w.orderNum}
                  onClick={() => {
                    setSelectedWeekOrder(w.orderNum);
                    setDrillAnswers({});
                    setWeekFeedback(null);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-50/60 dark:border-emerald-500 dark:bg-emerald-950/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Тиждень {w.orderNum} · {w.level}
                    </span>
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {w.grammarTopicUk}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {weeklyMeta.level} · Тема тижня {weeklyMeta.orderNum}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-50">
                  {weeklyMeta.topicUk}
                </h2>
                <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                  {weeklyMeta.grammarTopicUk}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
                {weeklyMeta.grammarExplanationUk}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Зразки складних конструкцій
                </h3>
                {weeklyMeta.examplesJson.map((ex, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {ex.en}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{ex.uk}</p>
                    </div>
                    <button
                      onClick={() => speakEnglishWord(ex.en, dashboard.user.accent)}
                      className="min-h-[36px] min-w-[36px] shrink-0 flex items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Озвучити приклад"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Практика граматики (мікс часів, прийменники, артиклі, питання)
                </h3>
                {weeklyMeta.drills.map((d) => {
                  const chosen = drillAnswers[d.id];
                  const isCorrect = chosen === d.correctAnswer;
                  return (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3"
                    >
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {d.focusTag}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{d.promptUk}</p>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {d.sentenceWithGapEn}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {d.options.map((opt) => {
                          const active = chosen === opt;
                          const style = !chosen
                            ? 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                            : opt === d.correctAnswer
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                              : active
                                ? 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 opacity-60 dark:border-slate-800';
                          return (
                            <button
                              key={opt}
                              onClick={() => setDrillAnswers((p) => ({ ...p, [d.id]: opt }))}
                              className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {chosen && (
                        <p
                          className={`text-xs leading-relaxed ${
                            isCorrect
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {isCorrect ? '✓ Точно! ' : `✗ Правильно: ${d.correctAnswer}. `}
                          {d.explanationUk}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500">
                  Вирази до теми (у словник додаються ЛИШЕ коли ти сама натиснеш «+ В словник»):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {weeklyMeta.targetWordsJson.map((tw) => (
                    <div
                      key={tw.en}
                      className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tw.en}{' '}
                          <span className="text-xs font-normal text-emerald-700 dark:text-emerald-400">
                            [{ipaOrWordToUkrainianReading(tw.en, tw.ipa)}]
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                          {tw.uk}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          handleManualAddWord({
                            ...tw,
                            sourceLabel: `Тиждень ${weeklyMeta.orderNum}: ${weeklyMeta.grammarTopicUk}`,
                          })
                        }
                        className="min-h-[34px] shrink-0 rounded-lg border border-emerald-700 px-2.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400"
                      >
                        + В словник
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60 space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Усне завдання для дебатів / самопрактики:
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {weeklyMeta.speakingPromptUk}
                </p>
              </div>

              {weekFeedback && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {weekFeedback}
                </p>
              )}

              <button
                onClick={handleCompleteWeek}
                disabled={completingWeek}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {completingWeek ? 'Збереження...' : 'Я опрацювала тему тижня (зарахувати день)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: MISTAKES */}
      {tab === 'mistakes' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Мої помилки ({mistakesList.length})</h2>
            <BookOpen className="h-4 w-4 text-slate-400" />
          </div>
          {mistakesList.length === 0 ? (
            <p className="text-sm text-slate-500">Поки немає відкритих помилок.</p>
          ) : (
            <div className="space-y-3">
              {mistakesList.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    m.resolved
                      ? 'border-slate-100 opacity-60 dark:border-slate-800'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-slate-400">{m.originalText}</p>
                    {!m.resolved && (
                      <button
                        onClick={() => handleResolveMistake(m.id)}
                        className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400 shrink-0"
                      >
                        Опрацьовано ✓
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-rose-700 dark:text-rose-300 line-through">
                    {m.userFragment}
                  </p>
                  <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    {m.correction}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {m.explanationUk} · {m.ruleUk}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="english"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="english"
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
