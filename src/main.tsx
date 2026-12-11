import React from 'react';
import { createRoot } from 'react-dom/client';
import { FileRouter } from '@instinct/files';
import { App } from './App';
import './style.css';

createRoot(document.getElementById('root')!).render(
    <FileRouter>
        <App />
    </FileRouter>,
);

/**
 * شاشة التحميل كتبان من HTML قبل ما يوصل التطبيق. كنحيدوها غير من بعد ما
 * يكون التطبيق رسم فعلاً (المحتوى كامل كيتقرا ويتحقّق قبل أول رسم)، حتى ما
 * تبقاش شاشة تحميل وهمية ولا فراغ فـ البلاصة.
 */
function hideBoot() {
    const boot = document.getElementById('dal-boot');
    if (!boot) return true;
    if (!document.querySelector('.st-app')) return false;
    boot.dataset.state = 'done';
    window.setTimeout(() => boot.remove(), 240);
    return true;
}

function whenPainted() {
    if (hideBoot()) return;
    let tries = 0;
    const timer = window.setInterval(() => {
        tries += 1;
        if (hideBoot() || tries > 100) window.clearInterval(timer);
    }, 60);
}

requestAnimationFrame(() => requestAnimationFrame(whenPainted));
