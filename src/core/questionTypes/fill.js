// إملاء الفراغات — يقبل أكثر من صيغة صحيحة، ولا يصحح قبل ملء كل الفراغات.
import { answerMatches, shuffleIds } from './shared.js';

export const meta = {
    id: 'fill',
    label: 'إملاء الفراغات',
    graded: true,
    needsConfirm: true,
};

export function needsConfirm() {
    return true;
}

export function emptyAnswer() {
    return { blanks: {} };
}

export function isComplete(question, answer) {
    const values = (answer && answer.blanks) || {};
    return (question.blanks || []).every((blank) => String(values[blank.id] || '').trim().length > 0);
}

export function grade(question, answer) {
    const values = (answer && answer.blanks) || {};
    const items = (question.blanks || []).map((blank) => {
        const given = String(values[blank.id] || '').trim();
        const accepted = blank.answers || [];
        const ok = accepted.some((expected) => answerMatches(given, expected));
        return { id: blank.id, ok, given: given || '—', expectedText: accepted[0] || '' };
    });
    const ok = items.length > 0 && items.every((row) => row.ok);
    return {
        ok,
        items,
        givenText: items.map((row) => row.given).join(' / '),
        expectedText: items.map((row) => row.expectedText).join(' / '),
    };
}

export function feedback(question, answer, result) {
    if (result.ok) {
        return { verdict: 'ok', statement: '', reason: question.explain || '', mistake: '' };
    }
    const wrong = result.items.filter((row) => !row.ok).map((row) => `${row.expectedText}`);
    return {
        verdict: 'bad',
        statement: `الصيغة الصحيحة: ${wrong.join(' / ')}`,
        reason: question.explain || '',
        mistake: question.commonError || '',
    };
}

export function shuffle(question, rand) {
    const bank = question.wordBank || [];
    if (!bank.length) return null;
    const shuffleWords = !question.settings || question.settings.shuffleWords !== false;
    const ids = bank.map((word) => word.id);
    return { words: shuffleWords ? shuffleIds(ids, rand) : ids };
}
