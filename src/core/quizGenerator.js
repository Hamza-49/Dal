import { difficultyOf, factOf } from './gradingEngine.js';

// Engine logic: pure functions, no React, no DOM.
// Everything that decides correctness, question order, the mistakes bank and
// the dashboard lives here so it can be tested on its own.


/* --------------------------------------------------------------- order --- */

function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function hashSeed(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

export function seededShuffle(list, seed) {
    const random = mulberry32(hashSeed(String(seed)));
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        const swap = out[i];
        out[i] = out[j];
        out[j] = swap;
    }
    return out;
}

/** Right-hand column order for a matching question; stable for a given question. */
export function rightOrder(question) {
    const pairs = question.pairs || [];
    return seededShuffle(pairs.map((_pair, index) => index), `${question.id}:right`);
}

/** Starting order for an ordering question: scrambled, never already solved. */
export function initialOrder(question) {
    const items = question.items || [];
    const base = items.map((_item, index) => index);
    for (let attempt = 0; attempt < 6; attempt += 1) {
        const shuffled = seededShuffle(base, `${question.id}:order:${attempt}`);
        if (shuffled.some((value, index) => value !== index)) return shuffled;
    }
    return base.slice().reverse();
}

/**
 * Spreads questions so that two questions about the same fact are never
 * neighbours. Picks from the fact with the most remaining questions, then the
 * next fact; a repeat is only possible when one fact outnumbers all others.
 */
export function interleaveByFact(questions) {
    const groups = new Map();
    for (const question of questions) {
        const key = factOf(question);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(question);
    }
    for (const group of groups.values()) group.sort((a, b) => difficultyOf(a) - difficultyOf(b));
    let remaining = [...groups.entries()].map(([key, list]) => ({ key, list: list.slice() }));
    const out = [];
    let previous = null;
    while (remaining.length) {
        remaining.sort((a, b) => (b.list.length - a.list.length)
            || (difficultyOf(a.list[0]) - difficultyOf(b.list[0]))
            || a.key.localeCompare(b.key));
        const pick = remaining.find((group) => group.key !== previous) || remaining[0];
        out.push(pick.list.shift());
        previous = pick.key;
        remaining = remaining.filter((group) => group.list.length);
    }
    return out;
}

/** Round-robin across axes so a mixed set never comes from one axis only. */
export function mixByAxis(questions, limit) {
    const groups = new Map();
    for (const question of questions) {
        if (!groups.has(question.axis)) groups.set(question.axis, []);
        groups.get(question.axis).push(question);
    }
    const buckets = [...groups.entries()].map(([key, list]) => ({ key, list: list.slice() }));
    const out = [];
    while (buckets.some((bucket) => bucket.list.length) && (!limit || out.length < limit)) {
        for (const bucket of buckets) {
            if (!bucket.list.length) continue;
            out.push(bucket.list.shift());
            if (limit && out.length >= limit) break;
        }
    }
    return out;
}

/**
 * Builds the ordered question list for a run.
 * mode: 'practice' | 'exam' | 'quick' | 'bank' | 'flash'
 */
export function buildQueue(pool, options = {}) {
    const { mode = 'practice', difficulty = 0, axis = 'all', count = 0, seed = '' } = options;
    let list = pool.filter((question) => {
        if (axis && axis !== 'all' && question.axis !== axis) return false;
        if (difficulty && difficultyOf(question) !== Number(difficulty)) return false;
        if (mode === 'flash' && question.type !== 'flashcard') return false;
        return true;
    });

    if (mode === 'quick') {
        const mixed = mixByAxis(seededShuffle(list, `${seed}:quick`), count || 10);
        return interleaveByFact(mixed);
    }
    if (mode === 'flash') {
        return seededShuffle(list, `${seed}:flash`);
    }
    list = list.slice().sort((a, b) => difficultyOf(a) - difficultyOf(b));
    const ordered = interleaveByFact(list);
    return count > 0 ? ordered.slice(0, count) : ordered;
}

/* -------------------------------------------------------------- draw --- */

/** The concept a question belongs to, used to spread a draw over the axis. */
export function conceptOf(question) {
    return question.conceptId || question.objectiveId || factOf(question);
}

/** When a question was last answered, or null when it was never seen. */
export function seenAt(seen, id) {
    const value = seen ? seen[id] : undefined;
    return typeof value === 'number' ? value : null;
}

/**
 * Unseen questions first, then the least recently seen, then a stable random
 * tiebreak. This is the preference order a draw works from.
 */
