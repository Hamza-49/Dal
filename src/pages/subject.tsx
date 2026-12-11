import React, { useState } from 'react';
import { useNavigate } from '@instinct/files';
import { useStudy } from '../core/sessionEngine';
import { Bar, Btn, Chip, Empty } from '../components/layout/atoms';
import { STATE_LABELS, axisStats, difficultyOf, percent } from '../core/index.js';

function Ring({ value, label }) {
    const pct = Math.max(0, Math.min(100, Math.round(value || 0)));
    const radius = 30;
    const circumference = 2 * Math.PI * radius;
    const dash = (pct / 100) * circumference;
    return (
        <div className="st-ring">
            <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">
                <circle cx="36" cy="36" r={radius} fill="none" stroke="var(--line-2)" strokeWidth="7" />
                <circle
                    cx="36"
                    cy="36"
                    r={radius}
                    fill="none"
                    stroke="var(--ok-mark)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${dash} ${circumference}`}
                    transform="rotate(-90 36 36)"
                />
            </svg>
            <span className="st-ring-value">{pct}%</span>
            <span className="st-ring-label">{label}</span>
        </div>
    );
}

function quizTypesOf(quiz, subject) {
    const types = new Set();
    for (const id of quiz.questions || []) {
        const question = (subject.questions || []).find((row) => row.id === id);
        if (question) types.add(question.type);
    }
    const label = { qcm: 'QCM', truefalse: 'صح أو خطأ', ordering: 'ترتيب', matching: 'ربط', fill: 'فراغات', case: 'حالة تطبيقية', flashcard: 'بطاقات' };
    return [...types].map((type) => label[type] || type).join(' + ');
}

