import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalState } from '@instinct/files';
import {
    bankIds,
    planRun,
    emptySubjectProgress,
    examMinutesFor,
    isCorrect,
    recordOutcome,
    xpFor,
} from './index.js';
import { allSubjects, getSubject, mixedPool, questionKey, setCustomSubjects, splitKey, subjects } from '../storage/contentLoader';
import { validateSubjectData } from './schemaValidator.js';

const KEY = 'study.v1';
const BLANK = { v: 1, subj: {}, lastSubject: null, custom: [], overrides: {}, hidden: [] };

const CODE_PREFIX = 'STUDY1-';

export function encodeProgress(state) {
    const source = state && state.subj ? state : BLANK;
    const bytes = new TextEncoder().encode(JSON.stringify(source));
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return CODE_PREFIX + b64;
}

function readCode(text) {
    const clean = String(text || '').replace(/\s+/g, '');
    if (!clean) return { error: 'لم تلصق أي رمز بعد.' };
    const body = clean.replace(/^STUDY1-?/i, '');
    if (body.length < 8) return { error: 'الرمز قصير جدًا، تأكد أنك نسخته كاملًا.' };
    const b64 = body.replace(/-/g, '+').replace(/_/g, '/');
    let bin;
    try {
        bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    } catch (error) {
        return { error: 'الرمز فيه حروف غير متوقعة، أعد نسخه كاملًا من جديد.' };
    }
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    let parsed;
    try {
        parsed = JSON.parse(new TextDecoder().decode(bytes));
    } catch (error) {
        return { error: 'الرمز تالف، أعد نسخه من الجهاز اللي صدّرته منه.' };
    }
    if (!parsed || parsed.v !== 1 || !parsed.subj || typeof parsed.subj !== 'object') {
        return { error: 'هذا ليس رمز حفظ من هذا الموقع.' };
    }
    return {
        state: {
            v: 1,
            subj: parsed.subj,
            lastSubject: parsed.lastSubject || null,
            custom: Array.isArray(parsed.custom) ? parsed.custom : [],
        },
    };
}

export function describeCode(state) {
    const map = state && state.subj ? state : {};
    let answers = 0;
    let bank = 0;
    let xp = 0;
    let points = 0;
    for (const id of Object.keys(map)) {
        const draft = map[id] || {};
        answers += Object.keys(draft.done || {}).length;
        bank += Object.keys(draft.bank || {}).length;
        xp += draft.xp || 0;
        points += draft.points || 0;
    }
    return { answers, bank, xp, points, subjects: Object.keys(map).length };
}

export const StudyContext = createContext(null);

export function useStudy() {
    return useContext(StudyContext);
}

export const MODE_LABELS = {
    practice: 'تدريب',
    exam: 'امتحان موقوت',
    bank: 'بنك الأخطاء',
    quick: 'تحدي 5 دقائق',
    flash: 'بطاقات سريعة',
    mixed: 'جولة مختلطة',
};

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function ensureSubject(map, id) {
    if (!map[id]) map[id] = emptySubjectProgress();
    const draft = { ...emptySubjectProgress(), ...map[id] };
    if (typeof draft.xp !== 'number') draft.xp = 0;
    if (typeof draft.points !== 'number') draft.points = 0;
    if (typeof draft.spent !== 'number') draft.spent = 0;
    if (typeof draft.sessions !== 'number') draft.sessions = 0;
    map[id] = draft;
    return draft;
}

function awardAnswer(map, subjectId, question, ok, streak, attemptId) {
    const draft = ensureSubject(map, subjectId);
    recordOutcome(draft, question, ok, attemptId);
    if (ok) {
        draft.points += 1;
        draft.xp += xpFor(streak);
    }
    return draft;
}

export function scoreRun(run, resolve) {
    let answered = 0;
    let correct = 0;
    const rows = [];
    for (const key of run.order) {
        const found = resolve(key);
        if (!found) continue;
        const given = run.answers[key];
        const done = given !== undefined;
        const ok = done && isCorrect(found.question, given);
        if (done) answered += 1;
        if (ok) correct += 1;
        rows.push({ key, subject: found.subject, question: found.question, given, answered: done, ok });
    }
    const total = run.order.length || 1;
    return { answered, correct, total, percent: Math.round((correct / total) * 100), rows };
}

