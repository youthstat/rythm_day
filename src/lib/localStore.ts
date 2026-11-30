import { APP_CONFIG } from '../config/appConfig.ts';
import {
  WEEKLY_B2_C1_LESSONS,
  FAMOUS_SCREENPLAY_ANALYSES,
} from '../data/curriculumData.ts';
import { ipaOrWordToUkrainianReading } from './phonetics.ts';
import { extractStructuredTutorFeedback } from './tutorFeedbackParser.ts';
import type {
  DailyEnglishPack,
  DailyPlan,
  DashboardResponse,
  DebateItem,
  LessonItem,
  PersonalTaskItem,
  PhraseDrillItem,
  QuestionDrillItem,
  ScreenplayAnalysisNoteItem,
  SelfDevEntryItem,
  SingleTranslationCheckResult,
  TutorFeedbackItem,
  UserProfile,
  WordItem,
} from '../types/app.ts';

const STORE_KEY = 'rytm_dnya_local_store_v2';

export interface LocalNoteItem {
  id: number;
  date: string;
  track: string;
  title: string | null;
  content: string;
}

export interface LocalMistakeItem {
  id: number;
  originalText: string;
  userFragment: string;
  correction: string;
  explanationUk: string;
  ruleUk: string;
  resolved: boolean;
  createdAt: string;
}

interface LocalStoreState {
  nextId: number;
  user: UserProfile;
  plans: DailyPlan[];
  words: WordItem[];
  tasks: PersonalTaskItem[];
  debates: DebateItem[];
  selfDevEntries: SelfDevEntryItem[];
  screenplayNotes: ScreenplayAnalysisNoteItem[];
  notes: LocalNoteItem[];
  mistakes: LocalMistakeItem[];
  tutorFeedbacks: TutorFeedbackItem[];
  completedLessonIds: number[];
  telegramReminderTime: string;
}

export function getKyivTodayClient(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getKyivTomorrowClient(): string {
  const today = getKyivTodayClient();
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function createInitialState(): LocalStoreState {
  const today = getKyivTodayClient();
  return {
    nextId: 100,
    user: {
      id: 1,
      uid: 'local-owner',
      email: APP_CONFIG.ownerEmail,
      displayName: 'Особистий кабінет',
      englishLevel: 'B2',
      placementTestDone: true,
      accent: 'US',
      timezone: APP_CONFIG.timezone,
      yogaGoalMinutes: 60,
      readingGoalPages: 10,
      scheduleJson: [
        { id: 'yoga', time: '07:30', title: 'Йога (відмітка дня)', duration: 'щодня', track: 'yoga' },
        { id: 'english', time: '09:00', title: 'Англійська B2→C1 · Слова дня, вправи, питання й фрази', duration: '45 хв', track: 'english' },
        { id: 'debates', time: '14:00', title: 'Дебати · 1 год спілкування та інсайти', duration: '60 хв', track: 'debates' },
        { id: 'self_dev', time: '19:00', title: 'Щось нове · Нотатка дня', duration: 'щодня', track: 'self_dev' },
        { id: 'screenwriting', time: '20:30', title: 'Сценаристика · Розбір відомих фільмів', duration: '40 хв', track: 'screenwriting' },
      ],
      adaptiveSettingsJson: {
        requestRetention: 0.9,
        highAccuracyNewLimit: 9,
        midAccuracyNewLimit: 6,
        pauseQueueThreshold: 60,
        telegramReminderTime: APP_CONFIG.defaultReminderTime,
      },
    },
    plans: [
      {
        id: 1,
        date: today,
        englishDone: false,
        yogaDone: false,
        readingDone: false,
        scriptDone: false,
        debatesDone: false,
        selfDevDone: false,
        isMinimalDay: false,
      },
    ],
    words: [],
    tasks: [],
    debates: [],
    selfDevEntries: [],
    screenplayNotes: [],
    notes: [],
    mistakes: [],
    tutorFeedbacks: [],
    completedLessonIds: [],
    telegramReminderTime: APP_CONFIG.defaultReminderTime,
  };
}

function loadState(): LocalStoreState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const init = createInitialState();
      saveState(init);
      return init;
    }
    return JSON.parse(raw) as LocalStoreState;
  } catch {
    return createInitialState();
  }
}

function saveState(state: LocalStoreState) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function ensureTodayPlan(state: LocalStoreState): DailyPlan {
  const today = getKyivTodayClient();
  let plan = state.plans.find((p) => p.date === today);
  if (!plan) {
    plan = {
      id: ++state.nextId,
      date: today,
      englishDone: false,
      yogaDone: false,
      readingDone: false,
      scriptDone: false,
      debatesDone: false,
      selfDevDone: false,
      isMinimalDay: false,
    };
    state.plans.unshift(plan);
  }
  return plan;
}

