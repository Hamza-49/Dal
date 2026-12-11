// Helpers every question type shares: Arabic text folding and the tolerance
// rules for typed answers. No React, no DOM.

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

export function normalizeArabic(input) {
    if (input === null || input === undefined) return '';
    let text = String(input);
    text = text.replace(/\u0640/g, '');
    text = text.replace(TASHKEEL, '');
    text = text.replace(/[\u0623\u0625\u0622\u0671-\u0673]/g, '\u0627');
    text = text.replace(/\u0649/g, '\u064A');
    text = text.replace(/\u0629/g, '\u0647');
    text = text.replace(/\u0624/g, '\u0648');
    text = text.replace(/\u0626/g, '\u064A');
    text = text.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
    text = text.replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
    text = text.replace(/[\u060C\u061B\u061F\u066B\u066C\u066D]/g, ' ');
    text = text.replace(/[.,:;!?"'`()[\]{}«»\u2010-\u2015\-]/g, ' ');
    text = text.replace(/\s+/g, ' ').trim();
    return text;
}

export function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1);
    let cur = new Array(n + 1);
    for (let j = 0; j <= n; j += 1) prev[j] = j;
    for (let i = 1; i <= m; i += 1) {
        cur[0] = i;
        for (let j = 1; j <= n; j += 1) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        }
        const swap = prev;
        prev = cur;
        cur = swap;
    }
    return prev[n];
}

/** Typo tolerance: one edit per five letters, so short answers stay exact. */
export function toleranceFor(length) {
    return Math.max(0, Math.floor(length / 5));
}

/** True when a typed answer matches one of the accepted forms. */
export function answerMatches(given, expected) {
    const left = normalizeArabic(given);
    const right = normalizeArabic(expected);
    if (!right) return !left;
    if (!left) return false;
    if (left === right) return true;
    const bare = (text) => text.replace(/^ال/, '');
    if (bare(left) === bare(right)) return true;
    const limit = toleranceFor(right.length);
    if (!limit) return false;
    return levenshtein(left, right) <= limit;
}

export function textOf(list, id) {
    const hit = (list || []).find((row) => row.id === id);
    return hit ? hit.text : '';
}

export function sameSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    const left = a.slice().sort();
    const right = b.slice().sort();
    return left.every((value, index) => value === right[index]);
}

export function shuffleIds(ids, rand) {
    const out = ids.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        const swap = out[i];
        out[i] = out[j];
        out[j] = swap;
    }
    return out;
}

export function seededRandom(seed) {
    let state = seed >>> 0 || 1;
    return function next() {
        state ^= state << 13;
        state >>>= 0;
        state ^= state >> 17;
        state ^= state << 5;
        state >>>= 0;
        return state / 4294967296;
    };
}
