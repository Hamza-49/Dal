// اختيار من متعدد — تصحيح فوري في السؤال أحادي الجواب، وبعد التأكيد في متعدد الجواب.
import { sameSet, textOf, shuffleIds } from './shared.js';

export const meta = {
    id: 'qcm',
    label: 'اختيار من متعدد',
    graded: true,
    needsConfirm: false,
};

export function needsConfirm(question) {
    return Boolean(question.multiple);
}

export function emptyAnswer() {
    return { selected: [] };
}

export function isComplete(question, answer) {
    return Array.isArray(answer && answer.selected) && answer.selected.length > 0;
}

export function grade(question, answer) {
    const selected = (answer && answer.selected) || [];
    const expected = question.answer || [];
    const ok = sameSet(selected, expected);
    const items = (question.options || []).map((option) => ({
        id: option.id,
        text: option.text,
        ok: expected.indexOf(option.id) !== -1,
        picked: selected.indexOf(option.id) !== -1,
    }));
    return {
        ok,
        items,
        givenText: selected.map((id) => textOf(question.options, id)).filter(Boolean).join(' / '),
        expectedText: expected.map((id) => textOf(question.options, id)).filter(Boolean).join(' / '),
    };
}

export function feedback(question, answer, result) {
    if (result.ok) {
        return { verdict: 'ok', statement: '', reason: question.explain || '', mistake: '' };
    }
    return {
        verdict: 'bad',
        statement: result.expectedText ? `الجواب الصحيح: ${result.expectedText}` : '',
        reason: question.reasonWrong || question.explain || '',
        mistake: question.commonError || '',
        notes: question.notes || '',
    };
}

export function shuffle(question, rand) {
    const ids = (question.options || []).map((option) => option.id);
    return { options: shuffleIds(ids, rand) };
}
