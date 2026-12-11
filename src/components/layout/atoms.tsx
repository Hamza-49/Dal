import React from 'react';

export function Btn({ variant = 'primary', small = false, className = '', children, ...rest }) {
    return (
        <button
            type="button"
            className={`st-btn st-btn-${variant}${small ? ' st-btn-sm' : ''}${className ? ` ${className}` : ''}`}
            {...rest}
        >
            {children}
        </button>
    );
}

export function Chip({ children, tone = 'plain' }) {
    return <span className="st-chip" data-tone={tone}>{children}</span>;
}

export function Bar({ value, max, label }) {
    const pct = max ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
    return (
        <div className="st-bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
            <i style={{ width: `${pct}%` }} />
        </div>
    );
}

export function Tile({ value, label, tone = 'plain' }) {
    return (
        <div className="st-tile" data-tone={tone}>
            <span className="st-tile-value">{value}</span>
            <span className="st-tile-label">{label}</span>
        </div>
    );
}

export function Empty({ title, children, action }) {
    return (
        <div className="st-empty">
            <p className="st-empty-title">{title}</p>
            {children ? <p className="st-empty-text">{children}</p> : null}
            {action}
        </div>
    );
}
