import React, { useMemo, useState } from 'react';
import { useNavigate } from '@instinct/files';
import { MODE_LABELS, scoreBySubject, scoreRun, useStudy } from '../core/sessionEngine';
import { Bar, Btn, Chip, Empty } from '../components/layout/atoms';
import {
    DIFFICULTY_LABELS,
    STATE_LABELS,
    axisStats,
    cardCount,
    correctSummary,
    describeAnswer,
    formatDuration,
    levelInfo,
    percent,
    questionCount,
    reviewPlan,
    subjectTotals,
    typeLabel,
} from '../core/index.js';
import { planned } from '../storage/contentLoader';

function nQuestions(count) {
    if (count === 0) return 'لا أسئلة بعد';
    if (count === 1) return 'سؤال واحد';
    if (count === 2) return 'سؤالان';
    if (count <= 10) return `${count} أسئلة`;
    return `${count} سؤالاً`;
}

function nCards(count) {
    if (count === 0) return 'لا بطاقات بعد';
    if (count === 1) return 'بطاقة واحدة';
    if (count === 2) return 'بطاقتان';
    if (count <= 10) return `${count} بطاقات`;
    return `${count} بطاقة`;
}

function nAxes(count) {
    if (count === 1) return 'محور واحد';
    if (count === 2) return 'محوران';
    if (count <= 10) return `${count} محاور`;
    return `${count} محوراً`;
}

/* --------------------------------------------------------------- home --- */

