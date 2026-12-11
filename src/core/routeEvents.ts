import { useEffect, useState } from 'react';

/**
 * Route key for page transitions.
 *
 * The router can push a new hash with history.pushState, which fires no event
 * of its own, so the two history methods are wrapped once and a `dal:navigate`
 * event is dispatched after every change. Back/forward still arrive through
 * popstate, and a hand-typed hash arrives through hashchange.
 */
const EVENT = 'dal:navigate';
let patched = false;

function patchHistory() {
    if (patched || typeof window === 'undefined') return;
    patched = true;
    const wrap = (name: 'pushState' | 'replaceState') => {
        const original = window.history[name];
        window.history[name] = function patchedHistory(this: History, ...args: any[]) {
            const result = original.apply(this, args as any);
            window.dispatchEvent(new Event(EVENT));
            return result;
        } as any;
    };
    wrap('pushState');
    wrap('replaceState');
}

function currentKey() {
    if (typeof window === 'undefined') return '/';
    return window.location.hash || '#/';
}

export function useRouteKey() {
    const [key, setKey] = useState(currentKey);

    useEffect(() => {
        patchHistory();
        const sync = () => setKey(currentKey());
        window.addEventListener(EVENT, sync);
        window.addEventListener('hashchange', sync);
        window.addEventListener('popstate', sync);
        return () => {
            window.removeEventListener(EVENT, sync);
            window.removeEventListener('hashchange', sync);
            window.removeEventListener('popstate', sync);
        };
    }, []);

    return key;
}
