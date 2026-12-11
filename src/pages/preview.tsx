import React, { useMemo, useState } from 'react';
import { useStudy } from '../core/sessionEngine';
import { CorrectionPanel, QuestionBody } from '../components/questions/questions';
import { feedback as feedbackOf, grade as gradeOf, typeLabel } from '../core/index.js';

/** A deliberately wrong answer, so the correction panel has something to show. */
function wrongAnswer(question) {
    switch (question.type) {
        case 'qcm': {
            const wrong = (question.options || []).find((option) => (question.answer || []).indexOf(option.id) === -1);
            return { selected: wrong ? [wrong.id] : [] };
        }
        case 'truefalse':
            return { value: !question.answer };
        case 'ordering':
            return { order: (question.correctOrder || []).slice().reverse() };
        case 'matching': {
            const links = {};
            const pairs = question.pairs || [];
            pairs.forEach((pair, index) => {
                const next = pairs[(index + 1) % pairs.length];
                links[pair.term] = next.definition;
            });
            return { links };
        }
        case 'fill': {
            const blanks = {};
            for (const blank of question.blanks || []) blanks[blank.id] = 'جواب خاطئ';
            return { blanks };
        }
        case 'case': {
            const parts = {};
            for (const part of question.questions || []) {
                const wrong = (part.options || []).find((option) => (part.answer || []).indexOf(option.id) === -1);
                parts[part.id] = wrong ? [wrong.id] : [];
            }
            return { parts };
        }
        case 'flashcard':
            return { known: false };
        default:
            return null;
    }
}

/**
 * One question of a chosen type, answered wrong on purpose, so the type can be
 * checked on its own at any width. Not linked from the site.
 */
export function PreviewScreen({ type }) {
    const study = useStudy();
    const subject = useMemo(() => {
        const list = study.allSubjects || [];
        return list.find((row) => (row.questions || []).some((question) => question.type === type)) || null;
    }, [study.allSubjects, type]);
    const question = subject ? (subject.questions || []).find((row) => row.type === type) : null;
    const [given, setGiven] = useState(() => (question ? wrongAnswer(question) : null));

    if (!question) return <p className="st-loading">لا يوجد سؤال من نوع {type} في المواد المحمّلة.</p>;
    const result = gradeOf(question, given);
    const note = feedbackOf(question, given, result);

    return (
        <div className="st-run">
            <div className="st-crumbs"><span>{subject.title}</span><span className="st-crumb-sep">/</span><span>معاينة النوع</span></div>
            <div className="st-qcard">
                <div className="st-qmeta">
                    <span className="st-qtype">{typeLabel(question)}</span>
                </div>
                <h2 className="st-qprompt">{question.prompt || question.statement || question.front}</h2>
                <QuestionBody
                    question={question}
                    given={given}
                    onAnswer={(value) => setGiven(value)}
                    showFeedback
                    editable={false}
                />
            </div>
            <CorrectionPanel question={question} result={result} feedback={note} inBank={false} />
        </div>
    );
}