export function HomeScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const subjects = study.allSubjects;
    const totals = study.totals;
    const map = study.data.subj || {};

    let answered = 0;
    let correct = 0;
    let bank = 0;
    let mastered = 0;
    for (const subject of subjects) {
        const entry = map[subject.id] || {};
        const done = entry.done || {};
        const ids = Object.keys(done);
        answered += ids.length;
        correct += ids.filter((id) => done[id] === 1).length;
        bank += Object.keys(entry.bank || {}).length;
        mastered += ids.filter((id) => done[id] === 1).length;
    }
    const accuracy = answered ? Math.round((correct / answered) * 100) : 0;

    const ranked = subjects
        .map((subject) => {
            const entry = map[subject.id] || {};
            const done = entry.done || {};
            const ids = Object.keys(done);
            const ok = ids.filter((id) => done[id] === 1).length;
            return { subject, answered: ids.length, pct: ids.length ? Math.round((ok / ids.length) * 100) : 0 };
        })
        .sort((a, b) => a.pct - b.pct);
    const weakest = ranked.filter((row) => row.answered > 0).slice(0, 2);

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
            </div>

            <div className="st-row2">
                <section className="st-card">
                    <div className="st-card-head">
                        <span className="st-card-icon">◎</span>
                        <span className="st-card-title">مراجعة الفصل الخامس — جميع المواد</span>
                    </div>
                    <p className="st-lead">اختبار مختلط من كل المواد، بأسئلة من مختلف المحاور.</p>
                    <div className="st-modes">
                        <span className="st-mode">سريعة: 5 دقائق · 10 أسئلة</span>
                        <span className="st-mode">متوسطة: 15 دقيقة · 25 سؤالاً</span>
                        <span className="st-mode">مكثفة: 30 دقيقة · 50 سؤالاً</span>
                    </div>
                    <div className="st-actions">
                        <Btn onClick={() => navigate('/mixed')}>ابدأ المراجعة المختلطة</Btn>
                        <Btn variant="secondary" onClick={() => navigate('/subject')}>كل المواد</Btn>
                    </div>
                </section>

                <section className="st-card">
                    <div className="st-card-head">
                        <span className="st-card-icon">✦</span>
                        <span className="st-card-title">توصيات ذكية للمراجعة</span>
                    </div>
                    {weakest.length ? (
                        <ul className="st-reco">
                            {weakest.map((row) => (
                                <li key={row.subject.id}>
                                    <Btn small variant="secondary" onClick={() => { study.openSubject(row.subject.id); navigate('/subject'); }}>راجع الآن</Btn>
                                    <span className="st-reco-text">{row.subject.title}</span>
                                    <span className="st-reco-pct">{row.pct}%</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="st-lead">ابدأ أول اختبار، ومن بعد تظهر هنا المواد التي تحتاج مراجعة.</p>
                    )}
                </section>
            </div>

            <div className="st-stats">
                <div className="st-stat">
                    <div><div className="st-stat-label">معدل الأداء العام</div><div className="st-stat-value">{accuracy}%</div></div>
                    <span className="st-stat-icon green">↗</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الاختبارات المنجزة</div><div className="st-stat-value">{totals.sessions}</div></div>
                    <span className="st-stat-icon">▤</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">بنك الأخطاء</div><div className="st-stat-value">{bank} <small>سؤالاً يحتاج مراجعة</small></div></div>
                    <span className="st-stat-icon red">!</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الأسئلة المتقنة</div><div className="st-stat-value">{mastered}</div></div>
                    <span className="st-stat-icon">✓</span>
                </div>
            </div>

            <div className="st-grid3">
                {subjects.map((subject) => {
                    const entry = map[subject.id] || {};
                    const done = Object.keys(entry.done || {}).length;
                    const total = questionCount(subject);
                    const cards = cardCount(subject);
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    const axes = (subject.axes || []).length;
                    const axesDone = (subject.axes || []).filter((axis) => {
                        const ids = (subject.questions || []).filter((q) => q.axis === axis.id).map((q) => q.id);
                        return ids.length > 0 && ids.every((id) => (entry.done || {})[id] !== undefined);
                    }).length;
                    return (
                        <a
                            className="st-subject"
                            key={subject.id}
                            href="#/subject"
                            onClick={(event) => { event.preventDefault(); study.openSubject(subject.id); navigate('/subject'); }}
                        >
                            <div className="st-subject-top">
                                <span className="st-subject-name">{subject.title}</span>
                                <span className="st-chip" data-tone={pct >= 80 ? 'green' : pct > 0 ? 'amber' : 'plain'}>
                                    {pct > 0 ? `مكتمل ${pct}%` : 'لم يبدأ'}
                                </span>
                            </div>
                            <div className="st-bar"><i className={pct >= 80 ? '' : pct > 0 ? 'amber' : ''} style={{ width: `${Math.max(pct, 2)}%` }} /></div>
                            <div className="st-subject-meta">
                                <span>{axesDone}/{axes} محاور</span>
                                <span>
                                    {nQuestions(total)}
                                    {cards ? <span className="st-meta-sep"> · {nCards(cards)}</span> : null}
                                </span>
                            </div>
                            <div className="st-subject-foot">
                                <span className="st-subject-meta">مستوى المتقنة للمحاور</span>
                                <span className="st-btn st-btn-sm">دخول للمادة</span>
                            </div>
                        </a>
                    );
                })}
                {planned.map((row) => (
                    <div className="st-subject" key={row.id} data-pending="1">
                        <div className="st-subject-top">
                            <span className="st-subject-name">{row.title}</span>
                            <span className="st-chip">بانتظار الملف</span>
                        </div>
                        <p className="st-subject-meta">{row.hint}</p>
                    </div>
                ))}
            </div>

            <div className="st-row2">
                <section className="st-card">
                    <div className="st-card-head"><span className="st-card-icon">⌘</span><span className="st-card-title">آخر المحاولات المنجزة</span></div>
                    {ranked.some((row) => row.answered > 0) ? (
                        <table className="st-table">
                            <thead><tr><th>المادة</th><th>الأسئلة</th><th>الصحيح</th><th>الدقة</th></tr></thead>
                            <tbody>
                                {ranked.filter((row) => row.answered > 0).map((row) => (
                                    <tr key={row.subject.id}>
                                        <td>{row.subject.title}</td>
                                        <td>{row.answered}</td>
                                        <td>{Math.round((row.pct * row.answered) / 100)}</td>
                                        <td>
                                            <span className="st-chip" data-tone={row.pct >= 70 ? 'green' : 'amber'}>{row.pct}%</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="st-empty">ما زال ما بديت حتى اختبار. أول محاولة في أي مادة كتبان هنا بالتفصيل.</p>
                    )}
                </section>

                <section className="st-card">
                    <div className="st-card-head"><span className="st-card-icon">!</span><span className="st-card-title">بنك الأخطاء</span></div>
                    <div className="st-bank-mini">
                        <span className="st-bank-num">{bank}</span>
                        <span className="st-bank-label">سؤالاً يحتاج مراجعة</span>
                    </div>
                    <p className="st-lead">يخرج السؤال من البنك بعد إجابتين صحيحتين في محاولتين منفصلتين.</p>
                    <Btn small variant="secondary" onClick={() => navigate('/bank')}>افتح بنك الأخطاء</Btn>
                </section>
            </div>
        </>
    );
}

/* ----------------------------------------------------------- exam / mixed --- */

const PRESETS = [
    { id: 'quick', label: 'جولة سريعة', mode: 'quick', count: 10, minutes: 5, badge: '5 دقائق · 10 أسئلة', desc: 'مراجعة سريعة موزعة على المحاور مع تصحيح فوري.' },
    { id: 'mixed', label: 'جولة مختلطة', mode: 'mixed', count: 25, minutes: 15, badge: '15 دقيقة · 25 سؤالاً', desc: 'أسئلة متنوعة من كل المواد المتاحة بفصل ذكي بين المفاهيم.' },
    { id: 'exam', label: 'امتحان موقوت', mode: 'exam', count: 50, minutes: 30, badge: '30 دقيقة · 50 سؤالاً', desc: 'محاكاة للامتحان الفعلي: تصحيح كامل عند النهاية وعداد تنازلي.' },
];

export function MixedScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const [notice, setNotice] = useState('');
    const [selectedPreset, setSelectedPreset] = useState('mixed');
    const [subjectScope, setSubjectScope] = useState('all');
    const [difficulty, setDifficulty] = useState(0);
    const [customCount, setCustomCount] = useState(15);

    const subjects = study.allSubjects || [];
    const withQuestions = subjects.filter((subject) => questionCount(subject) > 0);
    // Graded questions only: the flashcards live in subject.questions too and
    // must not be counted as available exam questions.
    const totalPool = withQuestions.reduce((sum, subject) => sum + questionCount(subject), 0);
    const totalCards = subjects.reduce((sum, subject) => sum + cardCount(subject), 0);

    const activePreset = PRESETS.find((p) => p.id === selectedPreset) || PRESETS[1];

    const startConfigured = (overridePreset = null) => {
        setNotice('');
        const preset = overridePreset || activePreset;
        const chosenSubjectId = subjectScope === 'all' ? (study.subjectId || (withQuestions[0] && withQuestions[0].id) || null) : subjectScope;
        if (!chosenSubjectId && preset.mode !== 'mixed') {
            setNotice('لا توجد مادة متاحة بالأسئلة بعد.');
            return;
        }
        const created = study.startRun({
            mode: preset.mode,
            subjectId: chosenSubjectId,
            global: subjectScope === 'all',
            difficulty: Number(difficulty) || 0,
            count: Number(customCount) || preset.count,
            minutes: preset.minutes,
        });
        if (!created) {
            setNotice('لا توجد أسئلة مطابقة لهذا الاختيار حالياً. جرّب تغيير المادة أو الصعوبة.');
            return;
        }
        navigate('/quiz');
    };

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
                <span className="st-crumb-sep">/</span>
                <span>وضع الامتحان والجولات المختلطة</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/')}>العودة للرئيسية ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">◎</span>
                        <span className="st-hero-title">وضع الامتحان والجولات المختلطة</span>
                    </div>
                    <p className="st-hero-desc">
                        اختر نمط الجلسة والمادة ومستوى الصعوبة والمدة الزمنية، مع توزيع الأسئلة وتجنب تكرار نفس الفكرة متتالية.
                    </p>
                    <div className="st-hero-actions">
                        <Btn onClick={() => startConfigured()}>ابدأ الجلسة المختارة · {activePreset.badge}</Btn>
                        <Btn variant="secondary" onClick={() => navigate('/subject')}>العودة إلى المواد</Btn>
                    </div>
                </div>
                <div className="st-hero-side">
                    <div className="st-hero-figs">
                        <span><strong>المواد النشطة:</strong> {withQuestions.length} من {subjects.length}</span>
                        <span><strong>إجمالي الأسئلة المتاحة:</strong> {totalPool}</span>
                        <span><strong>البطاقات التعليمية:</strong> {nCards(totalCards)}</span>
                        <span><strong>النمط الحالي:</strong> {MODE_LABELS[activePreset.mode] || activePreset.label}</span>
                    </div>
                </div>
            </section>

            <div className="st-grid3">
                {PRESETS.map((preset) => {
                    const isSelected = selectedPreset === preset.id;
                    return (
                        <section
                            key={preset.id}
                            className={`st-card st-preset-card${isSelected ? ' is-selected' : ''}`}
                            onClick={() => {
                                setSelectedPreset(preset.id);
                                setCustomCount(preset.count);
                            }}
                        >
                            <div className="st-subject-top">
                                <span className="st-card-title">{preset.label}</span>
                                <Chip tone={isSelected ? 'brand' : 'plain'}>{preset.badge}</Chip>
                            </div>
                            <p className="st-lead">{preset.desc}</p>
                            <div className="st-actions">
                                <Btn
                                    small
                                    variant={isSelected ? 'primary' : 'secondary'}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedPreset(preset.id);
                                        startConfigured(preset);
                                    }}
                                >
                                    تشغيل {preset.label}
                                </Btn>
                            </div>
                        </section>
                    );
                })}
            </div>

            <div className="st-row2">
                <section className="st-card">
                    <div className="st-card-head">
                        <span className="st-card-icon">⚙</span>
                        <span className="st-card-title">إعدادات الجلسة المخصصة</span>
                    </div>
                    <div className="st-filter-row">
                        <label className="st-field">
                            <span className="st-field-label">نطاق الأسئلة</span>
                            <select className="st-select" value={subjectScope} onChange={(e) => setSubjectScope(e.target.value)}>
                                <option value="all">كل المواد (مختلط)</option>
                                {subjects.map((s) => (
                                    <option key={s.id} value={s.id} disabled={!questionCount(s)}>
                                        {s.title} ({questionCount(s)})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="st-field">
                            <span className="st-field-label">مستوى الصعوبة</span>
                            <select className="st-select" value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}>
                                <option value={0}>متنوع (كل المستويات)</option>
                                <option value={1}>سهل</option>
                                <option value={2}>متوسط</option>
                                <option value={3}>صعب</option>
                            </select>
                        </label>
                        <label className="st-field">
                            <span className="st-field-label">عدد الأسئلة</span>
                            <select className="st-select" value={customCount} onChange={(e) => setCustomCount(Number(e.target.value))}>
                                <option value={10}>10 أسئلة</option>
                                <option value={15}>15 سؤالاً</option>
                                <option value={25}>25 سؤالاً</option>
                                <option value={50}>50 سؤالاً</option>
                            </select>
                        </label>
                    </div>
                    {notice ? <div className="st-fb-block st-fb-bad" style={{ marginTop: 10 }}>{notice}</div> : null}
                    <div className="st-actions" style={{ marginTop: 12 }}>
                        <Btn onClick={() => startConfigured()}>بدء الجلسة الآن</Btn>
                    </div>
                </section>

                <section className="st-card">
                    <div className="st-card-head">
                        <span className="st-card-icon">▤</span>
                        <span className="st-card-title">توزيع الأسئلة حسب المواد</span>
                    </div>
                    <table className="st-table">
                        <thead>
                            <tr><th>المادة</th><th>المحاور</th><th>الأسئلة</th><th>البطاقات</th></tr>
                        </thead>
                        <tbody>
                            {subjects.map((subject) => {
                                const total = questionCount(subject);
                                const cards = cardCount(subject);
                                return (
                                    <tr key={subject.id}>
                                        <td>{subject.title}</td>
                                        <td>{nAxes((subject.axes || []).length)}</td>
                                        <td>
                                            {total ? (
                                                <Chip tone="green">{nQuestions(total)}</Chip>
                                            ) : (
                                                <Chip tone="plain">قيد الإعداد</Chip>
                                            )}
                                        </td>
                                        <td>{cards ? <Chip tone="plain">{nCards(cards)}</Chip> : <span className="st-faint">—</span>}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>
            </div>
        </>
    );
}

/* ------------------------------------------------------------- result --- */

export function ResultScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const { run, resolve } = study;

    if (!run || !run.finished) {
        return (
            <Empty title="لا توجد نتيجة بعد" action={<Btn onClick={() => navigate('/subject')}>رجوع إلى المادة</Btn>}>
                أنهِ اختباراً لتظهر نتيجته هنا.
            </Empty>
        );
    }

    const score = scoreRun(run, resolve);
    const perSubject = scoreBySubject(run, resolve);
    const elapsed = (run.endedAt || Date.now()) - (run.startedAt || Date.now());
    const wrong = score.rows.filter((row) => row.answered && !row.ok);

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
                <span className="st-crumb-sep">/</span>
                <span>نتيجة الجلسة</span>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">✓</span>
                        <span className="st-hero-title">{run.mode === 'mixed' ? 'نتيجة الجولة المختلطة' : `نتيجة ${MODE_LABELS[run.mode] || run.mode}`}</span>
                    </div>
                    <p className="st-hero-desc">
                        أجبت عن {score.correct} من {score.total} ({score.percent}%) خلال {formatDuration(elapsed)} · الخبرة +{run.xp || 0} XP · النقاط +{run.points || 0}.
                    </p>
                    <div className="st-hero-actions">
                        <Btn onClick={() => navigate('/dashboard')}>لوحة الأداء</Btn>
                        <Btn variant="secondary" onClick={() => navigate('/bank')}>بنك الأخطاء ({wrong.length} جديدة)</Btn>
                        <Btn variant="ghost" onClick={() => navigate('/subject')}>رجوع إلى المادة</Btn>
                    </div>
                </div>
                <div className="st-hero-side">
                    <div className="st-hero-figs">
                        <span><strong>النسبة:</strong> {score.percent}%</span>
                        <span><strong>الصحيحة:</strong> {score.correct} / {score.total}</span>
                        <span><strong>الوقت:</strong> {formatDuration(elapsed)}</span>
                    </div>
                </div>
            </section>

            <div className="st-stats">
                <div className="st-stat">
                    <div><div className="st-stat-label">الإجابات الصحيحة</div><div className="st-stat-value">{score.correct}</div></div>
                    <span className="st-stat-icon green">✓</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الإجابات الخاطئة</div><div className="st-stat-value">{score.answered - score.correct}</div></div>
                    <span className="st-stat-icon red">✕</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">بدون إجابة</div><div className="st-stat-value">{score.total - score.answered}</div></div>
                    <span className="st-stat-icon amber">—</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الوقت المستغرق</div><div className="st-stat-value">{formatDuration(elapsed)}</div></div>
                    <span className="st-stat-icon">⏱</span>
                </div>
            </div>

            {run.mode === 'mixed' ? (
                <section className="st-card">
                    <div className="st-card-head">
                        <span className="st-card-icon">▦</span>
                        <span className="st-card-title">النتائج حسب المادة</span>
                    </div>
                    <table className="st-table">
                        <thead>
                            <tr><th>المادة</th><th>المُجاب</th><th>الصحيح</th><th>الدقة</th></tr>
                        </thead>
                        <tbody>
                            {perSubject.map((row) => {
                                const p = row.total ? row.correct / row.total : 0;
                                return (
                                    <tr key={row.id}>
                                        <td>{row.title}</td>
                                        <td>{row.answered}/{row.total}</td>
                                        <td>{row.correct}</td>
                                        <td><Chip tone={p >= 0.6 ? 'green' : 'amber'}>{percent(p)}</Chip></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>
            ) : null}

            <section className="st-card">
                <div className="st-card-head">
                    <span className="st-card-icon">▤</span>
                    <span className="st-card-title">التصحيح الكامل للأسئلة</span>
                </div>
                <div className="st-correction">
                    {score.rows.map((row, index) => (
                        <div className="st-corr" key={row.key} data-tone={row.ok ? 'ok' : 'bad'}>
                            <div className="st-corr-head">
                                <span className="st-corr-badge">{row.ok ? '✓' : '✕'}</span>
                                <span className="st-corr-title">{index + 1}. {typeLabel(row.question)} — {row.question.prompt}</span>
                            </div>
                            <div className="st-corr-block">
                                <p className="st-corr-label">إجابتك</p>
                                <p className="st-corr-text">{describeAnswer(row.question, row.given)}</p>
                            </div>
                            {!row.ok ? (
                                <div className="st-corr-block st-corr-mistake">
                                    <p className="st-corr-label">الجواب الصحيح</p>
                                    <p className="st-corr-text">{correctSummary(row.question)}</p>
                                </div>
                            ) : null}
                            {row.question.explain ? (
                                <div className="st-corr-block">
                                    <p className="st-corr-label">التعليل</p>
                                    <p className="st-corr-text">{row.question.explain}</p>
                                </div>
                            ) : null}
                        </div>
                    ))}
                </div>
            </section>
        </>
    );
}

/* ---------------------------------------------------------- dashboard --- */

export function DashboardScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const subjects = study.allSubjects || [];
    const activeSubject = study.subject || subjects[0] || null;
    const [focusSubjectId, setFocusSubjectId] = useState(() => (activeSubject ? activeSubject.id : ''));
    const [confirming, setConfirming] = useState(false);

    const currentSubject = useMemo(
        () => subjects.find((s) => s.id === focusSubjectId) || activeSubject,
        [subjects, focusSubjectId, activeSubject]
    );

    const totals = study.totals;
    const overallStats = useMemo(() => {
        let questions = 0;
        let answered = 0;
        let correct = 0;
        let bank = 0;
        for (const s of subjects) {
            const st = subjectTotals(s, study.progressOf(s.id));
            questions += st.questions;
            answered += st.answered;
            correct += st.correct;
            bank += st.bank;
        }
        return {
            questions,
            answered,
            correct,
            accuracy: answered ? Math.round((correct / answered) * 100) : 0,
            bank,
        };
    }, [subjects, study]);

    const level = levelInfo(totals.xp || 0);

    if (!currentSubject) {
        return (
            <Empty title="لا توجد مواد متاحة" action={<Btn onClick={() => navigate('/')}>الرئيسية</Btn>}>
                أضف مادة أو اختر مادة لعرض لوحة الأداء.
            </Empty>
        );
    }

    const prog = study.progressOf(currentSubject.id);
    const subStat = subjectTotals(currentSubject, prog);
    const axesRows = axisStats(currentSubject, prog);
    const plan = reviewPlan(axesRows);

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
                <span className="st-crumb-sep">/</span>
                <span>لوحة الأداء والتحليلات</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/')}>العودة للرئيسية ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">↗</span>
                        <span className="st-hero-title">لوحة الأداء — المستوى {level.level} ({level.name})</span>
                    </div>
                    <p className="st-hero-desc">
                        متابعة دقيقة لمعدل الدقة والأسئلة المتقنة وبنك الأخطاء عبر جميع المواد، مع تحليل تفصيلي لمحاور كل مادة وخطط المراجعة.
                    </p>
                    <div className="st-axisprogress">
                        <Bar value={level.into} max={level.need} label="التقدم نحو المستوى التالي" />
                        <span className="st-axrow-pct">باقي {level.remaining} XP للمستوى {level.level + 1}</span>
                    </div>
                </div>
                <div className="st-hero-side">
                    <div className="st-hero-figs">
                        <span><strong>إجمالي XP:</strong> {totals.xp || 0} XP</span>
                        <span><strong>إجمالي الوقت:</strong> {totals.spent ? formatDuration(totals.spent) : '—'}</span>
                        <span><strong>الجلسات المنجزة:</strong> {totals.sessions || 0}</span>
                    </div>
                </div>
            </section>

            <div className="st-stats">
                <div className="st-stat">
                    <div><div className="st-stat-label">معدل الدقة العام</div><div className="st-stat-value">{overallStats.accuracy}%</div></div>
                    <span className="st-stat-icon green">↗</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الأسئلة المُجابة</div><div className="st-stat-value">{overallStats.answered} <small>/ {overallStats.questions}</small></div></div>
                    <span className="st-stat-icon">▤</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">بنك الأخطاء</div><div className="st-stat-value">{overallStats.bank}</div></div>
                    <span className="st-stat-icon red">!</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الجلسات والوقت</div><div className="st-stat-value">{totals.sessions || 0} <small>{totals.spent ? formatDuration(totals.spent) : '0 ث'}</small></div></div>
                    <span className="st-stat-icon amber">⏱</span>
                </div>
            </div>

            <section className="st-card">
                <div className="st-card-head">
                    <span className="st-card-icon">▤</span>
                    <span className="st-card-title">ملخص الأداء عبر المواد</span>
                </div>
                <table className="st-table">
                    <thead>
                        <tr>
                            <th>المادة</th>
                            <th>المُجاب</th>
                            <th>الصحيح</th>
                            <th>الدقة</th>
                            <th>بنك الأخطاء</th>
                            <th>إجراء</th>
                        </tr>
                    </thead>
                    <tbody>
                        {subjects.map((s) => {
                            const st = subjectTotals(s, study.progressOf(s.id));
                            const accPct = st.answered ? Math.round((st.correct / st.answered) * 100) : 0;
                            const isCurrent = s.id === currentSubject.id;
                            return (
                                <tr key={s.id}>
                                    <td><strong>{s.title}</strong></td>
                                    <td>{st.answered}/{st.questions}</td>
                                    <td>{st.correct}</td>
                                    <td><Chip tone={st.answered ? (accPct >= 70 ? 'green' : 'amber') : 'plain'}>{st.answered ? `${accPct}%` : '—'}</Chip></td>
                                    <td><Chip tone={st.bank ? 'red' : 'plain'}>{st.bank}</Chip></td>
                                    <td>
                                        <Btn
                                            small
                                            variant={isCurrent ? 'primary' : 'secondary'}
                                            onClick={() => {
                                                setFocusSubjectId(s.id);
                                                study.openSubject(s.id);
                                            }}
                                        >
                                            {isCurrent ? 'المادة المحددة' : 'عرض التفاصيل'}
                                        </Btn>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </section>

            <div className="st-subgrid">
                <div className="st-submain">
                    <section className="st-card">
                        <div className="st-card-head">
                            <span className="st-card-icon">▦</span>
                            <span className="st-card-title">محاور «{currentSubject.title}» ({subStat.answered}/{subStat.questions} مُجاب)</span>
                        </div>
                        <div className="st-axlist">
                            {axesRows.map((row) => {
                                const accPct = row.answered ? Math.round(row.accuracy * 100) : 0;
                                const covPct = row.total ? Math.round((row.answered / row.total) * 100) : 0;
                                const tone = row.state === 'strong' ? 'green' : row.state === 'weak' ? 'red' : row.state === 'ok' ? 'amber' : 'plain';
                                return (
                                    <div className="st-axrow" key={row.id}>
                                        <div className="st-axrow-main">
                                            <div className="st-axrow-top">
                                                <span className="st-axrow-title">{row.title}</span>
                                                <span className="st-axrow-count">{row.answered}/{row.total} سؤالاً</span>
                                                <Chip tone={tone}>{STATE_LABELS[row.state] || row.state}</Chip>
                                            </div>
                                            {row.locked ? (
                                                <p className="st-axrow-note">محور مقفل: بانتظار المرجع، ما كيدخلش فـ الإحصاءات ولا فـ خطة المراجعة.</p>
                                            ) : (
                                                <div className="st-axrow-bar">
                                                    <Bar value={row.answered} max={row.total || 1} label={row.title} />
                                                    <span className="st-axrow-pct">{covPct}% تغطية · {row.answered ? `${accPct}% دقة` : 'بلا محاولة'}</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="st-axrow-actions">
                                            <Btn
                                                small
                                                variant="secondary"
                                                disabled={row.locked}
                                                onClick={() => {
                                                    study.openSubject(currentSubject.id);
                                                    study.openAxis(row.id);
                                                    navigate('/axis');
                                                }}
                                            >
                                                تفاصيل المحور
                                            </Btn>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    <section className="st-card">
                        <div className="st-card-head">
                            <span className="st-card-icon">▤</span>
                            <span className="st-card-title">الاختبارات في «{currentSubject.title}»</span>
                        </div>
                        <table className="st-table">
                            <thead>
                                <tr><th>الاختبار</th><th>المستوى</th><th>الأسئلة</th><th>أفضل نتيجة</th></tr>
                            </thead>
                            <tbody>
                                {(currentSubject.quizzes || []).map((quiz) => {
                                    const best = (prog.best || {})[quiz.id];
                                    return (
                                        <tr key={quiz.id}>
                                            <td>{quiz.title}</td>
                                            <td>{DIFFICULTY_LABELS[Number(quiz.level) || 1]}</td>
                                            <td>{nQuestions((quiz.questions || []).length)}</td>
                                            <td>
                                                {best ? (
                                                    <Chip tone={best[0] >= 70 ? 'green' : 'amber'}>{best[0]}% ({best[1]}x)</Chip>
                                                ) : (
                                                    <Chip tone="plain">لم تُجرَّب</Chip>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </section>
                </div>

                <aside className="st-subside">
                    <section className="st-sidecard">
                        <p className="st-sidecard-title">خطة المراجعة المقترحة</p>
                        <ol className="st-plan-list">
                            {plan.map((step) => (
                                <li key={step.id}>{step.text}</li>
                            ))}
                        </ol>
                    </section>

                    <section className="st-sidecard">
                        <p className="st-sidecard-title">إدارة تقدم «{currentSubject.title}»</p>
                        <div className="st-sidefig">
                            <span>وقت المادة</span>
                            <span className="st-sidefig-value">{prog.spent ? formatDuration(prog.spent) : '—'}</span>
                        </div>
                        <div className="st-sidefig">
                            <span>جلسات المادة</span>
                            <span className="st-sidefig-value">{prog.sessions || 0}</span>
                        </div>
                        <div className="st-actions" style={{ marginTop: 6 }}>
                            <Btn small variant="secondary" onClick={() => { study.openSubject(currentSubject.id); navigate('/subject'); }}>
                                فتح المادة
                            </Btn>
                            {confirming ? (
                                <>
                                    <Btn
                                        small
                                        onClick={() => {
                                            study.resetSubject(currentSubject.id);
                                            setConfirming(false);
                                        }}
                                    >
                                        تأكيد التصفير
                                    </Btn>
                                    <Btn small variant="ghost" onClick={() => setConfirming(false)}>إلغاء</Btn>
                                </>
                            ) : (
                                <Btn small variant="ghost" onClick={() => setConfirming(true)}>تصفير التقدم</Btn>
                            )}
                        </div>
                    </section>
                </aside>
            </div>
        </>
    );
}
