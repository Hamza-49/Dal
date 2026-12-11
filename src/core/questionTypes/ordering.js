// ترتيب المراحل — لا تصحيح قبل «تأكيد الإجابة»، وبعدها تُعلَّم العناصر الخارجة عن موضعها.
import { textOf, shuffleIds } from './shared.js';

export const meta = {
    id: 'ordering',
    label: 'ترتيب المراحل',
    graded: true,
    needsConfirm: true,
};

export function needsConfirm() {
    return true;
}

export function emptyAnswer(question) {
    return { order: shuffleIds((question.items || []).map((item) => item.id), Math.random) };
}

export function isComplete(question, answer) {
    const order = (answer && answer.order) || [];
    return order.length === (question.items || []).length;
}

export function grade(question, answer) {
    const order = (answer && answer.order) || [];
    const expected = question.correctOrder || [];
    const items = expected.map((id, index) => ({
        id,
        text: textOf(question.items, id),
        ok: order[index] === id,
        placed: textOf(question.items, order[index]),
        position: index + 1,
    }));
    const ok = order.length === expected.length && order.every((id, index) => id === expected[index]);
    return {
        ok,
        items,
        givenText: order.map((id) => textOf(question.items, id)).filter(Boolean).join(' ← '),
        expectedText: expected.map((id) => textOf(question.items, id)).filter(Boolean).join(' ← '),
    };
}

export function feedback(question, answer, result) {
    if (result.ok) {
        return { verdict: 'ok', statement: '', reason: question.explain || '', mistake: '' };
    }
    const notes = question.stepNotes
        ? (question.correctOrder || []).map((id) => ({ text: textOf(question.items, id), note: question.stepNotes[id] || '' }))
        : null;
    return {
        verdict: 'bad',
        statement: `الترتيب الصحيح: ${result.expectedText}`,
        reason: question.explain || '',
        mistake: question.commonError || '',
        steps: notes,
    };
}

export function shuffle(question, rand) {
    const ids = (question.items || []).map((item) => item.id);
    return { items: shuffleIds(ids, rand) };
}