export function SubjectScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const subject = study.subject;
    if (!subject) {
        return (
            <Empty title="اختر مادة" action={<Btn onClick={() => navigate('/')}>الصفحة الرئيسية</Btn>}>
                ما زال ما اخترت مادة. ارجع للرئيسية واختار واحدة.
            </Empty>
        );
    }
    const progress = study.progressOf(subject.id);
    const done = progress.done || {};
    const gradedQuestions = (subject.questions || []).filter((q) => q.type !== 'flashcard');
    const totalQuestions = gradedQuestions.length;
    const answered = gradedQuestions.filter((q) => done[q.id] !== undefined).length;
    const overall = totalQuestions ? Math.round((answered / totalQuestions) * 100) : 0;
    const axes = subject.axes || [];
    const axisRows = axisStats(subject, progress);
    const completedAxes = axisRows.filter((row) => row.total > 0 && row.answered >= row.total).length;
    const quizzes = subject.quizzes || [];
    const attempts = (progress.history || []).length;
    const bankCount = Object.keys(progress.bank || {}).length;
    const average = (() => {
        const rows = (progress.history || []).filter((row) => typeof row.percent === 'number');
        if (!rows.length) return null;
        return Math.round(rows.reduce((sum, row) => sum + row.percent, 0) / rows.length);
    })();
    const spentSeconds = (progress.history || []).reduce((sum, row) => sum + (row.seconds || 0), 0);
    const flashcards = (subject.flashcards || []).length || (subject.questions || []).filter((q) => q.type === 'flashcard').length;

    const startAxis = (axisId) => {
        const run = study.startRun({ mode: 'practice', subjectId: subject.id, axis: axisId });
        if (run) navigate('/quiz');
    };

    return (
        <>
            <div className="st-crumbs">
                <span>المواد</span>
                <span className="st-crumb-sep">/</span>
                <span>{subject.title}</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/')}>العودة للمواد ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">▤</span>
                        <span className="st-hero-title">{subject.title}</span>
                    </div>
                    <p className="st-hero-desc">{subject.subtitle || subject.description || '—'}</p>
                    <div className="st-hero-actions">
                        <Btn
                            disabled={!gradedQuestions.length}
                            onClick={() => {
                                const run = study.startRun({
                                    mode: 'exam',
                                    subjectId: subject.id,
                                    count: (subject.exam || {}).count || 20,
                                    minutes: (subject.exam || {}).minutes || 30,
                                });
                                if (run) navigate('/quiz');
                            }}
                        >
                            ابدأ الاختبار الشامل للمادة: {(subject.exam || {}).minutes || 30} دقيقة · {(subject.exam || {}).count || 20} سؤالاً
                        </Btn>
                        <Btn variant="secondary" onClick={() => { study.openAxis('all'); navigate('/flashcards'); }}>
                            البطاقات التعليمية للمادة (Flashcards) · {flashcards}
                        </Btn>
                    </div>
                </div>
                <div className="st-hero-side">
                    <Ring value={overall} label="مكتمل" />
                    <div className="st-hero-figs">
                        <span>{completedAxes} من {axes.length} محاور مكتملة</span>
                        <span>{attempts} محاولة منجزة · {answered}/{totalQuestions} سؤالاً</span>
                    </div>
                </div>
            </section>

            <div className="st-subgrid">
                <div className="st-submain">
                    <div className="st-card-head st-card-head-plain">
                        <span className="st-card-icon">▦</span>
                        <span className="st-card-title">محاور المادة والدروس ({axes.length} محاور)</span>
                    </div>
                    <div className="st-axlist">
                        {axisRows.map((row) => {
                            const axis = axes.find((item) => item.id === row.id) || { id: row.id, title: row.title };
                            const axisQuizzes = quizzes.filter((quiz) => quiz.axis === row.id);
                            const questionsInAxis = gradedQuestions.filter((question) => question.axis === row.id).length;
                            const seenInAxis = gradedQuestions.filter((question) => question.axis === row.id && (progress.seen || {})[question.id] !== undefined).length;
                            const cardsInAxis = (subject.flashcards || []).filter((fc) => (fc.axis || fc.moduleId) === row.id).length;
                            const tone = row.locked ? 'plain' : row.state === 'strong' ? 'green' : row.state === 'gap' ? 'plain' : 'amber';
                            return (
                                <div className="st-axrow" key={row.id} data-locked={row.locked ? '1' : '0'}>
                                    <div className="st-axrow-main">
                                        <div className="st-axrow-top">
                                            <span className="st-axrow-title">{axis.title}</span>
                                            {row.locked ? null : (
                                                <span className="st-axrow-count">
                                                    {axisQuizzes.length} اختبارات · {questionsInAxis} سؤالاً · شوهد {seenInAxis} · {cardsInAxis} بطاقة
                                                </span>
                                            )}
                                            {row.locked ? (
                                                <span className="st-chip" data-tone="plain">🔒 مقفل</span>
                                            ) : (
                                                <span className="st-chip" data-tone={tone}>
                                                    {row.answered ? `مكتمل ${row.answered}/${row.total}` : 'لم يبدأ بعد'}
                                                </span>
                                            )}
                                        </div>
                                        {row.locked ? (
                                            <p className="st-axrow-note">
                                                {row.lockNote || 'هاد المحور موجود فـ المقرر، ولكن ما زال ما توصلش المرجع اللي كتبنى عليه الأسئلة. غادي يتحل من بعد ما يتزاد المحتوى.'}
                                            </p>
                                        ) : (
                                            <>
                                                <div className="st-axrow-bar">
                                                    <Bar value={row.answered} max={row.total || 1} label={axis.title} />
                                                    <span className="st-axrow-pct">{row.total ? percent(row.answered / row.total) : '0%'}</span>
                                                </div>
                                                <p className="st-axrow-note">
                                                    {row.answered ? `دقة ${percent(row.accuracy)} · ${STATE_LABELS[row.state] || ''}` : 'ما زال ما بديت هاد المحور.'}
                                                </p>
                                            </>
                                        )}
                                    </div>
                                    <div className="st-axrow-actions">
                                        <Btn small variant="secondary" disabled={row.locked} onClick={() => { study.openAxis(row.id); navigate('/axis'); }}>
                                            عرض الاختبارات ({axisQuizzes.length})
                                        </Btn>
                                        <Btn small variant="ghost" disabled={row.locked} onClick={() => { study.openAxis(row.id); navigate('/flashcards'); }}>
                                            بطاقات المحور ({cardsInAxis})
                                        </Btn>
                                        <Btn small onClick={() => startAxis(row.id)} disabled={row.locked || !questionsInAxis}>مراجعة المحور</Btn>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <aside className="st-subside">
                    <section className="st-sidecard">
                        <p className="st-sidecard-title">البطاقات التعليمية (Flashcards)</p>
                        <p className="st-sidecard-fig">{flashcards} بطاقة للمراجعة السريعة وتخصيص المحاور</p>
                        <Btn small variant="secondary" onClick={() => { study.openAxis('all'); navigate('/flashcards'); }}>
                            فتح صفحة البطاقات التعليمية
                        </Btn>
                    </section>
                    <section className="st-sidecard">
                        <p className="st-sidecard-title">بنك الأخطاء الخاص بالمادة</p>
                        <p className="st-sidecard-fig" data-tone={bankCount ? 'bad' : 'plain'}>
                            {bankCount ? `${bankCount} أسئلة تحتاج مراجعة` : 'بنك الأخطاء خاوي'}
                        </p>
                        <Btn
                            small
                            variant="secondary"
                            disabled={!bankCount}
                            onClick={() => {
                                const run = study.startRun({ mode: 'bank', subjectId: subject.id });
                                if (run) navigate('/quiz');
                            }}
                        >
                            تصفح الأخطاء ({bankCount})
                        </Btn>
                    </section>
                    <section className="st-sidecard">
                        <p className="st-sidecard-title">إحصائيات الأداء في المادة</p>
                        <div className="st-sidefig">
                            <span>متوسط النتائج</span>
                            <span className="st-sidefig-value">{average === null ? '—' : `${average}%`}</span>
                        </div>
                        <Bar value={average || 0} max={100} label="متوسط النتائج" />
                        <div className="st-sidefig">
                            <span>الوقت المستغرق</span>
                            <span className="st-sidefig-value">
                                {spentSeconds ? `${Math.floor(spentSeconds / 60)} د ${spentSeconds % 60} ث` : '—'}
                            </span>
                        </div>
                        <div className="st-sidefig">
                            <span>المحاولات</span>
                            <span className="st-sidefig-value">{attempts}</span>
                        </div>
                    </section>
                </aside>
            </div>
        </>
    );
}

export function AxisScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const subject = study.subject;
    const axisId = study.axisId;
    if (!subject) {
        return <Empty title="اختر مادة" action={<Btn onClick={() => navigate('/')}>الصفحة الرئيسية</Btn>}>ما زال ما اخترت مادة.</Empty>;
    }
    const axis = (subject.axes || []).find((row) => row.id === axisId) || (subject.axes || [])[0];
    if (!axis) {
        return <Empty title="لا توجد محاور" action={<Btn onClick={() => navigate('/subject')}>رجوع للمادة</Btn>}>هاد المادة ما فيها محاور مسجلة.</Empty>;
    }
    if (axis.locked) {
        return (
            <Empty
                title="محور مقفل"
                action={<Btn onClick={() => navigate('/subject')}>رجوع للمادة</Btn>}
            >
                {axis.lockNote || 'هاد المحور موجود فـ المقرر، ولكن ما زال ما توصلش المرجع اللي كتبنى عليه الأسئلة. غادي يتحل من بعد ما يتزاد المحتوى.'}
            </Empty>
        );
    }
    const progress = study.progressOf(subject.id);
    const [levels, setLevels] = useState({});
    const quizzes = (subject.quizzes || []).filter((quiz) => quiz.axis === axis.id);
    const questions = (subject.questions || []).filter((question) => question.axis === axis.id && question.type !== 'flashcard');
    const axisCards = (subject.flashcards || []).filter((fc) => (fc.axis || fc.moduleId) === axis.id);
    const history = (progress.history || []).filter((row) => !row.axisId || row.axisId === axis.id);
    const axisAttempts = (progress.history || []).filter((row) => {
        if (row.axisId) return row.axisId === axis.id;
        const quiz = quizzes.find((item) => item.id === row.quizId);
        return Boolean(quiz);
    });
    const average = axisAttempts.length
        ? Math.round(axisAttempts.reduce((sum, row) => sum + (row.percent || 0), 0) / axisAttempts.length)
        : null;
    const done = progress.done || {};
    const seen = progress.seen || {};
    const axisSeen = questions.filter((question) => seen[question.id] !== undefined).length;
    const axisBank = quizzes.reduce((sum, quiz) => sum + (quiz.questions || []).length, 0);
    const axisAnswered = questions.filter((question) => done[question.id] !== undefined).length;
    const axisPct = questions.length ? Math.round((axisAnswered / questions.length) * 100) : 0;
    const quizzesDone = quizzes.filter((quiz) => (quiz.questions || []).length > 0 && (quiz.questions || []).every((id) => done[id] !== undefined)).length;
    const level = axisPct >= 80 ? 'متقدم' : axisPct >= 50 ? 'متوسط' : axisPct > 0 ? 'مبتدئ' : 'لم يبدأ';

    const LEVEL_OPTIONS = [['easy', 'سهل'], ['medium', 'متوسط'], ['hard', 'متقدم'], ['mixed', 'مختلط']];
    const LEVEL_DIFFICULTY = { easy: 1, medium: 2, hard: 3 };
    const defaultLevelOf = (quiz) => (quiz.level === 1 ? 'easy' : quiz.level === 3 ? 'hard' : 'medium');
    const bankQuestionsOf = (quiz) => (quiz.questions || [])
        .map((id) => (subject.questions || []).find((question) => question.id === id))
        .filter(Boolean);
    // The quiz's own level is the default only when it can actually serve a draw;
    // otherwise the quiz would open with nothing to draw.
    const levelOf = (quiz) => {
        if (levels[quiz.id]) return levels[quiz.id];
        const own = defaultLevelOf(quiz);
        const servable = bankQuestionsOf(quiz).filter((question) => difficultyOf(question) === LEVEL_DIFFICULTY[own]).length;
        return servable ? own : 'mixed';
    };
    const drawInfoOf = (quiz) => {
        const bankQuestions = bankQuestionsOf(quiz);
        const bankSize = bankQuestions.length;
        const base = quiz.questionCount || bankSize;
        const level = levelOf(quiz);
        const factor = level === 'medium' ? 1.2 : level === 'hard' ? 1.5 : 1;
        const wanted = Math.ceil(base * factor);
        const available = level === 'mixed'
            ? bankSize
            : bankQuestions.filter((question) => difficultyOf(question) === LEVEL_DIFFICULTY[level]).length;
        return { bankSize, level, wanted, available, drawn: Math.min(wanted, available) };
    };

    const startQuiz = (quiz) => {
        const run = study.startRun({
            mode: 'practice',
            subjectId: subject.id,
            quizId: quiz.id,
            level: levelOf(quiz),
        });
        if (run) navigate('/quiz');
    };

    return (
        <>
            <div className="st-crumbs">
                <span>المواد</span>
                <span className="st-crumb-sep">/</span>
                <span>{subject.title}</span>
                <span className="st-crumb-sep">/</span>
                <span>{axis.title}</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/subject')}>العودة للمادة ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">▤</span>
                        <span className="st-hero-title">{axis.title}</span>
                    </div>
                    <p className="st-hero-desc">{axis.description || '—'}</p>
                    <div className="st-axisprogress">
                        <Bar value={axisAnswered} max={questions.length || 1} label="تقدم المحور" />
                        <span className="st-axrow-pct">{axisPct}%</span>
                    </div>
                    <p className="st-axrow-note">
                        {quizzesDone}/{quizzes.length} اختبارات مكتملة · {axisCards.length} بطاقة تعليمية · البنك {axisBank} سؤالاً · شوهد {axisSeen} · مستوى التمكن الحالي: {level}
                    </p>
                    <div className="st-hero-actions" style={{ marginTop: 10 }}>
                        <Btn small variant="secondary" onClick={() => { study.openAxis(axis.id); navigate('/flashcards'); }}>
                            بطاقات المحور ({axisCards.length})
                        </Btn>
                    </div>
                </div>
                <div className="st-hero-stats">
                    <div className="st-stat">
                        <div><div className="st-stat-label">إجمالي الأسئلة</div><div className="st-stat-value">{questions.length}</div></div>
                    </div>
                    <div className="st-stat">
                        <div><div className="st-stat-label">المعدل العام</div><div className="st-stat-value">{average === null ? '—' : `${average}%`}</div></div>
                    </div>
                    <div className="st-stat">
                        <div><div className="st-stat-label">سجل المحاولات</div><div className="st-stat-value">{axisAttempts.length}</div></div>
                    </div>
                </div>
            </section>

            <section className="st-card">
                <div className="st-card-head st-card-head-plain">
                    <span className="st-card-icon">▦</span>
                    <span className="st-card-title">قائمة الاختبارات داخل المحور</span>
                </div>
                {quizzes.length ? (
                    <div className="st-quizlist">
                        {quizzes.map((quiz) => {
                            const best = (progress.best || {})[quiz.id];
                            const last = (progress.history || []).find((row) => row.quizId === quiz.id);
                            const drawInfo = drawInfoOf(quiz);
                            const bankSize = drawInfo.bankSize;
                            const drawnCount = drawInfo.drawn;
                            const seenCount = (quiz.questions || []).filter((id) => seen[id] !== undefined).length;
                            const finished = (quiz.questions || []).length > 0 && (quiz.questions || []).every((id) => done[id] !== undefined);
                            return (
                                <div className="st-quizrow" key={quiz.id}>
                                    <span className="st-quizrow-icon">▤</span>
                                    <div className="st-quizrow-main">
                                        <div className="st-quizrow-top">
                                            <span className="st-quizrow-title">{quiz.title}</span>
                                            <span className="st-chip" data-tone={quiz.level === 3 ? 'amber' : 'plain'}>
                                                {quiz.level === 3 ? 'صعب' : quiz.level === 2 ? 'متوسط' : 'سهل'}
                                            </span>
                                            <span className="st-chip" data-tone={finished ? 'green' : 'plain'}>{finished ? 'مكتمل' : 'لم يكتمل'}</span>
                                        </div>
                                        <p className="st-quizrow-meta">
                                            نوع الأسئلة: {quizTypesOf(quiz, subject)} · البنك {bankSize} سؤالاً · يُسحب {drawnCount} في المحاولة · شوهد {seenCount}
                                            {drawInfo.available < drawInfo.wanted ? ` · المتاح في هذا المستوى ${drawInfo.available} من ${drawInfo.wanted}` : ''}
                                            {quiz.minutes ? ` · مدة مقترحة ${quiz.minutes} دقيقة` : ''}
                                            {last ? ` · آخر نتيجة ${last.correct}/${last.total} (${last.percent}%)` : ''}
                                            {best ? ` · أفضل نتيجة ${best[0]}% في ${best[1]} محاولات` : ''}
                                        </p>
                                    </div>
                                    <select
                                        className="st-select st-quizrow-level"
                                        value={drawInfo.level}
                                        aria-label={`مستوى صعوبة ${quiz.title}`}
                                        onChange={(event) => setLevels((prev) => ({ ...prev, [quiz.id]: event.target.value }))}
                                    >
                                        {LEVEL_OPTIONS.map(([value, label]) => (
                                            <option key={value} value={value}>{label}</option>
                                        ))}
                                    </select>
                                    <Btn small disabled={!drawnCount} onClick={() => startQuiz(quiz)}>{last ? 'إعادة الاختبار' : 'ابدأ الاختبار'}</Btn>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <p className="st-empty">هاد المحور ما فيه اختبارات بعد.</p>
                )}
            </section>

            <section className="st-card">
                <div className="st-card-head st-card-head-plain">
                    <span className="st-card-icon">⏱</span>
                    <span className="st-card-title">سجل محاولاتك المفصل في هذا المحور</span>
                </div>
                {history.length ? (
                    <table className="st-table">
                        <thead>
                            <tr><th>الاختبار</th><th>التاريخ والوقت</th><th>النوع</th><th>النتيجة</th><th>المدة المستغرقة</th><th>الحالة</th></tr>
                        </thead>
                        <tbody>
                            {history.slice(0, 12).map((row) => {
                                const quiz = quizzes.find((item) => item.id === row.quizId);
                                return (
                                    <tr key={row.id}>
                                        <td>{quiz ? quiz.title : 'جولة مراجعة'}</td>
                                        <td>{new Date(row.at).toLocaleString('ar-MA', { dateStyle: 'short', timeStyle: 'short' })}</td>
                                        <td>{row.mode === 'exam' ? 'امتحان' : 'تدريب'}</td>
                                        <td>{row.correct}/{row.total} ({row.percent}%)</td>
                                        <td>{Math.floor((row.seconds || 0) / 60)} د {(row.seconds || 0) % 60} ث</td>
                                        <td><span className="st-chip" data-tone={row.percent >= 70 ? 'green' : 'amber'}>{row.percent >= 70 ? 'مكتمل' : 'يحتاج مراجعة'}</span></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                ) : (
                    <p className="st-empty">ما زال ما كملت حتى محاولة في هاد المحور.</p>
                )}
            </section>
        </>
    );
}
