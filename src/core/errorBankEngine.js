// Engine logic: pure functions, no React, no DOM.
// Everything that decides correctness, question order, the mistakes bank and
// the dashboard lives here so it can be tested on its own.

/**
 * The mistakes bank. A wrong answer enters it; the question leaves only after
 * two correct answers in two separate attempts, so a second correct answer in
 * the same run cannot clear it.
 */
export function recordOutcome(progress, question, ok, attemptId) {
    progress.done[question.id] = ok ? 1 : -1;
    const bank = progress.bank || (progress.bank = {});
    const runs = progress.bankRuns || (progress.bankRuns = {});
    if (!ok) {
        bank[question.id] = 0;
        runs[question.id] = attemptId || null;
        return progress;
    }
    if (bank[question.id] === undefined) return progress;
    if (attemptId && runs[question.id] === attemptId) return progress;
    bank[question.id] += 1;
    runs[question.id] = attemptId || null;
    if (bank[question.id] >= 2) {
        delete bank[question.id];
        delete runs[question.id];
    }
    return progress;
}

/** The manual button: a question the reader wants to keep reviewing. */
export function addToBank(progress, questionId) {
    const bank = progress.bank || (progress.bank = {});
    if (bank[questionId] === undefined) bank[questionId] = 0;
    return progress;
}

export function bankIds(progress) {
    return Object.keys((progress && progress.bank) || {});
}

export function bankStreak(progress, questionId) {
    const value = progress && progress.bank ? progress.bank[questionId] : undefined;
    return typeof value === 'number' ? value : null;
}
