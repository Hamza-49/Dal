// Grading is a thin layer over the seven type modules: this file keeps the
// names the rest of the app already imports, and the type modules own the
// rules. Nothing here touches React or the DOM.

import { normalizeArabic, levenshtein, answerMatches } from './questionTypes/shared.js';
import { TYPES, TYPE_ORDER, typeOf, labelOf, isGraded, needsConfirm, emptyAnswer, isComplete, grade, feedback } from './questionTypes/index.js';

export { normalizeArabic, levenshtein, answerMatches, emptyAnswer, isComplete, needsConfirm, isGraded, feedback };

export const DIFFICULTY_LABELS = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };

export const TYPE_LABELS = TYPE_ORDER.reduce((acc, id) => {
    acc[id] = TYPES[id].meta.label;
    return acc;
}, {});

export function factOf(question) {
    return question.fact || question.id;
}

export function difficultyOf(question) {
    return Number(question.difficulty) || 1;
}

export function typeLabel(question) {
    return labelOf(question);
}

/** The answer the question itself calls correct, in the payload shape the type uses. */
export function modelAnswer(question) {
    switch (question.type) {
        case 'qcm':
        case 'case': {
            if (question.type === 'qcm') return { selected: (question.answer || []).slice() };
            const parts = {};
            for (const part of question.questions || []) parts[part.id] = (part.answer || []).slice();
            return { parts };
        }
        case 'truefalse':
            return { value: Boolean(question.answer) };
        case 'ordering':
            return { order: (question.correctOrder || []).slice() };
        case 'matching': {
            const links = {};
            for (const pair of question.pairs || []) links[pair.term] = pair.definition;
            return { links };
        }
        case 'fill': {
            const blanks = {};
            for (const blank of question.blanks || []) blanks[blank.id] = (blank.answers || [])[0] || '';
            return { blanks };
        }
        case 'flashcard':
            return { known: true };
        default:
            return null;
    }
}

export function isCorrect(question, answer) {
    if (!typeOf(question)) return false;
    return grade(question, answer).ok;
}

/** The right answer written out for the correction panel. */
export function correctSummary(question) {
    if (!typeOf(question)) return '';
    return grade(question, modelAnswer(question)).expectedText;
}

/** What the reader actually answered, written out for the correction list. */
export function describeAnswer(question, answer) {
    if (answer === undefined || answer === null) return 'بدون إجابة';
    if (!typeOf(question)) return '';
    return grade(question, answer).givenText || 'بدون إجابة';
}