export function scoreBySubject(run, resolve) {
    const map = new Map();
    for (const key of run.order) {
        const found = resolve(key);
        if (!found) continue;
        const id = found.subject.id;
        if (!map.has(id)) map.set(id, { id, title: found.subject.title, total: 0, correct: 0, answered: 0 });
        const row = map.get(id);
        row.total += 1;
        const given = run.answers[key];
        if (given !== undefined) {
            row.answered += 1;
            if (isCorrect(found.question, given)) row.correct += 1;
        }
    }
    return [...map.values()];
}

function normalizeFlashcardsToQuestions(subj) {
    const existing = Array.isArray(subj.questions) ? subj.questions : [];
    const existingIds = new Set(existing.map((q) => q.id));
    const cards = Array.isArray(subj.flashcards) ? subj.flashcards : [];
    const extra = [];
    cards.forEach((card, idx) => {
        const cardId = card.id || `${subj.id}-fc-${idx + 1}`;
        if (!existingIds.has(cardId)) {
            extra.push({
                id: cardId,
                type: 'flashcard',
                axis: card.axis || card.moduleId || ((subj.axes && subj.axes[0] && subj.axes[0].id) || ''),
                difficulty: 1,
                front: card.front,
                back: card.back,
                tags: card.tags || [],
            });
        }
    });
    return extra.length ? [...existing, ...extra] : existing;
}

