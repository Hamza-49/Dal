import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@instinct/files';
import { MODE_LABELS, useStudy } from '../core/sessionEngine';
import { Bar, Btn, Chip, Empty } from '../components/layout/atoms';
import { CorrectionPanel, QuestionBody } from '../components/questions/questions';
import { DIFFICULTY_LABELS, difficultyOf, feedback as feedbackOf, formatClock, grade as gradeOf, typeLabel } from '../core/index.js';

export function QuizScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const { run } = study;
    const [now, setNow] = useState(() => Date.now());
    const finishing = useRef(false);
    const mountAttemptId = useRef(run ? run.attemptId : null);

    useEffect(() => {
        if (run && run.attemptId !== mountAttemptId.current) {
            finishing.current = false;
            mountAttemptId.current = run.attemptId;
        }
    }, [run && run.attemptId]);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!run || run.finished || !run.endsAt || finishing.current) return;
        if (now >= run.endsAt) {
            finishing.current = true;
            study.finish();
            navigate('/result');
        }
    }, [now, run]);

    useEffect(() => {
        if (run && run.finished && run.attemptId === mountAttemptId.current) {
            navigate('/result');
        }
    }, [run && run.finished, run && run.attemptId]);

    if (!study.ready || !study.hydrated) {
        return <p className="st-loading">جارٍ تحميل جلستك…</p>;
    }

    if (!run || !run.order || !run.order.length) {
        return (
            <Empty title="لا توجد جلسة جارية" action={<Btn onClick={() => navigate('/subject')}>رجوع إلى المادة</Btn>}>
                ابدأ اختباراً من صفحة المادة، أو افتح جولة مختلطة من الصفحة الرئيسية.
            </Empty>
        );
    }

    const found = study.resolve(run.order[run.i]);
    if (!found) {
        return <Empty title="تعذّر العثور على هذا السؤال" action={<Btn onClick={() => navigate('/subject')}>رجوع</Btn>} />;
    }

    const { question, subject } = found;
    const total = run.order.length;
    const given = run.answers[run.order[run.i]];
    const answered = given !== undefined;
    const exam = run.mode === 'exam';
    const graded = question.type !== 'flashcard';
    const showFeedback = answered && !exam && graded;
    const result = answered && graded ? gradeOf(question, given) : null;
    const note = result ? feedbackOf(question, given, result) : null;
    const editable = !answered || exam;
    const isLast = run.i + 1 >= total;
    const remaining = run.endsAt ? run.endsAt - now : 0;
    const elapsed = now - (run.startedAt || now);
    const low = run.endsAt && remaining < 60000;
    const inBank = Boolean((study.progressOf(subject.id).bank || {})[question.id] !== undefined);

    const next = () => {
        study.advance();
        if (isLast) navigate('/result');
    };
    const back = () => {
        if (run.i === 0) return;
        study.goTo(run.i - 1);
    };

    return (
        <div className="st-run">
            <div className="st-crumbs">
                <span>{subject.title}</span>
                <span className="st-crumb-sep">/</span>
                <span>{MODE_LABELS[run.mode] || run.mode}</span>
            </div>

            <div className="st-runhead">
                <div className="st-runmeta">
                    <Chip tone="brand">{MODE_LABELS[run.mode] || run.mode}</Chip>
                    {run.difficulty ? <Chip>{DIFFICULTY_LABELS[run.difficulty]}</Chip> : null}
                    <span className="st-run-count">السؤال {run.i + 1} من {total}</span>
                    {!exam && (run.streak || 0) > 1 ? <Chip tone="green">سلسلة {run.streak} ✓</Chip> : null}
                    {!exam && (run.xp || 0) > 0 ? <Chip tone="amber">+{run.xp} XP</Chip> : null}
                </div>
                <div className="st-timer" data-low={low ? '1' : '0'} aria-live="off">
                    <span className="st-timer-label">{run.endsAt ? 'باقي' : 'الوقت'}</span>
                    <span className="st-timer-value">{formatClock(run.endsAt ? remaining : elapsed)}</span>
                </div>
            </div>
            <Bar value={run.i + (answered ? 1 : 0)} max={total} label="تقدم الجلسة" />

            <div className="st-qcard">
                <div className="st-qmeta">
                    <span className="st-qtype">{typeLabel(question)}</span>
                    <span className="st-qdiff" data-d={difficultyOf(question)}>{DIFFICULTY_LABELS[difficultyOf(question)]}</span>
                    {question.chapter ? <span className="st-qchapter">{question.chapter}</span> : null}
                </div>
                {question.type === 'fill' || question.type === 'case' || question.type === 'flashcard' || question.type === 'matching' || question.type === 'ordering' ? (
                    question.prompt ? <h2 className="st-qprompt">{question.prompt}</h2> : null
                ) : question.type === 'truefalse' ? (
                    <h2 className="st-qprompt">{question.statement}</h2>
                ) : (
                    <h2 className="st-qprompt">{question.prompt}</h2>
                )}
                <QuestionBody
                    key={`${question.id}:${run.i}`}
                    question={question}
                    given={given}
                    onAnswer={study.recordAnswer}
                    showFeedback={showFeedback}
                    editable={editable}
                />
            </div>

            {showFeedback && note ? (
                <CorrectionPanel
                    question={question}
                    result={result}
                    feedback={note}
                    inBank={inBank}
                    onAddToBank={() => study.addToBank(subject.id, question.id)}
                />
            ) : null}

            {exam ? <p className="st-hint st-exam-note">الامتحان بلا تصحيح فوري، والنتيجة كاملة في الأخير.</p> : null}

            <div className="st-quiz-foot">
                <Btn variant="secondary" small disabled={run.i === 0} onClick={back}>السابق</Btn>
                {answered || exam ? (
                    <Btn onClick={next}>{isLast ? (exam ? 'إنهاء وعرض النتيجة' : 'عرض النتيجة') : 'التالي'}</Btn>
                ) : (
                    <Btn variant="secondary" onClick={next}>{isLast ? 'إنهاء بلا إجابة' : 'تخطي إلى المراجعة'}</Btn>
                )}
                {!answered && !exam ? <span className="st-hint">أجب ليظهر التصحيح فوراً</span> : null}
            </div>
        </div>
    );
}