export function preferenceOrder(pool, options = {}) {
    const { seen = {}, seed = '' } = options;
    const random = mulberry32(hashSeed(`${seed}:draw`));
    const rows = (pool || []).map((question) => ({
        question,
        seen: seenAt(seen, question.id),
        tie: random(),
    }));
    rows.sort((a, b) => {
        const aUnseen = a.seen === null ? 0 : 1;
        const bUnseen = b.seen === null ? 0 : 1;
        if (aUnseen !== bUnseen) return aUnseen - bUnseen;
        if (a.seen !== null && b.seen !== null && a.seen !== b.seen) return a.seen - b.seen;
        return a.tie - b.tie;
    });
    return rows.map((row) => row.question);
}

/**
 * Draws one attempt from a bank.
 * - never repeats a question inside the same draw;
 * - draws at most the bank size, so a short bank is never padded;
 * - prefers questions the student has not answered yet, and reuses the least
 *   recently seen only once the unseen pool cannot fill the draw;
 * - spreads the draw across concepts, then across difficulty levels.
 * Flashcards are left out of every scored draw; mode 'flash' is the only one
 * that keeps them.
 */
export function drawQuestions(bank, options = {}) {
    const { count = 0, seen = {}, seed = '', mode = 'practice' } = options;
    const keepCards = mode === 'flash';
    const unique = new Map();
    for (const question of bank || []) {
        if (!question || !question.id) continue;
        const isCard = question.type === 'flashcard';
        if (keepCards ? !isCard : isCard) continue;
        if (!unique.has(question.id)) unique.set(question.id, question);
    }
    const pool = [...unique.values()];
    if (!pool.length) return [];
    const wanted = count > 0 ? Math.min(Math.floor(count), pool.length) : pool.length;
    if (wanted <= 0) return [];

    const ordered = preferenceOrder(pool, { seen, seed });
    const unseen = ordered.filter((question) => seenAt(seen, question.id) === null);
    const candidates = unseen.length >= wanted ? unseen : ordered;

    const chosen = [];
    const conceptUse = new Map();
    const diffUse = new Map();
    const taken = new Set();
    while (chosen.length < wanted) {
        let best = null;
        let bestScore = null;
        for (let index = 0; index < candidates.length; index += 1) {
            const question = candidates[index];
            if (taken.has(question.id)) continue;
            const score = [
                conceptUse.get(conceptOf(question)) || 0,
                diffUse.get(difficultyOf(question)) || 0,
                index,
            ];
            const better = !bestScore
                || score[0] < bestScore[0]
                || (score[0] === bestScore[0] && score[1] < bestScore[1])
                || (score[0] === bestScore[0] && score[1] === bestScore[1] && score[2] < bestScore[2]);
            if (better) {
                best = question;
                bestScore = score;
            }
        }
        if (!best) break;
        taken.add(best.id);
        chosen.push(best);
        const concept = conceptOf(best);
        conceptUse.set(concept, (conceptUse.get(concept) || 0) + 1);
        const level = difficultyOf(best);
        diffUse.set(level, (diffUse.get(level) || 0) + 1);
    }
    return chosen;
}

/**
 * The whole plan for one run: filter the pool, draw from the bank, then order
 * the drawn questions so two neighbours never share a fact.
 */
export function planRun(pool, options = {}) {
    const { mode = 'practice', difficulty = 0, axis = 'all', count = 0, seed = '', seen = {} } = options;
    const filtered = (pool || []).filter((question) => {
        if (axis && axis !== 'all' && question.axis !== axis) return false;
        if (difficulty && difficultyOf(question) !== Number(difficulty)) return false;
        return true;
    });
    if (mode === 'flash') {
        return seededShuffle(drawQuestions(filtered, { seen, seed, mode: 'flash' }), `${seed}:flash`);
    }
    if (mode === 'quick' || mode === 'mixed') {
        // Drop cards before the axis spread so the draw still fills the count.
        const graded = filtered.filter((question) => question.type !== 'flashcard');
        const spread = mixByAxis(preferenceOrder(graded, { seen, seed }), count || 10);
        return interleaveByFact(drawQuestions(spread, { count: count || 10, seen, seed }));
    }
    return interleaveByFact(drawQuestions(filtered, { count, seen, seed, mode }));
}

/* ---------------------------------------------------------------- misc --- */

export function formatClock(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function examMinutesFor(count) {
    return Math.max(3, Math.ceil((count || 1) * 1.5));
}

export function percent(value) {
    return `${Math.round((value || 0) * 100)}%`;
}
