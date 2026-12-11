// الوضع الليلي/النهاري: كيتسجل فـ المتصفح، وكيتبع إعداد النظام إلا ما اختارش الطالب.
import { useCallback, useEffect, useState } from 'react';

const KEY = 'dal.theme';

function systemTheme() {
    try {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (error) {
        return 'light';
    }
}

function savedTheme() {
    try {
        const value = window.localStorage.getItem(KEY);
        return value === 'dark' || value === 'light' ? value : null;
    } catch (error) {
        return null;
    }
}

export function useTheme() {
    const [theme, setTheme] = useState(() => savedTheme() || systemTheme());

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
    }, [theme]);

    useEffect(() => {
        let mq;
        try {
            mq = window.matchMedia('(prefers-color-scheme: dark)');
        } catch (error) {
            return undefined;
        }
        const onChange = (event) => {
            if (savedTheme()) return; // الطالب اختار بيده، ما كنبدلوش
            setTheme(event.matches ? 'dark' : 'light');
        };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
        return () => {
            if (mq.removeEventListener) mq.removeEventListener('change', onChange);
            else if (mq.removeListener) mq.removeListener(onChange);
        };
    }, []);

    const toggle = useCallback(() => {
        setTheme((previous) => {
            const next = previous === 'dark' ? 'light' : 'dark';
            try {
                window.localStorage.setItem(KEY, next);
            } catch (error) {
                /* التخزين موقوف: كيتبدل الوضع فـ هاد الجلسة فقط */
            }
            return next;
        });
    }, []);

    return { theme, toggle };
}
