// الربط — الطرفان مخلوطان، والتعريفات المضللة لا تدخل في التصحيح.
import { textOf, shuffleIds } from './shared.js';

export const meta = {
    id: 'matching',
    label: 'الربط',
    graded: true,
    needsConfirm: true,
};

export function needsConfirm() {
    return true;
}

export function emptyAnswer() {
    return { links: {} };
}

export function isComplete(question, answer) {
    const links = (answer && answer.links) || {};
    const terms = (question.terms || []).map((term) => term.id);
    return terms.every((id) => Boolean(links[id]));
}

export function grade(question, answer) {
    const links = (answer && answer.links) || {};
    const pairs = question.pairs || [];
    const expectedOf = (termId) => {
        const pair = pairs.find((row) => row.term === termId);
        return pair ? pair.definition : '';
    };
    const items = (question.terms || []).map((term) => {
        const expected = expectedOf(term.id);
        return {
            id: term.id,
            text: term.text,
            ok: links[term.id] === expected,
            placed: textOf(question.definitions, links[term.id]),
            expectedText: textOf(question.definitions, expected),
        };
    });
    const ok = items.length > 0 && items.every((row) => row.ok);
    return {
        ok,
        items,
        givenText: items.filter((row) => row.placed).map((row) => `${row.text} ← ${row.placed}`).join('، '),
        expectedText: items.map((row) => `${row.text} ← ${row.expectedText}`).join('، '),
    };
}

export function feedback(question, answer, result) {
    if (result.ok) {
        return { verdict: 'ok', statement: '', reason: question.explain || '', mistake: '' };
    }
    return {
        verdict: 'bad',
        statement: result.expectedText,
        reason: question.explain || '',
        mistake: question.commonError || '',
    };
}

export function shuffle(question, rand) {
    const terms = (question.terms || []).map((term) => term.id);
    const definitions = (question.definitions || []).map((row) => row.id);
    return { terms: shuffleIds(terms, rand), definitions: shuffleIds(definitions, rand) };
}
