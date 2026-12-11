import { bankIds } from './errorBankEngine.js';

// Engine logic: pure functions, no React, no DOM.
// Everything that decides correctness, question order, the mistakes bank and
// the dashboard lives here so it can be tested on its own.


/* ------------------------------------------------------------ progress --- */

export function emptySubjectProgress() {
    return { done: {}, bank: {}, best: {}, seen: {}, run: null, history: [], attempts: 0, xp: 0, points: 0, spent: 0, sessions: 0 };
}


/** Number of teaching flashcards in a subject (they are not graded questions). */
export function cardCount(subject) {
    const cards = (subject && subject.flashcards) || [];
    if (cards.length) return cards.length;
    return ((subject && subject.questions) || []).filter((question) => question.type === 'flashcard').length;
}

/** Number of graded questions in a subject, flashcards excluded. */
export function questionCount(subject) {
    return ((subject && subject.questions) || []).filter((question) => question.type !== 'flashcard').length;
}

export const STATE_LABELS = { strong: 'قوة', ok: 'متوسط', weak: 'ضعف', gap: 'فجوة', locked: 'مقفل' };

/** Per-axis figures for the subject dashboard. */
export function axisStats(subject, progress) {
    const done = (progress && progress.done) || {};
    const rows = (subject.axes || []).map((axis) => ({
        id: axis.id,
        title: axis.title,
        goal: axis.goal || '',
        locked: Boolean(axis.locked),
        lockNote: axis.lockNote || '',
        total: 0,
        answered: 0,
        correct: 0,
        accuracy: 0,
        coverage: 0,
        state: axis.locked ? 'locked' : 'gap',
    }));
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const question of subject.questions || []) {
        // Flashcards ride in the same list but are not graded questions: they
        // must not inflate axis totals or coverage.
        if (question.type === 'flashcard') continue;
        const row = byId.get(question.axis);
        if (!row) continue;
        row.total += 1;
        const outcome = done[question.id];
        if (outcome !== undefined) {
            row.answered += 1;
            if (outcome === 1) row.correct += 1;
        }
    }
    for (const row of rows) {
        if (row.locked) continue;
        row.accuracy = row.answered ? row.correct / row.answered : 0;
        row.coverage = row.total ? row.answered / row.total : 0;
        if (!row.answered || row.coverage < 0.5) row.state = 'gap';
        else if (row.accuracy < 0.6) row.state = 'weak';
        else if (row.accuracy >= 0.8) row.state = 'strong';
        else row.state = 'ok';
    }
    return rows;
}

const STATE_RANK = { weak: 0, gap: 1, ok: 2, strong: 3 };

/** Review plan: weakest axis first, then gaps, then the rest. */
export function reviewPlan(stats) {
    const sorted = stats.filter((row) => !row.locked).sort((a, b) => (STATE_RANK[a.state] - STATE_RANK[b.state])
        || (a.accuracy - b.accuracy)
        || (a.coverage - b.coverage));
    const percent = (value) => `${Math.round(value * 100)}%`;
    return sorted.map((row) => {
        let text;
        if (row.state === 'weak') {
            text = `ابدأ بالمحور «${row.title}»: دقتك فيه ${percent(row.accuracy)} من ${row.answered} أسئلة مُجابة. راجع أسئلته في وضع التدريب، ثم أعد بنك الأخطاء.`;
        } else if (row.state === 'gap') {
            text = `المحور «${row.title}» ناقص التغطية: أجبت عن ${row.answered} من ${row.total} سؤالاً. أكمل أسئلته قبل الحكم على مستواك.`;
        } else if (row.state === 'ok') {
            text = `المحور «${row.title}» في المتوسط (${percent(row.accuracy)}). أعد الأسئلة التي أخطأت فيها فقط.`;
        } else {
            text = `المحور «${row.title}» قوة (${percent(row.accuracy)}). لا تعده الآن، خصّص الوقت لما هو أضعف.`;
        }
        return { id: row.id, title: row.title, state: row.state, text };
    });
}

export function subjectTotals(subject, progress) {
    // Graded questions only: flashcards live in subject.questions too, and
    // counting them as questions overstates every total on the dashboard.
    const questions = (subject.questions || []).filter((question) => question.type !== 'flashcard');
    const done = (progress && progress.done) || {};
    let answered = 0;
    let correct = 0;
    for (const question of questions) {
        const outcome = done[question.id];
        if (outcome === undefined) continue;
        answered += 1;
        if (outcome === 1) correct += 1;
    }
    return {
        questions: questions.length,
        flashcards: cardCount(subject),
        answered,
        correct,
        accuracy: answered ? correct / answered : 0,
        bank: bankIds(progress).length,
        attempts: (progress && progress.attempts) || 0,
    };
}
