import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@instinct/files';
import { useStudy } from '../core/sessionEngine';
import { Btn, Chip, Empty } from '../components/layout/atoms';
import { validateSubjectFile } from '../core/schemaValidator.js';

const EXAM_TYPE_OPTIONS = [
    { value: 'qcm', label: 'اختيار من متعدد (QCM — خيارات صحيحة وخاطئة)' },
    { value: 'true_false', label: 'صح أو خطأ (True / False)' },
    { value: 'ordering', label: 'ترتيب المراحل (Ordering)' },
    { value: 'matching', label: 'الربط بين العناصر (Matching)' },
    { value: 'fill_in_the_blanks', label: 'إملاء الفراغات (Fill in the Blanks)' },
    { value: 'cas_pratique', label: 'حالة تطبيقية (Cas Pratique)' },
];

const DIFFICULTY_OPTIONS = [
    { value: 'easy', label: 'سهل (Easy)' },
    { value: 'medium', label: 'متوسط (Medium)' },
    { value: 'hard', label: 'متقدم (Hard)' },
];

function slugifyId(input, fallback = 'item') {
    const raw = String(input || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return raw || fallback;
}

function defaultDifficultyForQuiz(quizIndex) {
    return quizIndex === 0 ? 'easy' : quizIndex === 1 ? 'medium' : 'hard';
}

function makeQuestionByExamType(examType, index, axisTitle, quizTitle, quizIndex) {
    const n = index + 1;
    const conceptId = `concept-${slugifyId(axisTitle, 'ax')}-${Math.ceil(n / 2)}`;
    const difficulty = defaultDifficultyForQuiz(quizIndex);

    if (examType === 'qcm') {
        return {
            type: 'qcm',
            conceptId,
            difficulty,
            selectionMode: 'multi',
            prompt: `(${quizTitle} · سؤال ${n}) اختر العبارات الصحيحة المرتبطة بـ «${axisTitle}»:`,
            options: [
                { id: 'opt-1', text: `قاعدة صحيحة في ${axisTitle}`, isCorrect: true },
                { id: 'opt-2', text: `مقتضى صحيح مكمل في ${axisTitle}`, isCorrect: true },
                { id: 'opt-3', text: 'افتراض خاطئ خارج المحور', isCorrect: false },
                { id: 'opt-4', text: 'استثناء غير مقرر', isCorrect: false },
            ],
            correctExplanation: `الخيارات الصحيحة تعكس المقتضيات المعتمدة في ${axisTitle}.`,
            incorrectExplanation: 'تجنب الخلط بين القواعد المقررة والفرضيات الخاطئة.',
            commonMistake: 'الاكتفاء بخيار صحيح واحد دون مراجعة باقي البدائل في الأسئلة متعددة الاختيارات الصحيحة.',
        };
    }

    if (examType === 'true_false') {
        return {
            type: 'true_false',
            conceptId,
            difficulty,
            statement: `(${quizTitle} · سؤال ${n}) تتحقق المشروعية في «${axisTitle}» باحترام الشروط المقررة قانوناً.`,
            correctAnswer: true,
            whenTrueExplanation: `العبارة صحيحة لأن احترام الشروط المقررة أساس في ${axisTitle}.`,
            whenFalseExplanation: 'العبارة ليست خاطئة في أصلها العام.',
            correctedStatement: `تتحقق المشروعية في «${axisTitle}» باحترام الشروط المقررة قانوناً.`,
            commonMistake: 'تعميم الاستثناء على القاعدة العامة.',
        };
    }

    if (examType === 'ordering') {
        return {
            type: 'ordering',
            conceptId,
            difficulty,
            instruction: `(${quizTitle} · سؤال ${n}) رتّب مراحل «${axisTitle}» من البداية إلى النهاية:`,
            items: [
                { id: 'step-1', text: 'افتتاح المسطرة وتقديم الطلب', note: 'المرحلة الأولى' },
                { id: 'step-2', text: 'الدراسة والبحث والتحقق', note: 'المرحلة الثانية' },
                { id: 'step-3', text: 'اتخاذ القرار والتبليغ', note: 'المرحلة الثالثة' },
            ],
            generalExplanation: `الترتيب المنطقي والزمني لمراحل ${axisTitle}.`,
            commonMistake: 'تقديم مرحلة القرار على مرحلة الدراسة والتحقق.',
        };
    }

    if (examType === 'matching') {
        return {
            type: 'matching',
            conceptId,
            difficulty,
            instruction: `(${quizTitle} · سؤال ${n}) اربط كل عنصر في «${axisTitle}» بما يناسبه:`,
            pairs: [
                { term: 'الاختصاص', definition: `نطاق الصلاحية في ${axisTitle}`, isDistractor: false },
                { term: 'الأثر', definition: `النتيجة القانونية في ${axisTitle}`, isDistractor: false },
                { term: 'الرقابة', definition: `التحقق من سلامة التطبيق في ${axisTitle}`, isDistractor: false },
                { term: '', definition: 'تعريف مشوّش غير مطابق للمحور', isDistractor: true },
            ],
            explanation: `كل عنصر يرتبط بتعريفه الدقيق ضمن ${axisTitle}.`,
            commonMistake: 'ربط عنصر بتعريف عام أو مشوّش.',
        };
    }

    if (examType === 'fill_in_the_blanks') {
        return {
            type: 'fill_in_the_blanks',
            conceptId,
            difficulty,
            instruction: `(${quizTitle} · سؤال ${n}) أكمل النص الخاص بـ «${axisTitle}» بالكلمات المناسبة:`,
            fullText: `يعتمد تنظيم {{b1}} في ${axisTitle} على احترام {{b2}}.`,
            blanks: [
                { id: 'b1', acceptedWordIds: ['w1'] },
                { id: 'b2', acceptedWordIds: ['w2'] },
            ],
            wordBank: [
                { id: 'w1', text: 'الإطار القانوني', isDistractor: false },
                { id: 'w2', text: 'الضوابط المقررة', isDistractor: false },
                { id: 'w3', text: 'عبارة مضللة', isDistractor: true },
            ],
            explanation: 'اكتمال العبارة يوضّح الرابط بين الإطار المعتمد والضوابط المنظمة.',
            commonMistake: 'اختيار كلمة مضللة لا تنسجم مع سياق الجملة.',
        };
    }

    return {
        type: 'cas_pratique',
        conceptId,
        difficulty,
        instruction: `(${quizTitle} · حالة ${n}) ادرس الوقائع وأجب عن السؤال التطبيقي في «${axisTitle}»:`,
        facts: `عُرضت نازلة مرتبطة بتطبيق مقتضيات «${axisTitle}» مع إشكال حول مدى استيفاء الشروط المطلوبة.`,
        subQuestions: [
            {
                id: 'sub-1',
                prompt: `ما الحل القانوني الصحيح للنازلة وفق «${axisTitle}»؟`,
                options: [
                    { id: 'c1', text: `تطبيق القاعدة المقررة في ${axisTitle}` },
                    { id: 'c2', text: 'إهمال الشرط الجوهري المقرر' },
                ],
                correctOptionIds: ['c1'],
                legalReasoning: `يُفصل في النازلة استناداً إلى القاعدة المنظمة لـ ${axisTitle}.`,
            },
        ],
        explanation: `تحليل الوقائع وربطها بمقتضيات ${axisTitle}.`,
        commonMistake: 'عدم ربط الوقائع بالقاعدة القانونية المنظمة للمحور.',
    };
}

function syncQuestionsForExam(currentList, targetCount, examType, axisTitle, quizTitle, quizIndex) {
    const safeCount = Math.max(1, Math.min(100, Number(targetCount) || 1));
    const list = Array.isArray(currentList) ? currentList : [];
    const next = [];
    for (let i = 0; i < safeCount; i += 1) {
        const existing = list[i];
        if (existing && existing.type === examType) {
            next.push(existing);
        } else {
            const template = makeQuestionByExamType(examType, i, axisTitle, quizTitle, quizIndex);
            if (existing && existing.conceptId) template.conceptId = existing.conceptId;
            if (existing && existing.difficulty) template.difficulty = existing.difficulty;
            next.push(template);
        }
    }
    return next;
}

function makeExamItem(examIndex, axisTitle, examType = 'qcm', questionCount = 5) {
    const num = examIndex + 1;
    const title = `اختبار ${num} — ${axisTitle || 'المحور'}`;
    const count = Math.max(1, Math.min(100, Number(questionCount) || 5));
    return {
        key: `ex-${examIndex}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        description: `اختبار ${EXAM_TYPE_OPTIONS.find((t) => t.value === examType)?.label || examType} داخل ${axisTitle || 'المحور'}.`,
        type: examType,
        questionCount: count,
        durationMinutes: Math.max(5, count * 2),
        questions: syncQuestionsForExam([], count, examType, axisTitle, title, examIndex),
    };
}

function makeFlashcardItem(cardIndex, axisTitle) {
    const n = cardIndex + 1;
    return {
        key: `fc-${cardIndex}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        front: `بطاقة ${n} — ${axisTitle || 'المحور'}`,
        back: `ملخص الفكرة أو القاعدة ${n} في ${axisTitle || 'المحور'}.`,
        difficulty: 'easy',
        tags: [axisTitle || 'بطاقات'],
    };
}

function syncFlashcardsCount(currentCards, targetCount, axisTitle) {
    const safeCount = Math.max(0, Math.min(100, Number(targetCount) || 0));
    const cards = Array.isArray(currentCards) ? currentCards : [];
    if (cards.length === safeCount) return cards;
    if (cards.length > safeCount) return cards.slice(0, safeCount);
    const next = cards.slice();
    for (let i = cards.length; i < safeCount; i += 1) {
        next.push(makeFlashcardItem(i, axisTitle));
    }
    return next;
}

function makeAxisBlock(axisIndex) {
    const num = axisIndex + 1;
    const title = `المحور ${num}`;
    return {
        key: `ax-${axisIndex}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        summary: `محور دراسي رقم ${num} يتضمن اختبارات مستقلة وبطاقات تعليمية مخصصة.`,
        examsCount: 1,
        exams: [makeExamItem(0, title, 'qcm', 5)],
        flashcardsCount: 2,
        flashcards: [makeFlashcardItem(0, title), makeFlashcardItem(1, title)],
    };
}

function syncExamsCount(currentExams, targetCount, axisTitle) {
    const safeCount = Math.max(1, Math.min(20, Number(targetCount) || 1));
    const exams = Array.isArray(currentExams) ? currentExams : [];
    if (exams.length === safeCount) return exams;
    if (exams.length > safeCount) return exams.slice(0, safeCount);
    const next = exams.slice();
    for (let i = exams.length; i < safeCount; i += 1) {
        next.push(makeExamItem(i, axisTitle, 'qcm', 5));
    }
    return next;
}

function syncExamsForRender(ax) {
    return syncExamsCount(ax.exams, ax.examsCount, ax.title);
}

function specDifficultyOf(ex) {
    const first = ex && Array.isArray(ex.questions) && ex.questions[0];
    return first ? first.difficulty : 'easy';
}

function buildSubjectFileFromState(form) {
    const subjectId = slugifyId(form.subjectId || form.title, 'subject-custom');
    const subjectName = String(form.title || '').trim() || 'مادة جديدة';

    const modules = (form.axes || []).map((ax, aIdx) => {
        const moduleId = `mod-${aIdx + 1}-${slugifyId(ax.title, 'axis')}`;
        const axisTitle = String(ax.title || '').trim() || `المحور ${aIdx + 1}`;
        const examsList = syncExamsCount(ax.exams, ax.examsCount, axisTitle);

        const quizzes = examsList.map((ex, eIdx) => {
            const quizId = `${moduleId}-quiz-${eIdx + 1}`;
            const quizTitle = String(ex.title || '').trim() || `اختبار ${eIdx + 1}`;
            const examType = EXAM_TYPE_OPTIONS.some((t) => t.value === ex.type) ? ex.type : 'qcm';
            const qCount = Math.max(1, Math.min(100, Number(ex.questionCount) || 1));
            const rawSpecs = syncQuestionsForExam(ex.questions, qCount, examType, axisTitle, quizTitle, eIdx);

            const questions = rawSpecs.map((spec, qIdx) => {
                const questionId = `${quizId}-q-${qIdx + 1}`;
                const commonBase = {
                    id: questionId,
                    subjectId,
                    moduleId,
                    quizId,
                    conceptId: slugifyId(spec.conceptId, `${moduleId}-c${qIdx + 1}`),
                    difficulty: ['easy', 'medium', 'hard'].includes(spec.difficulty) ? spec.difficulty : defaultDifficultyForQuiz(eIdx),
                };

                if (examType === 'qcm') {
                    const opts = (spec.options || []).map((o, oIdx) => ({
                        id: `${questionId}-opt-${oIdx + 1}`,
                        text: String(o.text || '').trim() || `خيار ${oIdx + 1}`,
                    }));
                    const correctOptionIds = (spec.options || [])
                        .map((o, oIdx) => (o.isCorrect ? `${questionId}-opt-${oIdx + 1}` : null))
                        .filter(Boolean);
                    const finalCorrect = correctOptionIds.length ? correctOptionIds : [opts[0].id];
                    return {
                        ...commonBase,
                        type: 'qcm',
                        selectionMode: finalCorrect.length > 1 ? 'multi' : (spec.selectionMode || 'single'),
                        prompt: String(spec.prompt || '').trim() || `سؤال ${qIdx + 1}`,
                        options: opts,
                        correctOptionIds: finalCorrect,
                        feedback: {
                            correctExplanation: spec.correctExplanation || 'إجابة صحيحة.',
                            incorrectExplanation: spec.incorrectExplanation || 'راجع شروط القاعدة.',
                            commonMistake: spec.commonMistake || 'الخلط بين الخيارات.',
                        },
                    };
                }

                if (examType === 'true_false') {
                    return {
                        ...commonBase,
                        type: 'true_false',
                        statement: String(spec.statement || '').trim() || `عبارة ${qIdx + 1}`,
                        correctAnswer: Boolean(spec.correctAnswer),
                        feedback: {
                            whenTrueExplanation: spec.whenTrueExplanation || 'توضيح حالة الصواب.',
                            whenFalseExplanation: spec.whenFalseExplanation || 'توضيح حالة الخطأ.',
                            correctedStatement: spec.correctedStatement || '',
                            commonMistake: spec.commonMistake || 'الخطأ الشائع في العبارة.',
                        },
                    };
                }

                if (examType === 'ordering') {
                    const items = (spec.items || []).map((it, itIdx) => ({
                        id: `${questionId}-step-${itIdx + 1}`,
                        text: String(it.text || '').trim() || `مرحلة ${itIdx + 1}`,
                    }));
                    return {
                        ...commonBase,
                        type: 'ordering',
                        instruction: String(spec.instruction || '').trim() || 'رتّب المراحل:',
                        items,
                        correctOrder: items.map((it) => it.id),
                        feedback: {
                            generalExplanation: spec.generalExplanation || 'الترتيب الصحيح للمراحل.',
                            commonMistake: spec.commonMistake || 'قلب ترتيب المراحل.',
                            stepExplanations: items.map((it, itIdx) => ({
                                stepId: it.id,
                                note: (spec.items && spec.items[itIdx] && spec.items[itIdx].note) || `المرحلة ${itIdx + 1}`,
                            })),
                        },
                    };
                }

                if (examType === 'matching') {
                    const validPairs = (spec.pairs || []).filter((p) => !p.isDistractor && String(p.term || '').trim());
                    const terms = validPairs.map((p, pIdx) => ({
                        id: `${questionId}-t-${pIdx + 1}`,
                        label: String(p.term).trim(),
                    }));
                    const definitions = (spec.pairs || []).map((p, pIdx) => ({
                        id: `${questionId}-d-${pIdx + 1}`,
                        text: String(p.definition || '').trim() || `تعريف ${pIdx + 1}`,
                    }));
                    const distractorDefinitionIds = (spec.pairs || [])
                        .map((p, pIdx) => (p.isDistractor ? `${questionId}-d-${pIdx + 1}` : null))
                        .filter(Boolean);
                    const correctPairs = terms.map((t, tIdx) => ({
                        termId: t.id,
                        definitionId: definitions[tIdx] ? definitions[tIdx].id : definitions[0].id,
                    }));
                    return {
                        ...commonBase,
                        type: 'matching',
                        instruction: String(spec.instruction || '').trim() || 'اربط العناصر بما يناسبها:',
                        terms: terms.length ? terms : [{ id: `${questionId}-t-1`, label: 'عنصر 1' }],
                        definitions: definitions.length ? definitions : [{ id: `${questionId}-d-1`, text: 'تعريف 1' }],
                        correctPairs,
                        distractorDefinitionIds,
                        shuffleTerms: true,
                        shuffleDefinitions: true,
                        feedback: {
                            explanation: spec.explanation || 'مطابقة العناصر وفق المفهوم.',
                            commonMistake: spec.commonMistake || 'عدم التمييز بين المصطلحات.',
                        },
                    };
                }

                if (examType === 'fill_in_the_blanks') {
                    const fullText = String(spec.fullText || '').trim() || `نص يحتوي على {{b1}}.`;
                    const blanks = (spec.blanks || []).map((b, bIdx) => ({
                        id: b.id || `b${bIdx + 1}`,
                        acceptedWordIds: Array.isArray(b.acceptedWordIds) && b.acceptedWordIds.length ? b.acceptedWordIds : ['w1'],
                    }));
                    const wordBank = (spec.wordBank || []).map((w, wIdx) => ({
                        id: w.id || `w${wIdx + 1}`,
                        text: String(w.text || '').trim() || `كلمة ${wIdx + 1}`,
                        isDistractor: Boolean(w.isDistractor),
                    }));
                    return {
                        ...commonBase,
                        type: 'fill_in_the_blanks',
                        instruction: String(spec.instruction || '').trim() || 'أكمل الفراغات:',
                        fullText,
                        blanks,
                        wordBank,
                        wordBankRules: { shuffle: true, preventReuseInSameQuestion: true },
                        feedback: {
                            explanation: spec.explanation || 'توضيح إتمام النص.',
                            commonMistake: spec.commonMistake || 'الخلط بين الكلمات.',
                        },
                    };
                }

                const subQuestions = (spec.subQuestions || []).map((sq, sqIdx) => {
                    const opts = (sq.options || []).map((o, oIdx) => ({
                        id: o.id || `${questionId}-sq${sqIdx + 1}-o${oIdx + 1}`,
                        text: String(o.text || '').trim() || `خيار ${oIdx + 1}`,
                    }));
                    return {
                        id: sq.id || `${questionId}-sub-${sqIdx + 1}`,
                        prompt: String(sq.prompt || '').trim() || 'سؤال الحالة التطبيقية',
                        options: opts,
                        correctOptionIds: Array.isArray(sq.correctOptionIds) && sq.correctOptionIds.length ? sq.correctOptionIds : [opts[0].id],
                        legalReasoning: sq.legalReasoning || 'التعليل القانوني للحالة.',
                    };
                });

                return {
                    ...commonBase,
                    type: 'cas_pratique',
                    instruction: String(spec.instruction || '').trim() || 'حالة تطبيقية:',
                    facts: String(spec.facts || '').trim() || 'وقائع النازلة.',
                    subQuestions,
                    feedback: {
                        explanation: spec.explanation || 'تحليل شامل للحالة التطبيقية.',
                        commonMistake: spec.commonMistake || 'تجاهل شرط أساسي في الوقائع.',
                    },
                };
            });

            return {
                id: quizId,
                moduleId,
                subjectId,
                title: quizTitle,
                description: ex.description || '',
                difficulty: ['easy', 'medium', 'hard'].includes(specDifficultyOf(ex)) ? specDifficultyOf(ex) : defaultDifficultyForQuiz(eIdx),
                recommendedDurationMinutes: Math.max(1, Number(ex.durationMinutes) || qCount * 2),
                shuffleQuestions: true,
                shuffleOptions: true,
                questionCount: qCount,
                questions,
            };
        });

        return {
            id: moduleId,
            subjectId,
            order: aIdx + 1,
            title: axisTitle,
            summary: ax.summary || `ملخص ${axisTitle}`,
            quizzes,
            _flashcards: syncFlashcardsCount(ax.flashcards, ax.flashcardsCount, axisTitle).map((fc, fcIdx) => ({
                id: `${moduleId}-fc-${fcIdx + 1}`,
                subjectId,
                moduleId,
                front: String(fc.front || '').trim() || `بطاقة ${fcIdx + 1}`,
                back: String(fc.back || '').trim() || `محتوى البطاقة ${fcIdx + 1}`,
                difficulty: ['easy', 'medium', 'hard'].includes(fc.difficulty) ? fc.difficulty : 'easy',
                tags: Array.isArray(fc.tags) && fc.tags.length ? fc.tags : [axisTitle],
            })),
        };
    });

    const flashcards = modules.flatMap((m) => m._flashcards);
    const cleanModules = modules.map(({ _flashcards, ...rest }) => rest);

    return {
        subject: {
            id: subjectId,
            name: subjectName,
            code: subjectId.toUpperCase().slice(0, 8),
            description: String(form.description || '').trim() || `مادة ${subjectName}`,
            defaultTimerMinutes: 20,
        },
        modules: cleanModules,
        flashcards,
    };
}

/* ------------------------------------------------- per-type question fields --- */

function asList(value) {
    return Array.isArray(value) ? value : [];
}

function QuestionFields({ spec, type, onPatch }) {
    const set = (key, value) => onPatch((sp) => ({ ...sp, [key]: value }));
    const editAt = (key, index, value) => onPatch((sp) => {
        const list = asList(sp[key]).slice();
        list[index] = { ...list[index], ...value };
        return { ...sp, [key]: list };
    });
    const removeAt = (key, index) => onPatch((sp) => {
        const list = asList(sp[key]).slice();
        list.splice(index, 1);
        return { ...sp, [key]: list };
    });
    const addTo = (key, item) => onPatch((sp) => ({ ...sp, [key]: [...asList(sp[key]), item] }));

    if (type === 'qcm') {
        const options = asList(spec.options);
        return (
            <div className="st-field" style={{ flex: 2 }}>
                <span className="st-field-label">الخيارات — اكتب نص كل خيار وحدد الصحيح</span>
                <div className="st-builder-qlist">
                    {options.map((opt, oIdx) => (
                        <div key={opt.id || oIdx} className="st-row-btns" style={{ alignItems: 'center', marginBottom: 4 }}>
                            <input
                                type="checkbox"
                                checked={Boolean(opt.isCorrect)}
                                title="خيار صحيح"
                                onChange={(e) => editAt('options', oIdx, { isCorrect: e.target.checked })}
                            />
                            <span className="st-builder-qnum">خ{oIdx + 1}</span>
                            <input
                                type="text"
                                className="st-select"
                                style={{ flex: 1 }}
                                placeholder={`نص الخيار ${oIdx + 1}`}
                                value={opt.text || ''}
                                onChange={(e) => editAt('options', oIdx, { text: e.target.value })}
                            />
                            <Btn small variant="ghost" onClick={() => removeAt('options', oIdx)}>حذف</Btn>
                        </div>
                    ))}
                </div>
                <div className="st-row-btns" style={{ marginTop: 4 }}>
                    <Btn small variant="secondary" onClick={() => addTo('options', { id: `opt-${options.length + 1}`, text: '', isCorrect: false })}>+ خيار</Btn>
                </div>
                <span className="st-field-label">تعليل الجواب الصحيح</span>
                <input type="text" className="st-select" value={spec.correctExplanation || ''} onChange={(e) => set('correctExplanation', e.target.value)} />
                <span className="st-field-label">تعليل الخطأ</span>
                <input type="text" className="st-select" value={spec.incorrectExplanation || ''} onChange={(e) => set('incorrectExplanation', e.target.value)} />
                <span className="st-field-label">الخطأ الشائع</span>
                <input type="text" className="st-select" value={spec.commonMistake || ''} onChange={(e) => set('commonMistake', e.target.value)} />
            </div>
        );
    }

    if (type === 'true_false') {
        return (
            <div className="st-field" style={{ flex: 2 }}>
                <span className="st-field-label">العبارة</span>
                <input type="text" className="st-select" value={spec.statement || ''} onChange={(e) => set('statement', e.target.value)} />
                <span className="st-field-label">الجواب الصحيح</span>
                <select className="st-select" value={spec.correctAnswer ? 'true' : 'false'} onChange={(e) => set('correctAnswer', e.target.value === 'true')}>
                    <option value="true">صحيح</option>
                    <option value="false">خطأ</option>
                </select>
                <span className="st-field-label">تعليل الصحة</span>
                <input type="text" className="st-select" value={spec.whenTrueExplanation || ''} onChange={(e) => set('whenTrueExplanation', e.target.value)} />
                <span className="st-field-label">تعليل الخطأ</span>
                <input type="text" className="st-select" value={spec.whenFalseExplanation || ''} onChange={(e) => set('whenFalseExplanation', e.target.value)} />
                <span className="st-field-label">العبارة المصححة (إذا كانت خاطئة)</span>
                <input type="text" className="st-select" value={spec.correctedStatement || ''} onChange={(e) => set('correctedStatement', e.target.value)} />
                <span className="st-field-label">الخطأ الشائع</span>
                <input type="text" className="st-select" value={spec.commonMistake || ''} onChange={(e) => set('commonMistake', e.target.value)} />
            </div>
        );
    }

    if (type === 'ordering') {
        const items = asList(spec.items);
        return (
            <div className="st-field" style={{ flex: 2 }}>
                <span className="st-field-label">التعليمة</span>
                <input type="text" className="st-select" value={spec.instruction || ''} onChange={(e) => set('instruction', e.target.value)} />
                <span className="st-field-label">العناصر بالترتيب الصحيح</span>
                {items.map((item, iIdx) => (
                    <div key={iIdx} className="st-row-btns" style={{ alignItems: 'center', marginBottom: 4 }}>
                        <span className="st-builder-qnum">م{iIdx + 1}</span>
                        <input type="text" className="st-select" style={{ flex: 1 }} value={item.text || ''} onChange={(e) => editAt('items', iIdx, { text: e.target.value })} />
                        <input type="text" className="st-select" style={{ width: 150 }} placeholder="ملاحظة" value={item.note || ''} onChange={(e) => editAt('items', iIdx, { note: e.target.value })} />
                        <Btn small variant="ghost" onClick={() => removeAt('items', iIdx)}>حذف</Btn>
                    </div>
                ))}
                <div className="st-row-btns" style={{ marginTop: 4 }}>
                    <Btn small variant="secondary" onClick={() => addTo('items', { id: `step-${items.length + 1}`, text: '', note: '' })}>+ عنصر</Btn>
                </div>
                <span className="st-field-label">التعليل العام</span>
                <input type="text" className="st-select" value={spec.generalExplanation || ''} onChange={(e) => set('generalExplanation', e.target.value)} />
                <span className="st-field-label">الخطأ الشائع</span>
                <input type="text" className="st-select" value={spec.commonMistake || ''} onChange={(e) => set('commonMistake', e.target.value)} />
            </div>
        );
    }

    if (type === 'matching') {
        const pairs = asList(spec.pairs);
        return (
            <div className="st-field" style={{ flex: 2 }}>
                <span className="st-field-label">التعليمة</span>
                <input type="text" className="st-select" value={spec.instruction || ''} onChange={(e) => set('instruction', e.target.value)} />
                <span className="st-field-label">أزواج الربط (المصطلح ← تعريفه)</span>
                {pairs.map((pair, pIdx) => (
                    <div key={pIdx} className="st-row-btns" style={{ alignItems: 'center', marginBottom: 4 }}>
                        <input
                            type="text"
                            className="st-select"
                            style={{ flex: 1 }}
                            placeholder="المصطلح"
                            value={pair.term || ''}
                            onChange={(e) => editAt('pairs', pIdx, { term: e.target.value })}
                        />
                        <input
                            type="text"
                            className="st-select"
                            style={{ flex: 1.4 }}
                            placeholder="التعريف"
                            value={pair.definition || ''}
                            onChange={(e) => editAt('pairs', pIdx, { definition: e.target.value })}
                        />
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
                            <input type="checkbox" checked={Boolean(pair.isDistractor)} onChange={(e) => editAt('pairs', pIdx, { isDistractor: e.target.checked })} />
                            <span>تعريف مضلل</span>
                        </label>
                        <Btn small variant="ghost" onClick={() => removeAt('pairs', pIdx)}>حذف</Btn>
                    </div>
                ))}
                <div className="st-row-btns" style={{ marginTop: 4 }}>
                    <Btn small variant="secondary" onClick={() => addTo('pairs', { term: '', definition: '', isDistractor: false })}>+ زوج</Btn>
                </div>
                <span className="st-field-label">التعليل</span>
                <input type="text" className="st-select" value={spec.explanation || ''} onChange={(e) => set('explanation', e.target.value)} />
                <span className="st-field-label">الخطأ الشائع</span>
                <input type="text" className="st-select" value={spec.commonMistake || ''} onChange={(e) => set('commonMistake', e.target.value)} />
            </div>
        );
    }

    if (type === 'fill_in_the_blanks') {
        const fullText = String(spec.fullText || '');
        const blanks = asList(spec.blanks);
        const bank = asList(spec.wordBank);
        const placeholders = [...fullText.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1].trim());
        const wordFor = (blankId) => {
            const blank = blanks.find((b) => b.id === blankId);
            const wordId = blank && asList(blank.acceptedWordIds)[0];
            return bank.find((w) => w.id === wordId) || null;
        };
        const setBlankWord = (blankId, text) => onPatch((sp) => {
            const nextBank = asList(sp.wordBank).map((w) => {
                const blank = asList(sp.blanks).find((b) => b.id === blankId);
                const wordId = blank && asList(blank.acceptedWordIds)[0];
                return w.id === wordId ? { ...w, text } : w;
            });
            const nextBlanks = asList(sp.blanks).map((b) => (b.id === blankId ? { ...b, acceptedWordIds: asList(b.acceptedWordIds).length ? b.acceptedWordIds : [`w-${blankId}`] } : b));
            return { ...sp, wordBank: nextBank, blanks: nextBlanks };
        });
        return (
            <div className="st-field" style={{ flex: 2 }}>
                <span className="st-field-label">التعليمة</span>
                <input type="text" className="st-select" value={spec.instruction || ''} onChange={(e) => set('instruction', e.target.value)} />
                <span className="st-field-label">النص مع الفراغات بصيغة {'{{b1}}'}</span>
                <textarea className="st-select" rows={2} value={fullText} onChange={(e) => set('fullText', e.target.value)} />
                <span className="st-field-label">الكلمة المقبولة في كل فراغ</span>
                {placeholders.map((blankId) => {
                    const word = wordFor(blankId);
                    return (
                        <div key={blankId} className="st-row-btns" style={{ alignItems: 'center', marginBottom: 4 }}>
                            <span className="st-builder-qnum">{blankId}</span>
                            <input
                                type="text"
                                className="st-select"
                                style={{ flex: 1 }}
                                placeholder={`كلمة الفراغ ${blankId}`}
                                value={word ? word.text || '' : ''}
                                onChange={(e) => setBlankWord(blankId, e.target.value)}
                            />
                        </div>
                    );
                })}
                <span className="st-field-label">الكلمات المضللة</span>
                {bank.filter((w) => w.isDistractor).map((word) => {
                    const idx = bank.indexOf(word);
                    return (
                        <div key={word.id} className="st-row-btns" style={{ alignItems: 'center', marginBottom: 4 }}>
                            <input type="text" className="st-select" style={{ flex: 1 }} value={word.text || ''} onChange={(e) => editAt('wordBank', idx, { text: e.target.value })} />
                            <Btn small variant="ghost" onClick={() => removeAt('wordBank', idx)}>حذف</Btn>
                        </div>
                    );
                })}
                <div className="st-row-btns" style={{ marginTop: 4 }}>
                    <Btn small variant="secondary" onClick={() => addTo('wordBank', { id: `w-d${bank.length + 1}`, text: '', isDistractor: true })}>+ كلمة مضللة</Btn>
                </div>
                <span className="st-field-label">التعليل</span>
                <input type="text" className="st-select" value={spec.explanation || ''} onChange={(e) => set('explanation', e.target.value)} />
                <span className="st-field-label">الخطأ الشائع</span>
                <input type="text" className="st-select" value={spec.commonMistake || ''} onChange={(e) => set('commonMistake', e.target.value)} />
            </div>
        );
    }

    const subs = asList(spec.subQuestions);
    const sub = subs[0] || { options: [], correctOptionIds: [] };
    const subOptions = asList(sub.options);
    const patchSub = (fn) => onPatch((sp) => {
        const list = asList(sp.subQuestions).length ? asList(sp.subQuestions).slice() : [{ id: 'sub-1', prompt: '', options: [], correctOptionIds: [], legalReasoning: '' }];
        list[0] = fn(list[0]);
        return { ...sp, subQuestions: list };
    });
    return (
        <div className="st-field" style={{ flex: 2 }}>
            <span className="st-field-label">الوقائع</span>
            <textarea className="st-select" rows={2} value={spec.facts || ''} onChange={(e) => set('facts', e.target.value)} />
            <span className="st-field-label">التعليمة</span>
            <input type="text" className="st-select" value={spec.instruction || ''} onChange={(e) => set('instruction', e.target.value)} />
            <span className="st-field-label">نص السؤال الفرعي</span>
            <input type="text" className="st-select" value={sub.prompt || ''} onChange={(e) => patchSub((row) => ({ ...row, prompt: e.target.value }))} />
            <span className="st-field-label">خيارات السؤال الفرعي (علّم الصحيح)</span>
            {subOptions.map((opt, oIdx) => (
                <div key={opt.id || oIdx} className="st-row-btns" style={{ alignItems: 'center', marginBottom: 4 }}>
                    <input
                        type="radio"
                        name={`sub-${spec.conceptId || 'x'}-${oIdx}`}
                        checked={asList(sub.correctOptionIds)[0] === opt.id}
                        onChange={() => patchSub((row) => ({ ...row, correctOptionIds: [opt.id] }))}
                    />
                    <input
                        type="text"
                        className="st-select"
                        style={{ flex: 1 }}
                        value={opt.text || ''}
                        onChange={(e) => patchSub((row) => {
                            const list = asList(row.options).slice();
                            list[oIdx] = { ...list[oIdx], text: e.target.value };
                            return { ...row, options: list };
                        })}
                    />
                    <Btn small variant="ghost" onClick={() => patchSub((row) => {
                        const list = asList(row.options).slice();
                        list.splice(oIdx, 1);
                        return { ...row, options: list };
                    })}>حذف</Btn>
                </div>
            ))}
            <div className="st-row-btns" style={{ marginTop: 4 }}>
                <Btn small variant="secondary" onClick={() => patchSub((row) => {
                    const list = asList(row.options).slice();
                    list.push({ id: `c${list.length + 1}`, text: '' });
                    return { ...row, options: list, correctOptionIds: asList(row.correctOptionIds).length ? row.correctOptionIds : [`c${list.length}`] };
                })}>+ خيار</Btn>
            </div>
            <span className="st-field-label">التعليل القانوني</span>
            <input type="text" className="st-select" value={sub.legalReasoning || ''} onChange={(e) => patchSub((row) => ({ ...row, legalReasoning: e.target.value }))} />
            <span className="st-field-label">التعليل العام</span>
            <input type="text" className="st-select" value={spec.explanation || ''} onChange={(e) => set('explanation', e.target.value)} />
            <span className="st-field-label">الخطأ الشائع</span>
            <input type="text" className="st-select" value={spec.commonMistake || ''} onChange={(e) => set('commonMistake', e.target.value)} />
        </div>
    );
}

/* --------------------------------------------------------- subject manager --- */

function SubjectManager({ study }) {
    const subjects = study.allSubjects || [];
    const hidden = study.hiddenSubjects || [];
    const [editing, setEditing] = useState(null);
    const [note, setNote] = useState('');

    const startEdit = (subject) => {
        const axisTitles = {};
        (subject.axes || []).forEach((axis) => { axisTitles[axis.id] = axis.title || ''; });
        setEditing({
            id: subject.id,
            title: subject.title || subject.name || '',
            code: subject.code || '',
            description: subject.description || '',
            axisTitles,
            fromFile: Boolean(subject.fromFile),
            fileName: subject.fileName || '',
        });
        setNote('');
    };

    const saveEdit = () => {
        if (!editing) return;
        study.editSubject(editing.id, {
            title: editing.title.trim(),
            code: editing.code.trim(),
            description: editing.description.trim(),
            axisTitles: editing.axisTitles,
        });
        setNote(editing.fromFile
            ? 'تعديلاتك مطبقة فهاد المتصفح فقط. باش تبقى دائمة، بدّل نفس القيم فملف المادة وأعد النشر.'
            : 'تعديلاتك مطبقة فهاد الجلسة. صدّر المادة باش تحفظها فملف.');
        setEditing(null);
    };

    const remove = (subject) => {
        if (subject.fromFile) {
            study.removeSubject(subject.id);
            setNote(`«${subject.title}» تخبّى من هاد المتصفح. الملف ${subject.fileName || ''} باقي ف src/content/data؛ حيدو من تم باش يختفي نهائياً.`);
        } else {
            study.removeSubject(subject.id);
            setNote(`«${subject.title}» تحيد من هاد الجلسة.`);
        }
    };

    return (
        <section className="st-card st-subject-manager" style={{ marginBottom: 16 }}>
            <div className="st-card-head">
                <span className="st-card-title">إدارة المواد ({subjects.length})</span>
                <span className="st-field-hint">المواد من ملف كتبان بشارة «من ملف»، والمواد اللي زدتي من هنا كتبان «في هذه الجلسة».</span>
            </div>
            <div className="st-builder-qlist">
                {subjects.map((subject) => (
                    <div key={subject.id} className="st-row-btns" style={{ alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                        <Chip tone={subject.fromFile ? 'brand' : 'plain'}>{subject.fromFile ? 'من ملف' : 'في هذه الجلسة'}</Chip>
                        <span style={{ flex: 1, fontWeight: 600 }}>{subject.title}</span>
                        <span className="st-field-hint">{subject.code || '—'}</span>
                        <span className="st-field-hint">{(subject.questions || []).length} سؤالاً</span>
                        <Btn small variant="secondary" onClick={() => startEdit(subject)}>تعديل البيانات</Btn>
                        <Btn small variant="ghost" onClick={() => remove(subject)}>{subject.fromFile ? 'إخفاء' : 'حذف'}</Btn>
                    </div>
                ))}
                {!subjects.length ? <p className="st-field-hint">ما كاين حتى مادة بعد.</p> : null}
            </div>

            {editing ? (
                <div style={{ marginTop: 10, padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                    <p className="st-field-label">
                        تعديل «{editing.title}» {editing.fromFile ? `— من الملف ${editing.fileName}` : '— مادة الجلسة'}
                    </p>
                    <div className="st-formgrid">
                        <label className="st-field">
                            <span className="st-field-label">اسم المادة</span>
                            <input className="st-select" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                        </label>
                        <label className="st-field">
                            <span className="st-field-label">رمز المادة</span>
                            <input className="st-select" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value })} />
                        </label>
                    </div>
                    <label className="st-field">
                        <span className="st-field-label">الوصف</span>
                        <input className="st-select" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                    </label>
                    {Object.keys(editing.axisTitles).length ? (
                        <>
                            <span className="st-field-label">عناوين المحاور</span>
                            {Object.keys(editing.axisTitles).map((axisId) => (
                                <input
                                    key={axisId}
                                    className="st-select"
                                    style={{ marginBottom: 4 }}
                                    value={editing.axisTitles[axisId]}
                                    onChange={(e) => setEditing({ ...editing, axisTitles: { ...editing.axisTitles, [axisId]: e.target.value } })}
                                />
                            ))}
                        </>
                    ) : null}
                    <div className="st-row-btns" style={{ marginTop: 8 }}>
                        <Btn small onClick={saveEdit}>حفظ التعديل</Btn>
                        <Btn small variant="ghost" onClick={() => setEditing(null)}>إلغاء</Btn>
                    </div>
                    {editing.fromFile ? (
                        <p className="st-field-hint" style={{ marginTop: 6 }}>
                            الملف على القرص ما كيتبدلش من المتصفح. التعديل كيبان هنا، وإلا بغيتيه دائم بدّل نفس الحقول فـ{editing.fileName} وأعد النشر.
                        </p>
                    ) : null}
                </div>
            ) : null}

            {hidden.length ? (
                <div style={{ marginTop: 10 }}>
                    <p className="st-field-label">مواد مخفية فهاد المتصفح ({hidden.length})</p>
                    {hidden.map((subject) => (
                        <div key={subject.id} className="st-row-btns" style={{ alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{ flex: 1 }}>{subject.title}</span>
                            <span className="st-field-hint">{subject.fileName}</span>
                            <Btn small variant="secondary" onClick={() => study.showSubject(subject.id)}>إظهار</Btn>
                        </div>
                    ))}
                </div>
            ) : null}

            {note ? <p className="st-notice" style={{ marginTop: 8 }}>{note}</p> : null}
        </section>
    );
}

export function EditorScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const allSubjects = study.allSubjects || [];
    const customSubjects = allSubjects.filter((s) => s.custom);

    const [form, setForm] = useState(() => ({
        subjectId: 'maddah-1',
        title: 'مادة جديدة',
        description: '',
        axes: [makeAxisBlock(0)],
    }));
    const [statusMsg, setStatusMsg] = useState('');
    const [statusTone, setStatusTone] = useState('plain');
    const [showJson, setShowJson] = useState(false);

    useEffect(() => {
        if (!form.title && study.subject) {
            setForm((prev) => ({
                ...prev,
                subjectId: slugifyId(study.subject.id, 'maddah-1'),
                title: study.subject.title || 'مادة جديدة',
            }));
        }
    }, [study.subject, form.title]);

    const generatedFile = useMemo(() => buildSubjectFileFromState(form), [form]);
    const validation = useMemo(
        () => validateSubjectFile(generatedFile, { takenIds: allSubjects.map((s) => s.id) }),
        [generatedFile, allSubjects]
    );

    const totalConcepts = useMemo(() => {
        const set = new Set();
        (generatedFile.modules || []).forEach((m) => {
            (m.quizzes || []).forEach((q) => {
                (q.questions || []).forEach((item) => {
                    if (item.conceptId) set.add(item.conceptId);
                });
            });
        });
        return set.size;
    }, [generatedFile]);

    const setAxesCount = (countRaw) => {
        const count = Math.max(1, Math.min(20, Number(countRaw) || 1));
        setForm((prev) => {
            const cur = prev.axes || [];
            if (count === cur.length) return prev;
            if (count < cur.length) return { ...prev, axes: cur.slice(0, count) };
            const extra = [];
            for (let i = cur.length; i < count; i += 1) extra.push(makeAxisBlock(i));
            return { ...prev, axes: [...cur, ...extra] };
        });
    };

    const updateAxis = (aIdx, updater) => {
        setForm((prev) => ({
            ...prev,
            axes: prev.axes.map((ax, idx) => (idx === aIdx ? updater(ax) : ax)),
        }));
    };

    const patchQuestion = (aIdx, eIdx, qIdx, fn) => {
        updateAxis(aIdx, (cur) => ({
            ...cur,
            exams: syncExamsForRender(cur).map((item, idx) => {
                if (idx !== eIdx) return item;
                const specs = syncQuestionsForExam(
                    item.questions,
                    item.questionCount,
                    item.type,
                    cur.title,
                    item.title,
                    eIdx
                ).map((sp, sIdx) => (sIdx === qIdx ? fn(sp) : sp));
                return { ...item, questions: specs };
            }),
        }));
    };

    const handleExportJson = () => {
        const json = JSON.stringify(generatedFile, null, 2);
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${generatedFile.subject.id}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatusTone('green');
        setStatusMsg(`تم تصدير الملف ${generatedFile.subject.id}.json بنجاح.`);
    };

    const handleAddToSession = () => {
        if (!validation.ok || !validation.subject) {
            setStatusTone('red');
            setStatusMsg(validation.errors[0]?.message || 'توجد ملاحظات على البنية قبل الإضافة.');
            return;
        }
        const added = study.addSubject(generatedFile);
        if (added && added.ok) {
            setStatusTone('green');
            setStatusMsg(`تمت إضافة «${added.subject.title}» إلى الجلسة.`);
        } else {
            setStatusTone('red');
            setStatusMsg(added?.errors?.[0]?.message || 'تعذرت الإضافة.');
        }
    };

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
                <span className="st-crumb-sep">/</span>
                <span>محرر المواد والاختبارات والبطاقات</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/')}>العودة ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">✎</span>
                        <span className="st-hero-title">منشئ المواد والاختبارات المستقلة والبطاقات التعليمية</span>
                    </div>
                    <p className="st-hero-desc">
                        حدّد عدد الاختبارات داخل كل محور أولاً، ثم خصّص لكل اختبار نوعه المستقل وعدد أسئلته وخصائص أسئلته، وتحكّم في بطاقات كل محور في منطقة مخصصة مستقلة تماماً عن الاختبارات.
                    </p>
                    <div className="st-hero-actions">
                        <Btn onClick={handleExportJson}>تصدير ملف JSON</Btn>
                        <Btn variant="secondary" onClick={handleAddToSession}>إضافة للمنصة</Btn>
                        <Btn variant="ghost" onClick={() => setShowJson((s) => !s)}>
                            {showJson ? 'إخفاء JSON' : 'عرض JSON'}
                        </Btn>
                    </div>
                </div>
                <div className="st-hero-side">
                    <div className="st-hero-figs">
                        <span><strong>المحاور:</strong> {validation.stats?.modules || 0}</span>
                        <span><strong>الاختبارات:</strong> {validation.stats?.quizzes || 0}</span>
                        <span><strong>الأسئلة:</strong> {validation.stats?.questions || 0}</span>
                        <span><strong>البطاقات:</strong> {validation.stats?.flashcards || 0}</span>
                    </div>
                </div>
            </section>

            <SubjectManager study={study} />

            {statusMsg ? (
                <div className="st-card" style={{ padding: '10px 16px' }}>
                    <Chip tone={statusTone}>{statusMsg}</Chip>
                </div>
            ) : null}

            <div className="st-shell-grid">
                <div className="st-main-col">
                    <section className="st-card">
                        <div className="st-card-head">
                            <span className="st-card-title">بيانات المادة وعدد المحاور</span>
                        </div>
                        <div className="st-filter-row">
                            <label className="st-field" style={{ flex: 1.4 }}>
                                <span className="st-field-label">اسم المادة</span>
                                <input
                                    type="text"
                                    className="st-select"
                                    value={form.title}
                                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value, subjectId: slugifyId(e.target.value, 'maddah-1') }))}
                                />
                            </label>
                            <label className="st-field" style={{ width: 170 }}>
                                <span className="st-field-label">معرّف المادة (ID)</span>
                                <input
                                    type="text"
                                    className="st-select"
                                    dir="ltr"
                                    value={form.subjectId}
                                    onChange={(e) => setForm((p) => ({ ...p, subjectId: slugifyId(e.target.value, 'maddah-1') }))}
                                />
                            </label>
                            <label className="st-field" style={{ width: 150 }}>
                                <span className="st-field-label">عدد المحاور</span>
                                <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    className="st-select"
                                    value={(form.axes || []).length}
                                    onChange={(e) => setAxesCount(e.target.value)}
                                />
                            </label>
                        </div>
                    </section>

                    <div className="st-builder-axes">
                        {(form.axes || []).map((ax, aIdx) => {
                            const exams = syncExamsForRender(ax);
                            const cards = syncFlashcardsCount(ax.flashcards, ax.flashcardsCount, ax.title);
                            return (
                                <section className="st-builder-axis-card" key={ax.key || aIdx}>
                                    <div className="st-builder-axis-top">
                                        <Chip tone="brand">المحور {aIdx + 1}</Chip>
                                        <label className="st-field" style={{ flex: 1 }}>
                                            <span className="st-field-label">اسم المحور</span>
                                            <input
                                                type="text"
                                                className="st-select"
                                                value={ax.title}
                                                onChange={(e) => updateAxis(aIdx, (cur) => ({ ...cur, title: e.target.value }))}
                                            />
                                        </label>
                                        <label className="st-field" style={{ width: 190 }}>
                                            <span className="st-field-label">1) عدد الاختبارات في المحور</span>
                                            <input
                                                type="number"
                                                min={1}
                                                max={20}
                                                className="st-select"
                                                value={exams.length}
                                                onChange={(e) => {
                                                    const nextCnt = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                                                    updateAxis(aIdx, (cur) => ({
                                                        ...cur,
                                                        examsCount: nextCnt,
                                                        exams: syncExamsCount(cur.exams, nextCnt, cur.title),
                                                    }));
                                                }}
                                            />
                                        </label>
                                    </div>

                                    <div className="st-builder-quizzes">
                                        {exams.map((ex, eIdx) => {
                                            const qSpecs = syncQuestionsForExam(ex.questions, ex.questionCount, ex.type, ax.title, ex.title, eIdx);
                                            return (
                                                <div className="st-builder-quiz-block" key={ex.key || eIdx}>
                                                    <div className="st-builder-quiz-row">
                                                        <Chip tone="plain">اختبار {eIdx + 1}</Chip>
                                                        <label className="st-field" style={{ flex: 1 }}>
                                                            <span className="st-field-label">عنوان الاختبار</span>
                                                            <input
                                                                type="text"
                                                                className="st-select"
                                                                value={ex.title}
                                                                onChange={(e) => updateAxis(aIdx, (cur) => ({
                                                                    ...cur,
                                                                    exams: syncExamsForRender(cur).map((item, idx) =>
                                                                        idx === eIdx ? { ...item, title: e.target.value } : item
                                                                    ),
                                                                }))}
                                                            />
                                                        </label>
                                                        <label className="st-field" style={{ minWidth: 250 }}>
                                                            <span className="st-field-label">نوع الاختبار</span>
                                                            <select
                                                                className="st-select"
                                                                value={ex.type}
                                                                onChange={(e) => {
                                                                    const nextType = e.target.value;
                                                                    updateAxis(aIdx, (cur) => ({
                                                                        ...cur,
                                                                        exams: syncExamsForRender(cur).map((item, idx) => {
                                                                            if (idx !== eIdx) return item;
                                                                            return {
                                                                                ...item,
                                                                                type: nextType,
                                                                                questions: syncQuestionsForExam(
                                                                                    item.questions,
                                                                                    item.questionCount,
                                                                                    nextType,
                                                                                    cur.title,
                                                                                    item.title,
                                                                                    eIdx
                                                                                ),
                                                                            };
                                                                        }),
                                                                    }));
                                                                }}
                                                            >
                                                                {EXAM_TYPE_OPTIONS.map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                                ))}
                                                            </select>
                                                        </label>
                                                        <label className="st-field" style={{ width: 150 }}>
                                                            <span className="st-field-label">عدد أسئلة الاختبار</span>
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                max={100}
                                                                className="st-select"
                                                                value={ex.questionCount}
                                                                onChange={(e) => {
                                                                    const nextQCount = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                                                                    updateAxis(aIdx, (cur) => ({
                                                                        ...cur,
                                                                        exams: syncExamsForRender(cur).map((item, idx) => {
                                                                            if (idx !== eIdx) return item;
                                                                            return {
                                                                                ...item,
                                                                                questionCount: nextQCount,
                                                                                questions: syncQuestionsForExam(
                                                                                    item.questions,
                                                                                    nextQCount,
                                                                                    item.type,
                                                                                    cur.title,
                                                                                    item.title,
                                                                                    eIdx
                                                                                ),
                                                                            };
                                                                        }),
                                                                    }));
                                                                }}
                                                            />
                                                        </label>
                                                    </div>

                                                    <div className="st-builder-questions-box">
                                                        <span className="st-field-label">خصائص أسئلة «{ex.title}» ({qSpecs.length} سؤال):</span>
                                                        <div className="st-builder-qlist">
                                                            {qSpecs.map((q, qIdx) => (
                                                                <div className="st-builder-qrow" key={qIdx}>
                                                                    <span className="st-builder-qnum">س{qIdx + 1}</span>
                                                                    <label className="st-field" style={{ flex: 1.5 }}>
                                                                        <span className="st-field-label">نص السؤال / العبارة / الوقائع</span>
                                                                        <input
                                                                            type="text"
                                                                            className="st-select"
                                                                            value={q.prompt || q.statement || q.instruction || q.facts || ''}
                                                                            onChange={(e) => {
                                                                                const val = e.target.value;
                                                                                updateAxis(aIdx, (cur) => ({
                                                                                    ...cur,
                                                                                    exams: syncExamsForRender(cur).map((item, idx) => {
                                                                                        if (idx !== eIdx) return item;
                                                                                        const updatedSpecs = syncQuestionsForExam(
                                                                                            item.questions,
                                                                                            item.questionCount,
                                                                                            item.type,
                                                                                            cur.title,
                                                                                            item.title,
                                                                                            eIdx
                                                                                        ).map((sp, sIdx) => {
                                                                                            if (sIdx !== qIdx) return sp;
                                                                                            if (item.type === 'qcm') return { ...sp, prompt: val };
                                                                                            if (item.type === 'true_false') return { ...sp, statement: val };
                                                                                            if (item.type === 'cas_pratique') return { ...sp, facts: val };
                                                                                            return { ...sp, instruction: val };
                                                                                        });
                                                                                        return { ...item, questions: updatedSpecs };
                                                                                    }),
                                                                                }));
                                                                            }}
                                                                        />
                                                                    </label>
                                                                    <label className="st-field" style={{ width: 165 }}>
                                                                        <span className="st-field-label">مجموعة المفهوم (conceptId)</span>
                                                                        <input
                                                                            type="text"
                                                                            className="st-select"
                                                                            value={q.conceptId || ''}
                                                                            onChange={(e) => {
                                                                                const cVal = e.target.value;
                                                                                updateAxis(aIdx, (cur) => ({
                                                                                    ...cur,
                                                                                    exams: syncExamsForRender(cur).map((item, idx) => {
                                                                                        if (idx !== eIdx) return item;
                                                                                        const updatedSpecs = syncQuestionsForExam(
                                                                                            item.questions,
                                                                                            item.questionCount,
                                                                                            item.type,
                                                                                            cur.title,
                                                                                            item.title,
                                                                                            eIdx
                                                                                        ).map((sp, sIdx) => (sIdx === qIdx ? { ...sp, conceptId: cVal } : sp));
                                                                                        return { ...item, questions: updatedSpecs };
                                                                                    }),
                                                                                }));
                                                                            }}
                                                                        />
                                                                    </label>
                                                                    <label className="st-field" style={{ width: 120 }}>
                                                                        <span className="st-field-label">الصعوبة</span>
                                                                        <select
                                                                            className="st-select"
                                                                            value={q.difficulty || 'medium'}
                                                                            onChange={(e) => {
                                                                                const dVal = e.target.value;
                                                                                updateAxis(aIdx, (cur) => ({
                                                                                    ...cur,
                                                                                    exams: syncExamsForRender(cur).map((item, idx) => {
                                                                                        if (idx !== eIdx) return item;
                                                                                        const updatedSpecs = syncQuestionsForExam(
                                                                                            item.questions,
                                                                                            item.questionCount,
                                                                                            item.type,
                                                                                            cur.title,
                                                                                            item.title,
                                                                                            eIdx
                                                                                        ).map((sp, sIdx) => (sIdx === qIdx ? { ...sp, difficulty: dVal } : sp));
                                                                                        return { ...item, questions: updatedSpecs };
                                                                                    }),
                                                                                }));
                                                                            }}
                                                                        >
                                                                            {DIFFICULTY_OPTIONS.map((d) => (
                                                                                <option key={d.value} value={d.value}>{d.label}</option>
                                                                            ))}
                                                                        </select>
                                                                    </label>
                                                                    <QuestionFields
                                                                        spec={q}
                                                                        type={ex.type}
                                                                        onPatch={(fn) => patchQuestion(aIdx, eIdx, qIdx, fn)}
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="st-builder-cards-box">
                                        <div className="st-builder-subhead">
                                            <span className="st-field-label"><strong>المنطقة المخصصة للبطاقات التعليمية في «{ax.title}»</strong></span>
                                            <label className="st-field" style={{ width: 160 }}>
                                                <span className="st-field-label">عدد البطاقات</span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    className="st-select"
                                                    value={cards.length}
                                                    onChange={(e) => {
                                                        const nextFcCount = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                                        updateAxis(aIdx, (cur) => ({
                                                            ...cur,
                                                            flashcardsCount: nextFcCount,
                                                            flashcards: syncFlashcardsCount(cur.flashcards, nextFcCount, cur.title),
                                                        }));
                                                    }}
                                                />
                                            </label>
                                        </div>
                                        <div className="st-builder-qlist">
                                            {cards.map((fc, fcIdx) => (
                                                <div className="st-builder-qrow" key={fc.key || fcIdx}>
                                                    <span className="st-builder-qnum">ب{fcIdx + 1}</span>
                                                    <label className="st-field" style={{ flex: 1 }}>
                                                        <span className="st-field-label">وجه البطاقة (Front)</span>
                                                        <input
                                                            type="text"
                                                            className="st-select"
                                                            value={fc.front}
                                                            onChange={(e) => updateAxis(aIdx, (cur) => ({
                                                                ...cur,
                                                                flashcards: syncFlashcardsCount(cur.flashcards, cur.flashcardsCount, cur.title).map(
                                                                    (item, idx) => (idx === fcIdx ? { ...item, front: e.target.value } : item)
                                                                ),
                                                            }))}
                                                        />
                                                    </label>
                                                    <label className="st-field" style={{ flex: 1.4 }}>
                                                        <span className="st-field-label">ظهر البطاقة (Back)</span>
                                                        <input
                                                            type="text"
                                                            className="st-select"
                                                            value={fc.back}
                                                            onChange={(e) => updateAxis(aIdx, (cur) => ({
                                                                ...cur,
                                                                flashcards: syncFlashcardsCount(cur.flashcards, cur.flashcardsCount, cur.title).map(
                                                                    (item, idx) => (idx === fcIdx ? { ...item, back: e.target.value } : item)
                                                                ),
                                                            }))}
                                                        />
                                                    </label>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </section>
                            );
                        })}
                    </div>

                    {showJson ? (
                        <section className="st-card">
                            <textarea
                                className="st-editor-area"
                                dir="ltr"
                                readOnly
                                rows={16}
                                value={JSON.stringify(generatedFile, null, 2)}
                            />
                        </section>
                    ) : null}

                    {!validation.ok && validation.errors.length ? (
                        <section className="st-card">
                            <Empty title="تنبيهات البنية">
                                {validation.errors.map((err, i) => (
                                    <div key={i}>{err.path}: {err.message}</div>
                                ))}
                            </Empty>
                        </section>
                    ) : null}
                </div>

                <aside className="st-side-col">
                    <section className="st-sidecard">
                        <p className="st-sidecard-title">ملخص البنية الحالية</p>
                        <div className="st-sidefig">
                            <span>مجموع المحاور</span>
                            <span className="st-sidefig-value">{validation.stats?.modules || 0}</span>
                        </div>
                        <div className="st-sidefig">
                            <span>مجموع الاختبارات</span>
                            <span className="st-sidefig-value">{validation.stats?.quizzes || 0}</span>
                        </div>
                        <div className="st-sidefig">
                            <span>مجموع الأسئلة</span>
                            <span className="st-sidefig-value">{validation.stats?.questions || 0}</span>
                        </div>
                        <div className="st-sidefig">
                            <span>مجموعات المفاهيم</span>
                            <span className="st-sidefig-value">{totalConcepts}</span>
                        </div>
                        <div className="st-sidefig">
                            <span>البطاقات التعليمية</span>
                            <span className="st-sidefig-value">{validation.stats?.flashcards || 0}</span>
                        </div>
                        <div className="st-sidefig">
                            <span>حالة التحقق</span>
                            <Chip tone={validation.ok ? 'green' : 'amber'}>{validation.ok ? 'صالح للتصدير' : 'راجع التنبيهات'}</Chip>
                        </div>
                    </section>

                    <section className="st-sidecard">
                        <p className="st-sidecard-title">المواد المضافة في الجلسة ({customSubjects.length})</p>
                        {customSubjects.length ? (
                            <div className="st-custom-list">
                                {customSubjects.map((sub) => (
                                    <div className="st-custom-row" key={sub.id}>
                                        <div>
                                            <div className="st-axrow-title">{sub.title}</div>
                                            <div className="st-axrow-count">{(sub.questions || []).length} سؤالاً</div>
                                        </div>
                                        <div className="st-row-btns">
                                            <Btn small variant="secondary" onClick={() => { study.openSubject(sub.id); navigate('/subject'); }}>فتح</Btn>
                                            <Btn small variant="ghost" onClick={() => study.removeSubject(sub.id)}>حذف</Btn>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <Empty title="لا توجد مواد مضافة بعد">صدّر ملف JSON لإضافته يدوياً أو أضفه للجلسة مباشرة.</Empty>
                        )}
                    </section>
                </aside>
            </div>
        </>
    );
}
