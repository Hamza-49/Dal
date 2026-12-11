// The registry. Every screen asks this file for a type by name, so adding a
// type later is one file plus one line here.
import * as qcm from './qcm.js';
import * as truefalse from './truefalse.js';
import * as ordering from './ordering.js';
import * as matching from './matching.js';
import * as fill from './fill.js';
import * as caseType from './case.js';
import * as flashcard from './flashcard.js';

export const TYPES = {
    qcm,
    truefalse,
    ordering,
    matching,
    fill,
    case: caseType,
    flashcard,
};

export const TYPE_ORDER = ['qcm', 'truefalse', 'ordering', 'matching', 'fill', 'case', 'flashcard'];

export function typeOf(question) {
    return TYPES[(question && question.type) || ''] || null;
}

export function labelOf(question) {
    if (question && question.type === 'qcm' && question.multiple) return 'اختيار متعدد';
    const module = typeOf(question);
    return module ? module.meta.label : (question && question.type) || '';
}

export function isGraded(question) {
    const module = typeOf(question);
    return Boolean(module && module.meta.graded);
}

export function needsConfirm(question) {
    const module = typeOf(question);
    return Boolean(module && module.needsConfirm(question));
}

export function emptyAnswer(question) {
    const module = typeOf(question);
    return module ? module.emptyAnswer(question) : null;
}

export function isComplete(question, answer) {
    const module = typeOf(question);
    return module ? module.isComplete(question, answer) : false;
}

export function grade(question, answer) {
    const module = typeOf(question);
    if (!module) return { ok: false, items: [], givenText: '', expectedText: '' };
    return module.grade(question, answer);
}

export function feedback(question, answer, result) {
    const module = typeOf(question);
    return module ? module.feedback(question, answer, result) : { verdict: 'note', statement: '', reason: '', mistake: '' };
}

export function scramble(question, rand) {
    const module = typeOf(question);
    return module ? module.shuffle(question, rand) : null;
}