export function useStudyState() {
    const [stored, setStored, saved] = useLocalState(KEY, BLANK);
    const ready = saved ? saved.ready !== false : true;
    const savedMessage = saved && saved.message ? saved.message : '';
    const [data, setData] = useState(BLANK);
    const custom = data && Array.isArray(data.custom) ? data.custom : [];
    const [run, setRun] = useState(null);
    const [axisId, setAxisId] = useState(null);
    const [hydrated, setHydrated] = useState(false);
    const hydratedOnce = useRef(false);

    const overrides = data && data.overrides ? data.overrides : {};
    const hidden = data && Array.isArray(data.hidden) ? data.hidden : [];

    useMemo(() => setCustomSubjects(custom), [custom]);
    const all = useMemo(() => {
        setCustomSubjects(custom);
        return allSubjects()
            .filter((s) => hidden.indexOf(s.id) === -1)
            .map((s) => {
                const patch = overrides[s.id] || {};
                const axisTitles = patch.axisTitles || {};
                return {
                    ...s,
                    title: patch.title || s.title,
                    name: patch.title || s.name,
                    code: patch.code !== undefined ? patch.code : s.code,
                    description: patch.description !== undefined ? patch.description : s.description,
                    axes: (s.axes || []).map((axis) => (axisTitles[axis.id] ? { ...axis, title: axisTitles[axis.id] } : axis)),
                    custom: Boolean(s.custom),
                    fromFile: Boolean(s.fromFile),
                    hiddenHere: false,
                    questions: normalizeFlashcardsToQuestions(s),
                };
            });
    }, [custom, overrides, hidden]);

    const hiddenSubjects = useMemo(() => {
        if (!hidden.length) return [];
        setCustomSubjects(custom);
        return allSubjects()
            .filter((s) => hidden.indexOf(s.id) !== -1)
            .map((s) => ({ id: s.id, title: (overrides[s.id] || {}).title || s.title, fileName: s.fileName || '', fromFile: Boolean(s.fromFile) }));
    }, [custom, overrides, hidden]);

    useEffect(() => {
        if (!ready || hydratedOnce.current) return;
        hydratedOnce.current = true;
        setHydrated(true);
        const next = stored && stored.subj ? { ...stored } : { ...BLANK };
        if (!Array.isArray(next.custom)) next.custom = [];
        setData(next);
        const id = next.lastSubject;
        const savedRun = id && next.subj[id] ? next.subj[id].run : null;
        if (savedRun && savedRun.order && savedRun.order.length && !savedRun.finished) {
            setRun(savedRun);
        }
    }, [ready, stored]);

    const commit = useCallback((next) => {
        setData(next);
        setStored(next);
    }, [setStored]);

    const mutateSubjects = useCallback((mutate) => {
        const base = data && data.subj ? data.subj : {};
        const subj = clone(base);
        mutate(subj);
        const next = { v: 1, subj, lastSubject: (data && data.lastSubject) || null, custom };
        setData(next);
        setStored(next);
        return next;
    }, [custom, data, setStored]);

    const resolve = useCallback((key) => {
        const { subjectId, questionId } = splitKey(key);
        const subject = all.find((s) => s.id === subjectId) || getSubject(subjectId);
        if (!subject) return null;
        const pool = normalizeFlashcardsToQuestions(subject);
        const question = pool.find((item) => item.id === questionId);
        if (!question) return null;
        return { subject: { ...subject, questions: pool }, question };
    }, [all]);

    const subjectId = (data && data.lastSubject) || (all[0] ? all[0].id : (subjects[0] ? subjects[0].id : null));
    const subject = useMemo(() => {
        if (!subjectId) return null;
        return all.find((s) => s.id === subjectId) || getSubject(subjectId) || null;
    }, [all, subjectId]);

    const progress = useMemo(() => {
        if (!subjectId || !data.subj || !data.subj[subjectId]) return emptySubjectProgress();
        return { ...emptySubjectProgress(), ...data.subj[subjectId] };
    }, [data, subjectId]);

    const progressOf = useCallback((id) => {
        const map = (data && data.subj) || {};
        return { ...emptySubjectProgress(), ...(map[id] || {}) };
    }, [data]);

    const openAxis = useCallback((id) => {
        setAxisId(id);
    }, []);

    const openSubject = useCallback((id) => {
        const base = data && data.subj ? data.subj : {};
        commit({ v: 1, subj: clone(base), lastSubject: id, custom });
    }, [commit, custom, data]);

    const startRun = useCallback((options = {}) => {
        const mode = options.mode || 'practice';
        const primaryId = options.subjectId || subjectId || (all[0] ? all[0].id : null);
        const rawPrimary = primaryId ? (all.find((s) => s.id === primaryId) || getSubject(primaryId)) : null;
        const primary = rawPrimary ? { ...rawPrimary, questions: normalizeFlashcardsToQuestions(rawPrimary) } : null;

        let entries = [];
        let difficulty = options.difficulty || 0;
        let axis = options.axis || 'all';
        let count = options.count || 0;

        // A session scoped to every subject (the mixed review screen with "كل المواد")
        // draws from all subjects, whatever its mode.
        const global = mode === 'mixed' || (options.global === true && (mode === 'quick' || mode === 'exam'));
        if (global) {
            entries = mixedPool().map((question) => ({ question, subjectId: question.__subjectId }));
            difficulty = options.difficulty || 0;
            axis = 'all';
            count = options.count || 10;
        } else {
            if (!primary) return null;
            const progressNow = (data.subj && data.subj[primary.id]) || emptySubjectProgress();
            let pool = primary.questions || [];

            if (mode === 'bank') {
                const ids = new Set(bankIds(progressNow));
                pool = pool.filter((question) => ids.has(question.id));
            } else if (mode === 'flash') {
                pool = pool.filter((question) => question.type === 'flashcard');
                if (axis && axis !== 'all') {
                    pool = pool.filter((question) => question.axis === axis);
                }
            } else if (options.quizId) {
                // The quiz holds a bank: draw questionCount of it, or the whole bank.
                const quiz = (primary.quizzes || []).find((item) => item.id === options.quizId);
                const ids = Array.isArray(quiz && quiz.questions) ? quiz.questions : [];
                pool = ids.map((id) => pool.find((question) => question.id === id)).filter(Boolean);
                if (!pool.length && quiz && quiz.axis) {
                    pool = (primary.questions || []).filter((q) => q.axis === quiz.axis);
                }
                // A chosen level filters the bank and scales the draw:
                // easy = questionCount, medium x1.2, advanced x1.5, mixed = questionCount.
                const LEVELS = { easy: 1, medium: 2, hard: 3 };
                const level = LEVELS[options.level] ? options.level : 'mixed';
                const base = quiz && quiz.questionCount ? quiz.questionCount : pool.length;
                const factor = level === 'medium' ? 1.2 : level === 'hard' ? 1.5 : 1;
                difficulty = LEVELS[level] || 0;
                count = quiz && quiz.questionCount
                    ? Math.ceil(base * factor)
                    : (level === 'mixed' ? 0 : Math.ceil(base * factor));
                axis = 'all';
            } else if (axis && axis !== 'all') {
                pool = pool.filter((question) => question.axis === axis);
            }

            entries = pool.map((question) => ({ question, subjectId: primary.id }));
        }

        // Per-subject seen times, keyed by question id for the draw.
        const seenMap = {};
        const seenOf = (id) => ((data.subj && data.subj[id] && data.subj[id].seen) || {});
        for (const entry of entries) {
            const when = seenOf(entry.subjectId)[entry.question.id];
            if (typeof when === 'number' && !(seenMap[entry.question.id] > when)) {
                seenMap[entry.question.id] = when;
            }
        }

        const runOptions = (level) => ({
            mode: global ? 'mixed' : mode,
            difficulty: level,
            axis: options.quizId ? 'all' : axis,
            count,
            seed: String(Date.now()),
            seen: seenMap,
        });
        let queue = planRun(entries.map((entry) => entry.question), runOptions(difficulty));
        if (!queue.length && difficulty) queue = planRun(entries.map((entry) => entry.question), runOptions(0));
        if (!queue.length) return null;

        const byId = new Map(entries.map((entry) => [entry.question.id, entry.subjectId]));
        const now = Date.now();
        const minutes = options.minutes || (mode === 'quick' ? 5 : mode === 'mixed' ? 10 : mode === 'flash' ? 0 : examMinutesFor(queue.length));
        const timed = mode === 'exam' || mode === 'quick' || Boolean(options.minutes);
        const nextRun = {
            subjectId: mode === 'mixed' ? primaryId : primary.id,
            mode,
            quizId: options.quizId || null,
            difficulty,
            axis: options.quizId ? ((primary.quizzes || []).find((q) => q.id === options.quizId)?.axis || 'all') : axis,
            order: queue.map((question) => questionKey(byId.get(question.id) || primary.id, question.id)),
            i: 0,
            answers: {},
            counted: {},
            streak: 0,
            xp: 0,
            points: 0,
            attemptId: `a${now}`,
            startedAt: now,
            endsAt: timed && minutes > 0 ? now + minutes * 60000 : null,
            limitMs: timed && minutes > 0 ? minutes * 60000 : null,
            finished: false,
        };
        setRun(nextRun);
        mutateSubjects((subj) => {
            const id = nextRun.subjectId || primaryId;
            if (id) ensureSubject(subj, id).run = nextRun;
        });
        return nextRun;
    }, [all, data, mutateSubjects, subjectId]);

    const recordAnswer = useCallback((given) => {
        if (!run || run.finished) return;
        const found = resolve(run.order[run.i]);
        if (!found) return;
        const key = run.order[run.i];
        const ok = isCorrect(found.question, given);
        const countNow = run.mode !== 'exam' && !run.counted[key];
        const streak = countNow ? (ok ? (run.streak || 0) + 1 : 0) : (run.streak || 0);
        const nextRun = {
            ...run,
            answers: { ...run.answers, [key]: given },
            counted: countNow ? { ...run.counted, [key]: 1 } : run.counted,
            streak,
            xp: countNow && ok ? (run.xp || 0) + xpFor(streak) : (run.xp || 0),
            points: countNow && ok ? (run.points || 0) + 1 : (run.points || 0),
        };
        setRun(nextRun);
        mutateSubjects((subj) => {
            const primary = nextRun.subjectId || found.subject.id;
            ensureSubject(subj, primary).run = nextRun;
            const owner = ensureSubject(subj, found.subject.id);
            owner.seen = { ...(owner.seen || {}), [found.question.id]: Date.now() };
            if (countNow) awardAnswer(subj, found.subject.id, found.question, ok, streak, nextRun.attemptId);
        });
    }, [mutateSubjects, resolve, run]);

    const finish = useCallback(() => {
        if (!run || run.finished) return;
        const now = Date.now();
        const elapsed = Math.max(0, now - (run.startedAt || now));
        const exam = run.mode === 'exam';
        const counted = { ...run.counted };
        const pending = exam
            ? run.order.filter((key) => run.answers[key] !== undefined && !run.counted[key])
            : [];
        for (const key of pending) counted[key] = 1;
        let runXp = run.xp || 0;
        let runPoints = run.points || 0;
        let streak = run.streak || 0;
        const awards = [];
        for (const key of pending) {
            const found = resolve(key);
            if (!found) continue;
            const ok = isCorrect(found.question, run.answers[key]);
            streak = ok ? streak + 1 : 0;
            if (ok) {
                runXp += xpFor(streak);
                runPoints += 1;
            }
            awards.push({ subjectId: found.subject.id, question: found.question, ok, streak });
        }
        const nextRun = { ...run, finished: true, endedAt: now, counted, streak, xp: runXp, points: runPoints };
        const attemptRow = {
            id: run.attemptId || `a${now}`,
            at: now,
            subjectId: run.subjectId || (run.order[0] ? splitKey(run.order[0]).subjectId : ''),
            quizId: run.quizId || null,
            axisId: run.axis && run.axis !== 'all' ? run.axis : null,
            mode: run.mode,
            total: run.order.length,
            correct: 0,
            seconds: Math.round(elapsed / 1000),
        };
        setRun(nextRun);
        mutateSubjects((subj) => {
            const scored = scoreRun(nextRun, resolve);
            attemptRow.correct = scored.correct;
            attemptRow.answered = scored.answered;
            attemptRow.percent = scored.percent;
            const perSubject = new Map();
            for (const key of nextRun.order) {
                const found = resolve(key);
                if (!found) continue;
                perSubject.set(found.subject.id, (perSubject.get(found.subject.id) || 0) + 1);
            }
            for (const award of awards) awardAnswer(subj, award.subjectId, award.question, award.ok, award.streak, nextRun.attemptId);
            const totalQuestions = nextRun.order.length || 1;
            for (const [id, share] of perSubject) {
                const draft = ensureSubject(subj, id);
                draft.spent += Math.round((elapsed * share) / totalQuestions);
                draft.sessions += 1;
            }
            const primary = nextRun.subjectId || (nextRun.order[0] ? splitKey(nextRun.order[0]).subjectId : null);
            if (primary) {
                const draft = ensureSubject(subj, primary);
                const history = Array.isArray(draft.history) ? draft.history : [];
                draft.history = [attemptRow, ...history].slice(0, 40);
                draft.run = nextRun;
                draft.attempts += 1;
                if (nextRun.quizId) {
                    const score = scoreRun(nextRun, resolve);
                    const previous = draft.best[nextRun.quizId] || [0, 0];
                    draft.best[nextRun.quizId] = [Math.max(previous[0] || 0, score.percent), (previous[1] || 0) + 1];
                }
            }
        });
    }, [mutateSubjects, resolve, run]);

    const advance = useCallback(() => {
        if (!run) return;
        if (run.i + 1 >= run.order.length) {
            finish();
            return;
        }
        const nextRun = { ...run, i: run.i + 1 };
        setRun(nextRun);
        mutateSubjects((subj) => {
            const id = nextRun.subjectId || splitKey(nextRun.order[0]).subjectId;
            if (id) ensureSubject(subj, id).run = nextRun;
        });
    }, [finish, mutateSubjects, run]);

    const goTo = useCallback((index) => {
        if (!run) return;
        const target = Math.max(0, Math.min(run.order.length - 1, index));
        const nextRun = { ...run, i: target };
        setRun(nextRun);
        mutateSubjects((subj) => {
            const id = nextRun.subjectId || splitKey(nextRun.order[0]).subjectId;
            if (id) ensureSubject(subj, id).run = nextRun;
        });
    }, [mutateSubjects, run]);

    const clearRun = useCallback(() => {
        if (!run) return;
        setRun(null);
        mutateSubjects((subj) => {
            for (const id of Object.keys(subj)) if (subj[id] && subj[id].run) subj[id].run = null;
        });
    }, [mutateSubjects, run]);

    const addToBankById = useCallback((subjectId, questionId) => {
        mutateSubjects((subj) => {
            const draft = ensureSubject(subj, subjectId);
            addToBank(draft, questionId);
        });
    }, [mutateSubjects]);

    const resetSubject = useCallback((id) => {
        mutateSubjects((subj) => {
            subj[id] = { ...emptySubjectProgress(), run: null };
        });
        setRun(null);
    }, [mutateSubjects]);

    const addSubject = useCallback((raw) => {
        const taken = all.map((subject) => subject.id);
        const outcome = validateSubjectData(raw, { takenIds: taken });
        if (!outcome.ok) return outcome;
        commit({ ...data, custom: [...custom, { ...outcome.subject, custom: true }] });
        return outcome;
    }, [all, commit, custom, data]);

    const removeSubject = useCallback((id) => {
        const isCustom = custom.some((subject) => subject.id === id);
        if (!isCustom) {
            // A subject that comes from a file cannot be deleted from the browser.
            // Hide it here and leave the file alone.
            const nextHidden = (data && Array.isArray(data.hidden) ? data.hidden : []).slice();
            if (nextHidden.indexOf(id) === -1) nextHidden.push(id);
            commit({ ...data, hidden: nextHidden });
            return;
        }
        commit({ ...data, custom: custom.filter((subject) => subject.id !== id) });
    }, [commit, custom, data]);

    const editSubject = useCallback((id, patch) => {
        const next = { ...(data && data.overrides ? data.overrides : {}) };
        next[id] = { ...(next[id] || {}), ...patch };
        commit({ ...data, overrides: next });
    }, [commit, data]);

    const showSubject = useCallback((id) => {
        const list = (data && Array.isArray(data.hidden) ? data.hidden : []).filter((row) => row !== id);
        commit({ ...data, hidden: list });
    }, [commit, data]);

    const totals = useMemo(() => {
        const map = data && data.subj ? data.subj : {};
        let xp = 0;
        let points = 0;
        let spent = 0;
        let sessions = 0;
        for (const id of Object.keys(map)) {
            xp += map[id].xp || 0;
            points += map[id].points || 0;
            spent += map[id].spent || 0;
            sessions += map[id].sessions || 0;
        }
        return { xp, points, spent, sessions, subjects: Object.keys(map).length };
    }, [data]);

    const storageBlocked = Boolean(savedMessage);
    const exportCode = useCallback(() => encodeProgress(data), [data]);
    const checkCode = useCallback((text) => {
        const read = readCode(text);
        if (read.error) return { ok: false, error: read.error };
        return { ok: true, summary: describeCode(read.state) };
    }, []);
    const applyCode = useCallback((text) => {
        const read = readCode(text);
        if (read.error) return { ok: false, error: read.error };
        const summary = describeCode(read.state);
        commit(read.state);
        hydratedOnce.current = true;
        setHydrated(true);
        const id = read.state.lastSubject;
        const savedRun = id && read.state.subj[id] ? read.state.subj[id].run : null;
        setRun(savedRun && savedRun.order && savedRun.order.length && !savedRun.finished ? savedRun : null);
        return { ok: true, summary };
    }, [commit]);

    return {
        ready,
        hydrated,
        savedMessage,
        storageBlocked,
        exportCode,
        checkCode,
        applyCode,
        data,
        subject,
        subjectId,
        progress,
        run,
        totals,
        openSubject,
        openAxis,
        axisId,
        progressOf,
        startRun,
        recordAnswer,
        advance,
        goTo,
        finish,
        clearRun,
        addToBank: addToBankById,
        resetSubject,
        resolve,
        allSubjects: all,
        addSubject,
        removeSubject,
        editSubject,
        showSubject,
        hiddenSubjects,
    };
}