function buildLessons(state: LocalStoreState): LessonItem[] {
  return WEEKLY_B2_C1_LESSONS.map((l) => {
    const done = state.completedLessonIds.includes(l.orderNum);
    return {
      id: l.orderNum,
      orderNum: l.orderNum,
      level: l.level,
      topicUk: l.topicUk,
      grammarTopicUk: l.grammarTopicUk,
      grammarExplanationUk: l.grammarExplanationUk,
      examplesJson: l.examplesJson,
      targetWordsJson: l.targetWordsJson,
      isCheckpoint: l.isCheckpoint,
      completed: done,
      locked: false,
      progress: done
        ? {
            stepsCompletedJson: {
              review: true,
              grammar: true,
              words: true,
              exercises: true,
              translation: true,
              dialogue: true,
            },
            completedAt: new Date().toISOString(),
            accuracy: 92,
          }
        : null,
    };
  });
}

function buildDigestPreview(state: LocalStoreState): string {
  const today = getKyivTodayClient();
  const tomorrow = getKyivTomorrowClient();
  const openTasks = state.tasks.filter((t) => !t.completed);
  const overdue = openTasks.filter((t) => t.scheduledDate < today);
  const todayT = openTasks.filter((t) => t.scheduledDate === today);
  const tomorrowT = openTasks.filter((t) => t.scheduledDate === tomorrow);

  const lines: string[] = [`📅 Ритм Дня · Розклад і дедлайни (${today})`, ''];
  if (overdue.length > 0) {
    lines.push('⚠️ Прострочені дедлайни:');
    overdue.forEach((t) => lines.push(`• ${t.title} — Дедлайн: ${t.deadlineAt.replace('T', ' ')}`));
    lines.push('');
  }
  if (todayT.length > 0) {
    lines.push(`📌 Сьогодні (${today}) ти маєш зробити:`);
    todayT.forEach((t) => lines.push(`• ${t.title} — Дедлайн: ${t.deadlineAt.replace('T', ' ')}`));
  } else {
    lines.push(`📌 На сьогодні (${today}) відкритих особистих завдань немає.`);
  }
  lines.push('');
  if (tomorrowT.length > 0) {
    lines.push(`🗓 Завтра (${tomorrow}) заплановано:`);
    tomorrowT.forEach((t) => lines.push(`• ${t.title} — Дедлайн: ${t.deadlineAt.replace('T', ' ')}`));
  }
  return lines.join('\n').trim();
}

