import React, { useMemo, useState } from 'react';
import { useNavigate } from '@instinct/files';
import { useStudy } from '../core/sessionEngine';
import { Bar, Btn, Chip, Empty } from '../components/layout/atoms';
import { DIFFICULTY_LABELS, bankStreak, correctSummary, difficultyOf, typeLabel } from '../core/index.js';

export function BankScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const subjects = study.allSubjects || [];
    const [selectedSubject, setSelectedSubject] = useState('all');
    const [selectedType, setSelectedType] = useState('all');
    const [expandedId, setExpandedId] = useState(null);

    const items = useMemo(() => {
        const list = [];
        for (const subj of subjects) {
            if (selectedSubject !== 'all' && subj.id !== selectedSubject) continue;
            const prog = study.progressOf(subj.id);
            const bankMap = prog.bank || {};
            for (const q of subj.questions || []) {
                if (bankMap[q.id] === undefined) continue;
                if (selectedType !== 'all' && q.type !== selectedType) continue;
                const streak = bankStreak(prog, q.id) || 0;
                const axisTitle = ((subj.axes || []).find((a) => a.id === q.axis) || {}).title || '';
                list.push({
                    subject: subj,
                    question: q,
                    streak,
                    axisTitle,
                });
            }
        }
        return list;
    }, [subjects, study, selectedSubject, selectedType]);

    const totalAllBank = useMemo(() => {
        return subjects.reduce((sum, subj) => sum + Object.keys((study.progressOf(subj.id).bank) || {}).length, 0);
    }, [subjects, study]);

    const startBankRun = (targetSubjId) => {
        const fallbackSubj = subjects.find((s) => Object.keys((study.progressOf(s.id).bank) || {}).length > 0) || study.subject || subjects[0];
        const subjId = targetSubjId && targetSubjId !== 'all' ? targetSubjId : (fallbackSubj ? fallbackSubj.id : null);
        if (!subjId) return;
        const run = study.startRun({ mode: 'bank', subjectId: subjId });
        if (run) navigate('/quiz');
    };

    const masteredCount = useMemo(() => {
        return subjects.reduce((sum, subj) => {
            const done = (study.progressOf(subj.id).done) || {};
            return sum + Object.values(done).filter((v) => v === 1).length;
        }, 0);
    }, [subjects, study]);

    const totalAnswered = useMemo(() => {
        return subjects.reduce((sum, subj) => sum + Object.keys((study.progressOf(subj.id).done) || {}).length, 0);
    }, [subjects, study]);

    const overallAccuracy = totalAnswered ? Math.round((masteredCount / totalAnswered) * 100) : 0;

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
                <span className="st-crumb-sep">/</span>
                <span>بنك الأخطاء</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/')}>العودة للرئيسية ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">!</span>
                        <span className="st-hero-title">بنك الأخطاء والمراجعة المركزة</span>
                    </div>
                    <p className="st-hero-desc">
                        تُضاف الأسئلة تلقائياً عند الإجابة الخاطئة، ولا يخرج السؤال من البنك إلا بعد إجابتين صحيحتين في محاولتين منفصلتين.
                    </p>
                    <div className="st-hero-actions">
                        <Btn
                            disabled={!items.length}
                            onClick={() => startBankRun(selectedSubject !== 'all' ? selectedSubject : (items[0] && items[0].subject.id))}
                        >
                            ابدأ مراجعة الأخطاء ({items.length})
                        </Btn>
                        <Btn variant="secondary" onClick={() => navigate('/subject')}>تصفح المواد</Btn>
                    </div>
                </div>
                <div className="st-hero-side">
                    <div className="st-hero-figs">
                        <span><strong>إجمالي الأسئلة في البنك:</strong> {totalAllBank}</span>
                        <span><strong>معدل الدقة العام:</strong> {overallAccuracy}%</span>
                        <span><strong>القاعدة:</strong> إجابتان صحيحتان في محاولتين</span>
                    </div>
                </div>
            </section>

            <div className="st-stats">
                <div className="st-stat">
                    <div><div className="st-stat-label">أسئلة البنك المعروضة</div><div className="st-stat-value">{items.length}</div></div>
                    <span className="st-stat-icon red">!</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">إجمالي بنك الأخطاء</div><div className="st-stat-value">{totalAllBank}</div></div>
                    <span className="st-stat-icon amber">↺</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">الأسئلة المتقنة</div><div className="st-stat-value">{masteredCount}</div></div>
                    <span className="st-stat-icon green">✓</span>
                </div>
                <div className="st-stat">
                    <div><div className="st-stat-label">معدل الأداء</div><div className="st-stat-value">{overallAccuracy}%</div></div>
                    <span className="st-stat-icon">↗</span>
                </div>
            </div>

            <section className="st-card">
                <div className="st-card-head">
                    <span className="st-card-icon">▦</span>
                    <span className="st-card-title">تصفية الأسئلة المحفوظة في البنك</span>
                </div>
                <div className="st-filter-row">
                    <label className="st-field">
                        <span className="st-field-label">المادة</span>
                        <select className="st-select" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
                            <option value="all">كل المواد</option>
                            {subjects.map((s) => (
                                <option key={s.id} value={s.id}>{s.title}</option>
                            ))}
                        </select>
                    </label>
                    <label className="st-field">
                        <span className="st-field-label">نوع السؤال</span>
                        <select className="st-select" value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>
                            <option value="all">كل الأنواع</option>
                            <option value="qcm">اختيار من متعدد</option>
                            <option value="truefalse">صح أو خطأ</option>
                            <option value="ordering">ترتيب المراحل</option>
                            <option value="matching">الربط</option>
                            <option value="fill">إملاء الفراغات</option>
                            <option value="case">حالة تطبيقية</option>
                        </select>
                    </label>
                </div>

                {items.length ? (
                    <div className="st-bank-list">
                        {items.map(({ subject, question, streak, axisTitle }) => {
                            const key = `${subject.id}/${question.id}`;
                            const isOpen = expandedId === key;
                            const diff = difficultyOf(question);
                            return (
                                <article className="st-bank-item" key={key}>
                                    <div className="st-bank-item-top">
                                        <div className="st-bank-badges">
                                            <Chip tone="brand">{subject.title}</Chip>
                                            <Chip tone="plain">{typeLabel(question)}</Chip>
                                            <Chip tone={diff === 3 ? 'amber' : 'plain'}>{DIFFICULTY_LABELS[diff] || 'متوسط'}</Chip>
                                            <Chip tone={streak > 0 ? 'green' : 'red'}>تثبيت {streak}/2</Chip>
                                        </div>
                                        <div className="st-bank-item-actions">
                                            <Btn small variant="ghost" onClick={() => setExpandedId(isOpen ? null : key)}>
                                                {isOpen ? 'إخفاء التصحيح' : 'عرض التصحيح'}
                                            </Btn>
                                            <Btn small variant="secondary" onClick={() => startBankRun(subject.id)}>
                                                مراجعة المادة
                                            </Btn>
                                        </div>
                                    </div>
                                    <p className="st-bank-prompt">{question.prompt || question.statement || question.front}</p>
                                    {axisTitle ? <p className="st-bank-meta">المحور: {axisTitle}</p> : null}
                                    <div className="st-bank-prog">
                                        <Bar value={streak} max={2} label="تقدم إخراج السؤال من بنك الأخطاء" />
                                        <span className="st-axrow-pct">{streak} من 2</span>
                                    </div>
                                    {isOpen ? (
                                        <div className="st-bank-solution">
                                            <p className="st-corr-text"><strong>الإجابة الصحيحة:</strong> {correctSummary(question)}</p>
                                            {question.explain ? <p className="st-corr-text"><strong>التعليل:</strong> {question.explain}</p> : null}
                                            {question.commonError ? <p className="st-corr-text"><strong>خطأ شائع:</strong> {question.commonError}</p> : null}
                                        </div>
                                    ) : null}
                                </article>
                            );
                        })}
                    </div>
                ) : (
                    <Empty
                        title="بنك الأخطاء خالٍ حالياً"
                        action={<Btn onClick={() => navigate('/mixed')}>ابدأ جولة تدريبية</Btn>}
                    >
                        لا توجد أسئلة بحاجة إلى مراجعة وفق التصفية الحالية. أي خطأ في الاختبارات أو التدريب سيظهر هنا تلقائياً.
                    </Empty>
                )}
            </section>
        </>
    );
}
