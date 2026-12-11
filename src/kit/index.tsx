/**
 * Local harness for the handful of components the site takes from the
 * publishing platform. On the platform the real package is used; here they are
 * thin wrappers so the project runs with `npm install && npm run dev`.
 */
import React, { useCallback, useState } from 'react';
import { HashRouter, NavLink as RouterNavLink, Route as RouterRoute, Routes as RouterRoutes, useNavigate as useRouterNavigate } from 'react-router-dom';

export function FileRouter({ children }: { children: React.ReactNode }) {
    return <HashRouter>{children}</HashRouter>;
}

export const Routes = RouterRoutes;
export const Route = RouterRoute;

export function NavLink({ to, end, children, ...rest }: any) {
    return (
        <RouterNavLink to={to} end={end} {...rest}>
            {children}
        </RouterNavLink>
    );
}

export function useNavigate() {
    return useRouterNavigate();
}

export function Link({ to, className, children }: any) {
    return (
        <RouterNavLink to={to} className={className}>
            {children}
        </RouterNavLink>
    );
}

export function FileCard({ children, lang, dir }: any) {
    return (
        <div className="file-card" lang={lang} dir={dir}>
            {children}
        </div>
    );
}

/** Saved state on the device, with a memory fallback when storage is blocked. */
export function useLocalState(key: string, initial: any) {
    const [value, setValue] = useState(() => {
        try {
            const raw = window.localStorage.getItem(key);
            return raw ? JSON.parse(raw) : initial;
        } catch (error) {
            return initial;
        }
    });
    const [saved, setSaved] = useState({ ready: true, message: '' });

    const set = useCallback(
        (next: any) => {
            setValue(next);
            try {
                window.localStorage.setItem(key, JSON.stringify(next));
                setSaved({ ready: true, message: '' });
            } catch (error) {
                setSaved({ ready: true, message: 'تعذّر الحفظ على هذا الجهاز: التقدم في الذاكرة فقط.' });
            }
        },
        [key],
    );

    return [value, set, saved];
}

export function Header({ title, fact, intro, actions }: any) {
    return (
        <header className="file-header">
            <div>
                <h1>{title}</h1>
                {fact ? <p className="file-fact">{fact}</p> : null}
                {intro ? <p className="file-intro">{intro}</p> : null}
            </div>
            {actions ? <div className="file-actions">{actions}</div> : null}
        </header>
    );
}

export function Group({ label, heading, children }: any) {
    return (
        <section className="file-group">
            {label ? heading ? <h2>{label}</h2> : <p className="file-group-label">{label}</p> : null}
            {children}
        </section>
    );
}

export function Rows({ children }: any) {
    return <div className="file-rows">{children}</div>;
}

export function Row({ title, meta, actions }: any) {
    return (
        <div className="file-row">
            <div>
                <p className="file-row-title">{title}</p>
                {meta ? <p className="file-row-meta">{meta}</p> : null}
            </div>
            {actions ? <div className="file-row-actions">{actions}</div> : null}
        </div>
    );
}

export function Callout({ title, tone, children }: any) {
    return (
        <div className="file-callout" data-tone={tone}>
            {title ? <p className="file-callout-title">{title}</p> : null}
            {children}
        </div>
    );
}

export function Closing({ children }: any) {
    return <p className="file-closing">{children}</p>;
}