export async function handleLocalApiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const path = url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
  const state = loadState();
  const today = getKyivTodayClient();

  const buildLocalDailyPack = (): DailyEnglishPack => {
    const withPhonetics = state.words.map((w) => ({
      ...w,
      readingUk: w.readingUk || ipaOrWordToUkrainianReading(w.en, w.ipa),
    }));
    const newWords = withPhonetics.filter(
      (w) => w.status === 'нове' || (w.card?.reps ?? 0) === 0
    );
    const newIds = new Set(newWords.map((w) => w.id));
    const reviewWords = withPhonetics.filter((w) => !newIds.has(w.id));
    const phrases = withPhonetics.filter((w) => w.en.trim().includes(' '));
    const feedbacks = state.tutorFeedbacks || [];
    return {
      newWords,
      reviewWords,
      phrases,
      latestTutorFeedback: feedbacks[0] || null,
      feedbackHistory: feedbacks,
    };
  };

  if (path === '/api/me' && method === 'GET') {
    const todayPlan = ensureTodayPlan(state);
    saveState(state);
    const allLessons = buildLessons(state);
    const currentLesson = allLessons.find((l) => !l.completed) || allLessons[0];
    const dueCardsCount = state.words.filter(
      (w) => !w.card?.due || new Date(w.card.due) <= new Date()
    ).length;
    const pack = buildLocalDailyPack();

    const dash: DashboardResponse = {
      user: state.user,
      today,
      todayPlan,
      streaks: {
        english: state.plans.filter((p) => p.englishDone).length,
        yoga: state.plans.filter((p) => p.yogaDone).length,
        debates: state.plans.filter((p) => p.debatesDone).length,
        selfDev: state.plans.filter((p) => p.selfDevDone).length,
        screenwriting: state.plans.filter((p) => p.scriptDone).length,
      },
      dueCardsCount,
      accuracy7d: 90,
      adaptive: {
        mode: 'B2 → C1',
        newWordsAllowed: 9,
        reviewLimit: 35,
        messageUk: 'Автономний режим активний · Усі дані зберігаються локально на цьому пристрої.',
        harderExercises: true,
      },
      currentLesson,
      tasks: state.tasks,
      todayDebatesCount: state.debates.filter((d) => d.date === today).length,
      todayDebatesMinutes: state.debates
        .filter((d) => d.date === today)
        .reduce((s, d) => s + d.durationMinutes, 0),
      todaySelfDevCount: state.selfDevEntries.filter((e) => e.date === today).length,
      newWordsCount: pack.newWords.length,
      reviewWordsCount: pack.reviewWords.length,
      phrasesCount: pack.phrases.length,
      latestTutorFeedback: pack.latestTutorFeedback,
      screenplayCount: FAMOUS_SCREENPLAY_ANALYSES.length,
    };
    return dash as T;
  }

  if (path === '/api/me' && method === 'PATCH') {
    if (body.accent) state.user.accent = body.accent;
    if (Array.isArray(body.scheduleJson)) state.user.scheduleJson = body.scheduleJson;
    if (body.adaptiveSettingsJson) state.user.adaptiveSettingsJson = body.adaptiveSettingsJson;
    saveState(state);
    return state.user as T;
  }

  if (path === '/api/yoga/toggle' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    plan.yogaDone = typeof body.done === 'boolean' ? body.done : !plan.yogaDone;
    saveState(state);
    return plan as T;
  }

  if (path === '/api/self-dev/toggle' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    const nextDone = typeof body.done === 'boolean' ? body.done : !plan.selfDevDone;
    plan.selfDevDone = nextDone;
    plan.readingDone = nextDone;
    saveState(state);
    return plan as T;
  }

  if (path === '/api/daily/minimal-day' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    plan.isMinimalDay = true;
    plan.yogaDone = true;
    plan.englishDone = true;
    plan.debatesDone = true;
    plan.selfDevDone = true;
    plan.scriptDone = true;
    saveState(state);
    return plan as T;
  }

  // Tasks
  if (path === '/api/tasks' && method === 'GET') return state.tasks as T;
  if (path === '/api/tasks' && method === 'POST') {
    if (!body.title?.trim() || !body.deadlineAt?.trim()) {
      throw new Error('Вкажіть назву завдання та обов’язковий дедлайн');
    }
    const task: PersonalTaskItem = {
      id: ++state.nextId,
      title: body.title.trim(),
      track: body.track || 'general',
      scheduledDate: body.scheduledDate || today,
      deadlineAt: body.deadlineAt,
      note: body.note || null,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    state.tasks.push(task);
    saveState(state);
    return task as T;
  }
  if (path.startsWith('/api/tasks/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx !== -1) {
      state.tasks[idx] = { ...state.tasks[idx], ...body };
      saveState(state);
      return state.tasks[idx] as T;
    }
    throw new Error('Завдання не знайдено');
  }
  if (path.startsWith('/api/tasks/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Debates
  if (path === '/api/debates' && method === 'GET') return state.debates as T;
  if (path === '/api/debates' && method === 'POST') {
    const item: DebateItem = {
      id: ++state.nextId,
      date: body.date || today,
      topic: String(body.topic || '').trim(),
      partnerOrFormat: body.partnerOrFormat || null,
      durationMinutes: Number(body.durationMinutes || 60),
      insights: String(body.insights || '').trim(),
      newPhrases: body.newPhrases || null,
      completed: true,
      createdAt: new Date().toISOString(),
    };
    state.debates.unshift(item);
    const plan = ensureTodayPlan(state);
    plan.debatesDone = true;
    state.notes.unshift({
      id: ++state.nextId,
      date: item.date,
      track: 'debates',
      title: `Дебати (${item.durationMinutes} хв): ${item.topic}`,
      content: `${item.insights}${item.newPhrases ? `\n\nКлючові фрази: ${item.newPhrases}` : ''}`,
    });
    saveState(state);
    return item as T;
  }
  if (path.startsWith('/api/debates/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.debates = state.debates.filter((d) => d.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Self-dev ("Щось нове")
  if (path === '/api/self-dev' && method === 'GET') return state.selfDevEntries as T;
  if (path === '/api/self-dev' && method === 'POST') {
    const insightText = String(body.insight || '').trim();
    if (!insightText) {
      throw new Error('Напиши коротку нотатку для розділу «Щось нове»');
    }
    const item: SelfDevEntryItem = {
      id: ++state.nextId,
      date: body.date || today,
      title: String(body.title || '').trim() || 'Щось нове',
      category: body.category || 'щось нове',
      insight: insightText,
      actionStep: body.actionStep || null,
      sourceRef: body.sourceRef || null,
      createdAt: new Date().toISOString(),
    };
    state.selfDevEntries.unshift(item);
    const plan = ensureTodayPlan(state);
    plan.selfDevDone = true;
    plan.readingDone = true;
    state.notes.unshift({
      id: ++state.nextId,
      date: item.date,
      track: 'self_dev',
      title: item.title,
      content: `${item.insight}${item.actionStep ? `\n\nНаступний крок: ${item.actionStep}` : ''}`,
    });
    saveState(state);
    return item as T;
  }
  if (path.startsWith('/api/self-dev/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.selfDevEntries = state.selfDevEntries.filter((e) => e.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Words (Manual only)
  if (path === '/api/words' && method === 'GET') {
    return state.words.map((w) => ({
      ...w,
      readingUk: w.readingUk || ipaOrWordToUkrainianReading(w.en, w.ipa),
    })) as T;
  }
  if (path === '/api/words/preview' && method === 'POST') {
    const en = String(body.en || '').trim();
    let ipa = '';
    let partOfSpeech = '';
    let audioUrl = '';
    try {
      const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(en)}`);
      if (r.ok) {
        const json = (await r.json()) as Array<{
          phonetic?: string;
          phonetics?: Array<{ text?: string; audio?: string }>;
          meanings?: Array<{ partOfSpeech?: string }>;
        }>;
        const first = json[0];
        ipa = first?.phonetic || first?.phonetics?.find((p) => p.text)?.text || '';
        audioUrl = first?.phonetics?.find((p) => p.audio)?.audio || '';
        partOfSpeech = first?.meanings?.[0]?.partOfSpeech || '';
      }
    } catch {
      // offline fallback
    }
    return {
      duplicate: state.words.find((w) => w.en.toLowerCase() === en.toLowerCase()) || null,
      preview: {
        enNormalized: en,
        spellingWarning: null,
        translationMatch: true,
        suggestedTranslationUk: null,
        ipa,
        readingUk: ipaOrWordToUkrainianReading(en, ipa),
        audioUrl,
        isIpaAiGenerated: false,
        partOfSpeech,
        examples: [],
        collocations: [],
        similarMistakes: [],
        zipfScore: 4.2,
        frequencyLabel: 'Інколи',
        isNgsl: false,
        spokenUsage: 'інколи',
        isAiEstimated: false,
        register: 'нейтральне',
        dataSource: ipa ? 'free_dictionary' : 'manual',
        suggestedCategories: [{ name: 'B2–C1', type: 'рівень' }],
        synonyms: [],
        antonyms: [],
      },
    } as T;
  }
  if (path === '/api/words' && method === 'POST') {
    const en = String(body.en || '').trim();
    const uk = String(body.uk || '').trim();
    const dup = state.words.find((w) => w.en.toLowerCase() === en.toLowerCase());
    if (dup && !body.allowAppendMeaning) {
      throw new Error(`Слово «${dup.en}» вже є у словнику.`);
    }
    if (dup && body.allowAppendMeaning) {
      dup.uk = `${dup.uk}; ${uk}`;
      saveState(state);
      return dup as T;
    }
    const created: WordItem = {
      id: ++state.nextId,
      en,
      uk,
      whereFound: body.whereFound || null,
      ipa: body.ipa || null,
      readingUk: body.readingUk || ipaOrWordToUkrainianReading(en, body.ipa),
      audioUrl: body.audioUrl || null,
      partOfSpeech: body.partOfSpeech || null,
      examplesJson: Array.isArray(body.examples) ? body.examples : [],
      collocationsJson: Array.isArray(body.collocations) ? body.collocations : [],
      antonymsJson: Array.isArray(body.antonyms) ? body.antonyms : [],
      similarMistakesJson: [],
      zipfScore: body.zipfScore ?? null,
      frequencyLabel: body.frequencyLabel || 'Інколи',
      isNgsl: Boolean(body.isNgsl),
      spokenUsage: body.spokenUsage || 'інколи',
      isAiEstimated: false,
      isIpaAiGenerated: false,
      needsReview: false,
      register: body.register || 'нейтральне',
      dataSource: body.dataSource || 'manual',
      status: 'нове',
      correctDaysJson: [],
      sentenceSuccessCount: 0,
      createdAt: new Date().toISOString(),
      synonyms: Array.isArray(body.synonyms) ? body.synonyms : [],
      categories: Array.isArray(body.categories) ? body.categories : [],
      card: {
        due: new Date().toISOString(),
        scheduledDays: 0,
        reps: 0,
        lapses: 0,
        state: 0,
      },
    };
    state.words.unshift(created);
    saveState(state);
    return created as T;
  }
  if (path.startsWith('/api/words/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      state.words[idx] = { ...state.words[idx], ...body };
      saveState(state);
      return state.words[idx] as T;
    }
    throw new Error('Слово не знайдено');
  }
  if (path.startsWith('/api/words/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.words = state.words.filter((w) => w.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Flashcards
  if (path === '/api/cards/due' && method === 'GET') {
    const now = Date.now();
    const due = state.words
      .filter((w) => !w.card?.due || new Date(w.card.due).getTime() <= now)
      .map((w) => ({
        word: { ...w, readingUk: w.readingUk || ipaOrWordToUkrainianReading(w.en, w.ipa) },
        card: w.card || { due: new Date().toISOString(), scheduledDays: 0, reps: 0, lapses: 0 },
      }));
    return due as T;
  }
  if (path.startsWith('/api/cards/') && path.endsWith('/review') && method === 'POST') {
    const wordId = Number(path.split('/')[3]);
    const w = state.words.find((x) => x.id === wordId);
    if (!w) throw new Error('Картку не знайдено');
    const rating = Number(body.rating || 3);
    const days = rating === 1 ? 0 : rating === 2 ? 1 : rating === 3 ? 3 : 7;
    const nextDue = new Date(Date.now() + days * 86400000).toISOString();
    w.card = {
      due: nextDue,
      scheduledDays: days,
      reps: (w.card?.reps || 0) + 1,
      lapses: rating === 1 ? (w.card?.lapses || 0) + 1 : w.card?.lapses || 0,
      state: rating === 1 ? 3 : 2,
    };
    w.status = rating === 1 ? 'не знаю' : rating >= 3 ? 'вивчила' : 'вчу';
    saveState(state);
    return { card: w.card, word: w } as T;
  }

  if (path === '/api/lessons' && method === 'GET') return buildLessons(state) as T;
  if (path.startsWith('/api/lessons/') && path.endsWith('/complete') && method === 'POST') {
    const lessonId = Number(path.split('/')[3]);
    if (!state.completedLessonIds.includes(lessonId)) {
      state.completedLessonIds.push(lessonId);
    }
    const plan = ensureTodayPlan(state);
    plan.englishDone = true;
    saveState(state);
    return { englishDone: true } as T;
  }

  if (path === '/api/english/daily-pack' && method === 'GET') {
    return buildLocalDailyPack() as T;
  }

  if (path === '/api/exercises/attempt' && method === 'POST') {
    return { ok: true } as T;
  }

  if (path === '/api/exercises/generate-passage' && method === 'POST') {
    const pack = buildLocalDailyPack();
    const sample = [...pack.newWords.slice(0, 3), ...pack.reviewWords.slice(0, 3)];
    const hintStr = sample.map((w) => `${w.en} (${w.uk})`).join(', ');
    if (body.direction === 'en_to_uk') {
      return {
        titleEn: 'Daily Argument & Subtext',
        textEn:
          'Although she had anticipated resistance before the meeting began, she now realizes how smoothly the conversation unfolds when every point rests on clear evidence.',
      } as T;
    }
    return {
      titleUk: 'Мікс часів та слова зі словника',
      textUk: `Хоча ще місяць тому ми сумнівалися, чи зміниться наш підхід до складних розмов, сьогодні стає очевидно, наскільки впевненіше ми звучатимемо, якщо будемо звертати увагу на точність прийменників і артиклів.${hintStr ? ` (Обов’язкові слова: ${hintStr})` : ''} Чи замислювалася ти, на чому саме будується переконлива відповідь?`,
      usedWords: sample.map((w) => w.en),
      idealEn:
        'Although a month ago we doubted whether our approach to complex conversations would change, today it is becoming clear how much more confident we will sound if we pay attention to accurate prepositions and articles. Have you wondered what a persuasive answer is actually built on?',
      notesUk: 'Зверни увагу на узгодження часів і прийменник on у кінці непрямого питання.',
    } as T;
  }

  if (path === '/api/exercises/check-translation' && method === 'POST') {
    const userTranslation = String(body.userTranslation || '').trim();
    return {
      overallSummaryUk: 'Локальна перевірка: порівняй свій варіант з еталоном і перевір прийменники, артиклі та зсув часів.',
      sentences: [
        {
          status: 'blue',
          original: userTranslation,
          correction: userTranslation,
          explanation_uk: 'У статичному режимі детальний AI-розбір працює при підключеному сервері. Перевір порядок слів у питаннях та артиклі.',
          rule: 'Мікс часів та порядок слів B2→C1',
          alternatives: [],
        },
      ],
    } as T;
  }

  if (path === '/api/exercises/generate-question-drill' && method === 'POST') {
    const items: QuestionDrillItem[] = [
      {
        id: 'lq1',
        promptUk: 'Чи не здається тобі, що ми обговорюємо цю тему вже понад годину?',
        hintWords: state.words.slice(0, 2).map((w) => w.en),
        grammarFocusUk: 'Заперечне питання + Present Perfect Continuous',
        idealEn: "Don't you think we've been discussing this topic for over an hour?",
        ruleUk: 'Для тривалої дії дотепер вживаємо Present Perfect Continuous.',
      },
      {
        id: 'lq2',
        promptUk: 'Чи не підкажеш, на чому саме ґрунтується цей висновок?',
        hintWords: ['be based on'],
        grammarFocusUk: 'Непряме питання + прийменник у кінці',
        idealEn: 'Could you tell me what this conclusion is based on?',
        ruleUk: 'У непрямому питанні порядок слів прямий, а прийменник on стоїть у кінці.',
      },
      {
        id: 'lq3',
        promptUk: 'Хто саме запропонував змінити формат до того, як почалася зустріч?',
        hintWords: ['suggest + -ing'],
        grammarFocusUk: 'Питання до підмета + Past Perfect',
        idealEn: 'Who suggested changing the format before the meeting had started?',
        ruleUk: 'У питанні до підмета (Who suggested...) не ставимо did.',
      },
    ];
    return { items } as T;
  }

  if (path === '/api/exercises/check-question' && method === 'POST') {
    const userAnswer = String(body.userAnswer || '').trim();
    const idealEn = String(body.idealEn || '').trim();
    const exact = userAnswer.toLowerCase().replace(/[.?!]+$/, '') === idealEn.toLowerCase().replace(/[.?!]+$/, '');
    const res: SingleTranslationCheckResult = {
      isCorrect: exact,
      correctedEn: idealEn,
      explanationUk: exact
        ? 'Ідеально! Правильний порядок слів і граматика питання.'
        : `Правильний переклад: «${idealEn}». Перевір допоміжне дієслово, порядок слів після питального слова та прийменники.`,
      ruleUk: body.grammarFocusUk || 'Структура англійського запитання',
      alternatives: [idealEn],
    };
    return res as T;
  }

  if (path === '/api/exercises/generate-phrase-drill' && method === 'POST') {
    const userPhrases = state.words
      .filter((w) => w.en.includes(' '))
      .map(
        (w, i): PhraseDrillItem => ({
          id: `up_${i}`,
          phraseEn: w.en,
          ipa: w.ipa || '',
          readingUk: w.readingUk || ipaOrWordToUkrainianReading(w.en, w.ipa),
          meaningUk: w.uk,
          situationUk: 'Фраза з твого словника / фідбеку репетитора',
          promptUk: `Переклади з цією фразою: «У цьому обговоренні важливо врахувати "${w.uk}"»`,
          idealEn: `In this discussion, it is important to keep "${w.en}" in mind.`,
          usageNoteUk: 'Перевір точний прийменник у фразі.',
          fromUserDictionary: true,
        })
      );
    const defaults: PhraseDrillItem[] = [
      {
        id: 'lp_1',
        phraseEn: 'be at odds with',
        ipa: '/bi æt ɒdz wɪð/',
        readingUk: 'бі ет ОДЗ віз',
        meaningUk: 'суперечити, розходитися в поглядах',
        situationUk: 'Дебати та рецензії',
        promptUk: 'Його нова позиція повністю суперечить попереднім заявам.',
        idealEn: 'His new stance is completely at odds with his previous statements.',
        usageNoteUk: 'Обов’язковий прийменник with.',
        fromUserDictionary: false,
      },
      {
        id: 'lp_2',
        phraseEn: 'read between the lines',
        ipa: '/riːd bɪˈtwiːn ðə laɪnz/',
        readingUk: 'рід бі-ТВІН зе ЛАЙНЗ',
        meaningUk: 'читати між рядків',
        situationUk: 'Аналіз фільмів і діалогів',
        promptUk: 'Щоб зрозуміти підтекст цієї сцени, доведеться читати між рядків.',
        idealEn: 'To grasp the subtext of this scene, you have to read between the lines.',
        usageNoteUk: 'Артикль the перед lines обов’язковий.',
        fromUserDictionary: false,
      },
    ];
    const items: PhraseDrillItem[] = userPhrases.length >= 5 ? userPhrases : [...userPhrases, ...defaults];
    return { items } as T;
  }

  if (path === '/api/exercises/check-phrase' && method === 'POST') {
    const userAnswer = String(body.userAnswer || '').trim();
    const idealEn = String(body.idealEn || '').trim();
    const exact = userAnswer.toLowerCase().replace(/[.?!]+$/, '') === idealEn.toLowerCase().replace(/[.?!]+$/, '');
    return {
      isCorrect: exact,
      correctedEn: idealEn,
      explanationUk: exact
        ? 'Чудово! Фраза вжита природно та точно.'
        : `Еталонний варіант: «${idealEn}». Перевір, чи збережено точний прийменник і граматичну форму фрази.`,
      ruleUk: body.phraseEn || 'Сталі фрази та прийменники',
      alternatives: [idealEn],
    } as T;
  }

  if (path === '/api/tutor-feedback' && method === 'GET') {
    return (state.tutorFeedbacks || []) as T;
  }
  if (path === '/api/tutor-feedback' && method === 'POST') {
    const rawText = String(body.rawText || '').trim();
    const structured = extractStructuredTutorFeedback(rawText);

    const previousSet = new Set<string>();
    for (const prev of state.tutorFeedbacks || []) {
      for (const pw of prev.wordsToAddJson || []) {
        if (pw?.en) previousSet.add(pw.en.trim().toLowerCase());
      }
    }
    for (const w of state.words) {
      previousSet.add(w.en.trim().toLowerCase());
    }

    const foundCount = structured.wordsToLearn.length;
    let skippedPreviousCount = 0;
    const added: TutorFeedbackItem['wordsToAddJson'] = [];

    for (const item of structured.wordsToLearn) {
      const key = item.en.trim().toLowerCase();
      if (!key) continue;
      if (previousSet.has(key)) {
        skippedPreviousCount += 1;
        continue;
      }
      previousSet.add(key);
      const readingUk = item.readingUk || ipaOrWordToUkrainianReading(item.en);
      state.words.unshift({
        id: ++state.nextId,
        en: item.en,
        uk: item.uk || 'уточнити переклад',
        whereFound: `Фідбек репетитора (${today})`,
        ipa: null,
        readingUk,
        audioUrl: null,
        partOfSpeech: item.en.includes(' ') ? 'фраза / вираз' : null,
        examplesJson: item.exampleEn ? [{ en: item.exampleEn, uk: item.uk || '' }] : [],
        collocationsJson: [],
        antonymsJson: [],
        similarMistakesJson: [],
        zipfScore: null,
        frequencyLabel: 'Інколи',
        isNgsl: false,
        spokenUsage: 'інколи',
        isAiEstimated: false,
        isIpaAiGenerated: false,
        needsReview: false,
        register: 'нейтральне',
        dataSource: 'tutor_feedback',
        status: 'нове',
        correctDaysJson: [],
        sentenceSuccessCount: 0,
        createdAt: new Date().toISOString(),
        card: { due: new Date().toISOString(), scheduledDays: 0, reps: 0, lapses: 0, state: 0 },
      });
      added.push({
        en: item.en,
        uk: item.uk || 'уточнити переклад',
        ipa: '',
        readingUk,
        isPhrase: item.en.includes(' '),
        reasonUk: item.reasonUk,
        ...(item.exampleEn ? { exampleEn: item.exampleEn } : {}),
      });
    }

    for (const rule of structured.rules) {
      if (!rule.wrongEn || rule.wrongEn === '—') continue;
      state.mistakes.unshift({
        id: ++state.nextId,
        originalText: `Фідбек репетитора (${today}) · ${rule.titleUk}`.slice(0, 220),
        userFragment: rule.wrongEn,
        correction: rule.betterEn,
        explanationUk: rule.ruleUk,
        ruleUk: rule.drillEn ? `Drill: ${rule.drillEn}` : rule.titleUk,
        resolved: false,
        createdAt: new Date().toISOString(),
      });
    }

    const processedCount = added.length;
    const fb: TutorFeedbackItem = {
      id: ++state.nextId,
      date: today,
      source: 'web',
      rawText,
      summaryUk: `Проаналізовано новий фідбек: знайдено ${foundCount} слів/виразів, опрацьовано ${processedCount} та сформовано ${structured.rules.length} правил у стилі репетитора.`,
      nextLessonTopicUk:
        structured.titleHintUk ||
        structured.grammarFocus.slice(0, 2).join(' · ') ||
        'Закріплення нових слів і правил зауважень репетитора',
      grammarFocusJson:
        structured.grammarFocus.length > 0
          ? structured.grammarFocus
          : ['Дієслово-зв’язка am / is / are', 'Збереження Past Simple у розповіді'],
      recommendationsJson:
        structured.recommendations.length > 0
          ? structured.recommendations
          : ['Відпрацювати всі слова з нового фідбеку у 5 вправах', 'Проговорити дрили вголос'],
      rulesJson: structured.rules,
      wordsToRepeatJson: [],
      wordsToAddJson: added,
      foundCount,
      processedCount,
      skippedPreviousCount,
      createdAt: new Date().toISOString(),
    };
    state.tutorFeedbacks = [fb, ...(state.tutorFeedbacks || [])];
    saveState(state);
    return {
      feedback: fb,
      addedWords: added,
      repeatedWords: [],
      rules: structured.rules,
      foundCount,
      processedCount,
      skippedPreviousCount,
    } as T;
  }
  if (path.startsWith('/api/tutor-feedback/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.tutorFeedbacks = (state.tutorFeedbacks || []).filter((f) => f.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/screenwriting' && method === 'GET') {
    return {
      breakdowns: FAMOUS_SCREENPLAY_ANALYSES,
      analysisNotes: state.screenplayNotes,
    } as T;
  }
  if (path === '/api/screenwriting/analysis-note' && method === 'POST') {
    const created: ScreenplayAnalysisNoteItem = {
      id: ++state.nextId,
      filmTitle: String(body.filmTitle || '').trim(),
      date: body.date || today,
      observations: String(body.observations || '').trim(),
      keyTakeaway: body.keyTakeaway || null,
      createdAt: new Date().toISOString(),
    };
    state.screenplayNotes.unshift(created);
    const plan = ensureTodayPlan(state);
    plan.scriptDone = true;
    state.notes.unshift({
      id: ++state.nextId,
      date: created.date,
      track: 'screenwriting',
      title: `Сценарій: ${created.filmTitle}`,
      content: `${created.observations}${created.keyTakeaway ? `\n\nГоловний прийом: ${created.keyTakeaway}` : ''}`,
    });
    saveState(state);
    return created as T;
  }
  if (path.startsWith('/api/screenwriting/analysis-note/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.screenplayNotes = state.screenplayNotes.filter((n) => n.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Notes
  if (path === '/api/notes' && method === 'GET') return state.notes as T;
  if (path === '/api/notes' && method === 'POST') {
    const created: LocalNoteItem = {
      id: ++state.nextId,
      date: body.date || today,
      track: body.track || 'general',
      title: body.title || null,
      content: String(body.content || '').trim(),
    };
    state.notes.unshift(created);
    saveState(state);
    return created as T;
  }
  if (path.startsWith('/api/notes/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.notes = state.notes.filter((n) => n.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/mistakes' && method === 'GET') return state.mistakes as T;
  if (path === '/api/progress' && method === 'GET') {
    return {
      today,
      plans: state.plans,
      statusCounts: {
        нове: state.words.filter((w) => w.status === 'нове').length,
        'не знаю': state.words.filter((w) => w.status === 'не знаю').length,
        вчу: state.words.filter((w) => w.status === 'вчу').length,
        вивчила: state.words.filter((w) => w.status === 'вивчила').length,
        знаю: state.words.filter((w) => w.status === 'знаю').length,
      },
      newWordsWeek: state.words.length,
      lessonsCompleted: state.completedLessonIds.length,
      accuracyByType: [],
      hardestWords: state.words.filter((w) => w.status === 'не знаю').slice(0, 6),
      debates: {
        totalMinutes: state.debates.reduce((s, d) => s + d.durationMinutes, 0),
        sessionsCount: state.debates.length,
        recent: state.debates.slice(0, 6),
      },
      selfDev: {
        entriesCount: state.selfDevEntries.length,
        recent: state.selfDevEntries.slice(0, 6),
      },
      screenwriting: {
        analysesCount: state.screenplayNotes.length,
      },
      tasksCompleted: state.tasks.filter((t) => t.completed).length,
      tasksOpen: state.tasks.filter((t) => !t.completed).length,
    } as T;
  }

  if (path === '/api/telegram/status' && method === 'GET') {
    return {
      link: {
        linkCode: null,
        telegramUserId: null,
        telegramUsername: null,
        connectedAt: null,
        reminderTime: state.telegramReminderTime,
      },
      botUsername: APP_CONFIG.telegramBotUsername,
      webhookConfigured: false,
      digestPreview: buildDigestPreview(state),
    } as T;
  }
  if (path === '/api/telegram/reminder' && method === 'POST') {
    state.telegramReminderTime = body.reminderTime || '20:00';
    saveState(state);
    return { reminderTime: state.telegramReminderTime } as T;
  }
  if (path === '/api/telegram/send-digest' && method === 'POST') {
    return {
      sent: false,
      previewOnly: true,
      digest: buildDigestPreview(state),
    } as T;
  }

  if (path === '/api/backup' && method === 'GET') {
    return state as T;
  }

  throw new Error('Ця функція потребує підключеного бекенд-сервера (налаштовується у Налаштуваннях).');
}

export function exportLocalBackupJson(): string {
  return JSON.stringify(loadState(), null, 2);
}

export function importLocalBackupJson(jsonText: string) {
  const parsed = JSON.parse(jsonText) as Partial<LocalStoreState>;
  const current = loadState();
  const merged: LocalStoreState = {
    ...current,
    ...parsed,
    user: parsed.user || current.user,
  };
  saveState(merged);
}
