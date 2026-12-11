// Engine logic: pure functions, no React, no DOM.
// Everything that decides correctness, question order, the mistakes bank and
// the dashboard lives here so it can be tested on its own.


/* --------------------------------------------------------------- points --- */

export const LEVEL_NAMES = ['مبتدئ', 'متدرّب', 'منتظم', 'متقدّم', 'متمكّن', 'خبير'];

/** Total XP needed to hold a level. Level 2 at 100, level 3 at 300, level 4 at 600. */
export function xpForLevel(level) {
    return (100 * (level - 1) * level) / 2;
}

export function levelInfo(xp) {
    const total = Math.max(0, Math.floor(xp || 0));
    let level = 1;
    while (level < 99 && xpForLevel(level + 1) <= total) level += 1;
    const base = xpForLevel(level);
    const next = xpForLevel(level + 1);
    return {
        level,
        name: LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)],
        into: total - base,
        need: next - base,
        remaining: next - total,
        total,
    };
}

/** XP for a correct answer: a flat 10 plus a bonus that grows with the streak. */
export function xpFor(streak) {
    const chain = Math.max(1, streak || 1);
    return 10 + Math.min(chain - 1, 5) * 2;
}

export function formatDuration(ms) {
    const total = Math.max(0, Math.round((ms || 0) / 1000));
    if (total < 60) return `${total} ث`;
    const minutes = Math.round(total / 60);
    if (minutes < 60) return `${minutes} د`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} س ${rest} د` : `${hours} س`;
}
