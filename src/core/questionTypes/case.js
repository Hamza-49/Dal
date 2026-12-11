// الحالة التطبيقية — الوقائع في عمود، والأسئلة الفرعية تُجاب كلها ثم تُصحح بتأكيد واحد.
import { sameSet, textOf, shuffleIds } from './shared.js';

export const meta = {
    id: 'case',
    label: 'حالة تطبيقية',
    graded: true,
    needsConfirm: true,
};

export function needsConfirm() {
    return true;
}

export function emptyAnswer(question) {
    const parts = {};
    for (const part of question.questions || []) parts[part.id] = [];
    return { parts };
}

export function isComplete(question, answer) {
    const parts = (answer && answer.parts) || {};
    return (question.questions || []).every((part) => Array.isArray(parts[part.id]) && parts[part.id].length > 0);
}

export function gradePart(question, answer, partId) {
    const part = (question.questions || []).find((row) => row.id === partId);
    if (!part) return null;
    const parts = (answer && answer.parts) || {};
    const selected = parts[part.id] || [];
    const ok = sameSet(selected, part.answer || []);
    return {
        ok,
        id: part.id,
        givenText: selected.map((id) => textOf(part.options, id)).filter(Boolean).join(' / '),
        expectedText: (part.answer || []).map((id) => textOf(part.options, id)).filter(Boolean).join(' / '),
        reason: part.reasoning || '',
    };
}

export function grade(question, answer) {
    const parts = (question.questions || []).map((part) => gradePart(question, answer, part.id)).filter(Boolean);
    const ok = parts.length > 0 && parts.every((row) => row.ok);
    return {
        ok,
        items: parts.map((row) => ({ id: row.id, ok: row.ok, given: row.givenText, expectedText: row.expectedText })),
        givenText: parts.map((row) => row.givenText).join(' / '),
        expectedText: parts.map((row) => row.expectedText).join(' / '),
        parts,
    };
}

export function feedback(question, answer, result) {
    const part = (question.questions || []).find((row) => {
        const graded = (result.parts || []).find((row2) => row2.id === row.id);
        return graded && !graded.ok;
    });
    if (result.ok) {
        return { verdict: 'ok', statement: '', reason: question.explain || '', mistake: '' };
    }
    return {
        verdict: 'bad',
        statement: part ? `الجواب الصحيح: ${(result.parts || []).find((row) => row.id === part.id).expectedText}` : '',
        reason: (part && part.reasoning) || question.explain || '',
        mistake: question.commonError || '',
    };
}

export function shuffle(question, rand) {
    const parts = {};
    for (const part of question.questions || []) {
        parts[part.id] = shuffleIds((part.options || []).map((option) => option.id), rand);
    }
    return { parts };
}
