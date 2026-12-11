import React, { useEffect, useRef, useState } from 'react';
import { FileCard, NavLink, Route, Routes } from '@instinct/files';
import { StudyContext, useStudyState } from './core/sessionEngine';
import { DashboardScreen, HomeScreen, MixedScreen, ResultScreen } from './pages/screens';
import { AxisScreen, SubjectScreen } from './pages/subject';
import { QuizScreen } from './pages/QuizPage';
import { PreviewScreen } from './pages/preview';
import { BankScreen } from './pages/bank';
import { FlashcardsScreen } from './pages/flashcards';
import { SaveGuard } from './components/layout/save';
import { useTheme } from './core/theme';
import { useRouteKey } from './core/routeEvents';
import { Analytics } from "@vercel/analytics/react";



function Shell({ children, study }) {
    const xp = study.totals.xp || 0;
    const level = Math.max(1, Math.floor(xp / 100) + 1);
    const intoLevel = xp % 100;
    const { theme, toggle } = useTheme();
    const [menuOpen, setMenuOpen] = useState(false);
    const routeKey = useRouteKey();
    const mainRef = useRef(null);

    // كل تنقّل بين الصفحات كيعاود يطلّق أنيميشن الدخول الخفيف
    useEffect(() => {
        const node = mainRef.current;
        if (!node) return;
        node.classList.remove('is-entering');
        void node.offsetWidth;
        node.classList.add('is-entering');
    }, [routeKey]);
    return (
        <>
            <div className="st-top">
                <div className="st-top-in">
                    <div className="st-brand">
                        <img className="st-brand-logo" src="/logo-256.png" alt="" width="36" height="36" />
                        <span className="st-brand-text">
                            <span className="st-brand-title">دال</span>
                            <span className="st-brand-sub">الفصل الخامس — القانون والعلوم الإدارية</span>
                        </span>
                    </div>
                    <nav className={`st-nav${menuOpen ? ' is-open' : ''}`} aria-label="أقسام الموقع">
                        <NavLink to="/" end onClick={() => setMenuOpen(false)}>الرئيسية</NavLink>
                        <NavLink to="/subject" onClick={() => setMenuOpen(false)}>المواد</NavLink>
                        <NavLink to="/flashcards" onClick={() => setMenuOpen(false)}>البطاقات</NavLink>
                        <NavLink to="/bank" onClick={() => setMenuOpen(false)}>بنك الأخطاء</NavLink>
                        <NavLink to="/mixed" onClick={() => setMenuOpen(false)}>وضع الامتحان</NavLink>
                        <NavLink to="/dashboard" onClick={() => setMenuOpen(false)}>لوحة الأداء</NavLink>
                    </nav>
                    <div className="st-user">
                        <span className="st-xp" dir="ltr"><b>★</b> {xp.toLocaleString('en-US')} XP</span>
                        <span className="st-level">
                            <span className="st-level-row"><span className="st-level-name">المستوى {level}</span></span>
                            <span className="st-level-bar"><i style={{ width: `${intoLevel}%` }} /></span>
                        </span>
                        <button
                            type="button"
                            className="st-theme"
                            onClick={toggle}
                            aria-label={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
                            title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
                        >
                            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
                        </button>
                        <button
                            type="button"
                            className="st-burger"
                            onClick={() => setMenuOpen((open) => !open)}
                            aria-expanded={menuOpen}
                            aria-label="القائمة"
                        >
                            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
                        </button>
                    </div>
                </div>
            </div>
            <div className="st-main" ref={mainRef}>
                <SaveGuard />
                {children}
            </div>
            <footer className="st-footer">Hamza Boulhala</footer>
        </>
    );
}

export function App() {
    const study = useStudyState();
    return (
        <StudyContext.Provider value={study}>
            <FileCard lang="ar" dir="rtl">
                <div className="st-app">
                    <Shell study={study}>
                        <Routes>
                            <Route path="/" element={<HomeScreen />} />
                            <Route path="/subject" element={<SubjectScreen />} />
                            <Route path="/axis" element={<AxisScreen />} />
                            <Route path="/flashcards" element={<FlashcardsScreen />} />
                            <Route path="/quiz" element={<QuizScreen />} />
                            <Route path="/result" element={<ResultScreen />} />
                            <Route path="/dashboard" element={<DashboardScreen />} />
                            <Route path="/mixed" element={<MixedScreen />} />
                            <Route path="/bank" element={<BankScreen />} />
                            {['qcm', 'truefalse', 'ordering', 'matching', 'fill', 'case', 'flashcard'].map((type) => (
                                <Route key={type} path={`/preview/${type}`} element={<PreviewScreen type={type} />} />
                            ))}
                        </Routes>
                    </Shell>
                </div>
            </FileCard>
            <Analytics />
        </StudyContext.Provider>
    );
}
