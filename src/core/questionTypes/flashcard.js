// البطاقات — لا تُصحح ولا تدخل في النقاط؛ تُقلب يدوياً وتُسجَّل في «أحتاج إلى مراجعتها».
export const meta = {
    id: 'flashcard',
    label: 'بطاقة تعليمية',
    graded: false,
    needsConfirm: false,
};

export function needsConfirm() {
    return false;
}

export function emptyAnswer() {
    return { known: null };
}

export function isComplete(question, answer) {
    return Boolean(answer) && typeof answer.known === 'boolean';
}

export function grade(question, answer) {
    const known = Boolean(answer && answer.known);
    return {
        ok: known,
        graded: false,
        items: [],
        givenText: known ? 'أعرفها' : 'أحتاج إلى مراجعتها',
        expectedText: question.back || '',
    };
}

export function feedback(question) {
    return { verdict: 'note', statement: question.back || '', reason: question.explain || '', mistake: '' };
}

export function shuffle() {
    return null;
}
