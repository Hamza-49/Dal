// صح أو خطأ — العبارة الخاطئة تُصحح بعبارة صحيحة، لا بكلمة «خطأ».
import { shuffleIds } from './shared.js';

export const meta = {
    id: 'truefalse',
    label: 'صح أو خطأ',
    graded: true,
    needsConfirm: false,
};

export function needsConfirm() {
    return false;
}

export function emptyAnswer() {
    return { value: null };
}

export function isComplete(question, answer) {
    return Boolean(answer) && typeof answer.value === 'boolean';
}

export function grade(question, answer) {
    const given = answer ? answer.value : null;
    const ok = given === question.answer;
    return {
        ok,
        items: [],
        givenText: given === null ? 'بدون إجابة' : given ? 'صحيح' : 'خطأ',
        expectedText: question.answer ? 'صحيح' : 'خطأ',
    };
}

export function feedback(question, answer, result) {
    const statement = question.correctedStatement || '';
    const reason = question.answer
        ? question.trueReason || question.explain || ''
        : question.falseReason || question.explain || '';
    if (result.ok) {
        return { verdict: 'ok', statement: '', reason: question.trueReason || question.explain || reason, mistake: '' };
    }
    return {
        verdict: 'bad',
        statement,
        reason: question.falseReason || question.explain || '',
        mistake: question.commonError || '',
    };
}

export function shuffle() {
    return null;
}
