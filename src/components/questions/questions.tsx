import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Btn } from '../layout/atoms';
import { answerMatches } from '../../core/questionTypes/shared.js';
import { scramble } from '../../core/questionTypes/index.js';

/* ------------------------------------------------------------- helpers --- */

function useShuffled(question) {
    return useMemo(() => {
        const seed = (question.id || '').split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
        let state = seed || 1;
        const rand = () => {
            state ^= state << 13;
            state >>>= 0;
            state ^= state >> 17;
            state ^= state << 5;
            state >>>= 0;
            return state / 4294967296;
        };
        return scramble(question, rand);
    }, [question.id]);
}

function textOf(list, id) {
    const hit = (list || []).find((row) => row.id === id);
    return hit ? hit.text : '';
}

/* ----------------------------------------------------------- qcm / case --- */

function Options({ question, part, selected, onPick, state, disabled }) {
    const options = part ? part.options : question.options;
    return (
        <div className="st-opts">
            {options.map((option, index) => {
                const picked = selected.indexOf(option.id) !== -1;
                const right = (part ? part.answer : question.answer) || [];
                const isRight = right.indexOf(option.id) !== -1;
                let mark = 'idle';
                if (state) mark = isRight ? 'ok' : picked ? 'bad' : 'idle';
                else if (picked) mark = 'picked';
                return (
                    <button
                        key={option.id}
                        type="button"
                        className="st-opt"
                        data-state={mark}
                        disabled={disabled}
                        onClick={() => onPick(option.id)}
                    >
                        <span className="st-opt-mark">{String.fromCharCode(1571 + index)}</span>
                        <span className="st-opt-text">{option.text}</span>
                    </button>
                );
            })}
        </div>
    );
}

function Choices({ question, given, onAnswer, showFeedback, editable }) {
    const multiple = Boolean(question.multiple);
    const picked = (given && given.selected) || [];
    const [draft, setDraft] = useState(picked);
    useEffect(() => setDraft(picked), [question.id, given]);

    const pick = (id) => {
        if (!editable) return;
        if (multiple) {
            const next = draft.indexOf(id) !== -1 ? draft.filter((value) => value !== id) : [...draft, id];
            setDraft(next);
            return;
        }
        setDraft([id]);
        onAnswer({ selected: [id] });
    };

    return (
        <>
            <Options question={question} selected={showFeedback || !editable ? picked : draft} onPick={pick} state={showFeedback} disabled={!editable} />
            {multiple && editable ? (
                <div className="st-inline-actions">
                    <Btn disabled={!draft.length} onClick={() => onAnswer({ selected: draft })}>تأكيد الإجابة</Btn>
                    <span className="st-hint">يمكن اختيار أكثر من جواب</span>
                </div>
            ) : null}
        </>
    );
}

function CaseBody({ question, given, onAnswer, showFeedback, editable }) {
    const givenParts = (given && given.parts) || {};
    const [draft, setDraft] = useState(givenParts);
    useEffect(() => setDraft(givenParts), [question.id, given]);
    const parts = showFeedback || !editable ? givenParts : draft;
    const answeredAll = (question.questions || []).every((part) => Array.isArray(parts[part.id]) && parts[part.id].length);
    const setPart = (partId, value) => {
        if (!editable) return;
        setDraft((prev) => ({ ...prev, [partId]: value }));
    };
    return (
        <div className="st-case">
            <div className="st-case-facts">
                <p className="st-case-label">الوقائع</p>
                <p className="st-case-text">{question.facts}</p>
            </div>
            <div className="st-case-parts">
                {(question.questions || []).map((part, index) => {
                    const picked = parts[part.id] || [];
                    const done = picked.length > 0;
                    return (
                        <div className="st-case-part" key={part.id}>
                            <p className="st-case-q">
                                <span className="st-case-n">{index + 1}</span>
                                {part.prompt}
                            </p>
                            <Options
                                question={question}
                                part={part}
                                selected={picked}
                                state={showFeedback && done}
                                disabled={!editable}
                                onPick={(id) => setPart(part.id, [id])}
                            />
                            {showFeedback && done ? (
                                <p className="st-case-reason" data-tone={(part.answer || []).indexOf(picked[0]) !== -1 ? 'ok' : 'bad'}>
                                    {part.reasoning}
                                </p>
                            ) : null}
                        </div>
                    );
                })}
                {editable ? (
                    <div className="st-inline-actions">
                        <Btn disabled={!answeredAll} onClick={() => onAnswer({ parts: draft })}>تأكيد الإجابة</Btn>
                        <span className="st-hint">
                            {answeredAll
                                ? 'كل الأسئلة الفرعية مجابة، أكّد ليظهر التصحيح.'
                                : 'أجب عن كل الأسئلة الفرعية، والتصحيح يظهر بعد التأكيد.'}
                        </span>
                    </div>
                ) : null}
            </div>
        </div>
    );
}

/* -------------------------------------------------------------- truefalse --- */

function TrueFalse({ question, given, onAnswer, showFeedback, editable }) {
    const value = given && typeof given.value === 'boolean' ? given.value : null;
    const stateOf = (candidate) => {
        if (!showFeedback) return value === candidate ? 'picked' : 'idle';
        if (candidate === question.answer) return 'ok';
        return value === candidate ? 'bad' : 'idle';
    };
    return (
        <div className="st-tf">
            {[true, false].map((candidate) => (
                <button
                    key={String(candidate)}
                    type="button"
                    className="st-tf-btn"
                    data-state={stateOf(candidate)}
                    disabled={!editable}
                    onClick={() => onAnswer({ value: candidate })}
                >
                    <span className="st-tf-icon">{candidate ? '✓' : '✕'}</span>
                    {candidate ? 'صحيح' : 'خطأ'}
                </button>
            ))}
        </div>
    );
}

/* --------------------------------------------------------------- ordering --- */

function Ordering({ question, given, onAnswer, showFeedback, editable }) {
    const shuffled = useShuffled(question);
    const initial = given && given.order ? given.order : shuffled.items;
    const [order, setOrder] = useState(initial);
    const [picked, setPicked] = useState(null);
    useEffect(() => {
        setOrder(given && given.order ? given.order : shuffled.items);
        setPicked(null);
    }, [question.id, given]);

    const answered = Boolean(given && given.order);
    const locked = !editable || (answered && showFeedback);

    const move = (from, to) => {
        if (locked || to < 0 || to >= order.length) return;
        const next = order.slice();
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        setOrder(next);
        setPicked(to);
    };

    const tap = (position) => {
        if (locked) return;
        if (picked === null) {
            setPicked(position);
            return;
        }
        if (picked === position) {
            setPicked(null);
            return;
        }
        move(picked, position);
    };

    return (
        <>
            <ol className="st-order">
                {order.map((itemId, position) => {
                    const right = question.correctOrder ? question.correctOrder[position] === itemId : false;
                    const state = showFeedback && answered ? (right ? 'ok' : 'bad') : picked === position ? 'picked' : 'idle';
                    return (
                        <li key={itemId} className="st-order-item" data-state={state}>
                            <span className="st-grip" aria-hidden="true">⠿</span>
                            <span className="st-order-n">{position + 1}</span>
                            <button type="button" className="st-order-text" onClick={() => tap(position)} disabled={locked}>
                                {textOf(question.items, itemId)}
                            </button>
                            <span className="st-order-arrows">
                                <button type="button" className="st-arrow" aria-label="تقديم" disabled={locked || position === 0} onClick={() => move(position, position - 1)}>▲</button>
                                <button type="button" className="st-arrow" aria-label="تأخير" disabled={locked || position === order.length - 1} onClick={() => move(position, position + 1)}>▼</button>
                            </span>
                        </li>
                    );
                })}
            </ol>
            {showFeedback && answered && !question.correctOrder.every((id, index) => order[index] === id) ? (
                <p className="st-order-right">الترتيب الصحيح: {question.correctOrder.map((id) => textOf(question.items, id)).join(' ← ')}</p>
            ) : null}
            {!answered && editable ? (
                <div className="st-inline-actions">
                    <Btn onClick={() => onAnswer({ order })}>تأكيد الإجابة</Btn>
                    <span className="st-hint">اسحب أو استعمل الأسهم، والتصحيح يظهر بعد التأكيد</span>
                </div>
            ) : null}
        </>
    );
}

/* --------------------------------------------------------------- matching --- */

function Matching({ question, given, onAnswer, showFeedback, editable }) {
    const shuffled = useShuffled(question);
    const links = (given && given.links) || {};
    const [draft, setDraft] = useState(links);
    const [active, setActive] = useState(null);
    useEffect(() => {
        setDraft(links);
        setActive(null);
    }, [question.id, given]);

    const answered = Boolean(given && given.links);
    const locked = !editable || (answered && showFeedback);
    const pairOf = (termId) => (question.pairs || []).find((row) => row.term === termId);
    const toneOf = (termId) => {
        if (!showFeedback || !answered) return 'plain';
        return draft[termId] === (pairOf(termId) || {}).definition ? 'ok' : 'bad';
    };

    const link = (definitionId) => {
        if (!active || locked) return;
        const next = { ...draft, [active]: definitionId };
        setDraft(next);
        setActive(null);
    };

    return (
        <div className="st-match">
            <div className="st-match-col">
                {(shuffled.terms || []).map((termId) => {
                    const linkedId = draft[termId];
                    return (
                        <div className="st-match-row" key={termId}>
                            <button
                                type="button"
                                className="st-match-term"
                                data-state={active === termId ? 'active' : toneOf(termId)}
                                disabled={locked}
                                onClick={() => setActive(active === termId ? null : termId)}
                            >
                                {textOf(question.terms, termId)}
                            </button>
                            <span className="st-match-link" data-state={linkedId ? 'on' : 'off'}>
                                {linkedId ? textOf(question.definitions, linkedId) : active === termId ? 'اختر التعريف…' : '—'}
                            </span>
                        </div>
                    );
                })}
            </div>
            <div className="st-match-col">
                {(shuffled.definitions || []).map((defId) => {
                    const used = Object.keys(draft).some((termId) => draft[termId] === defId);
                    return (
                        <button
                            key={defId}
                            type="button"
                            className="st-match-def"
                            data-state={used ? 'used' : active ? 'ready' : 'idle'}
                            disabled={locked}
                            onClick={() => link(defId)}
                        >
                            {textOf(question.definitions, defId)}
                        </button>
                    );
                })}
            </div>
            {!answered && editable ? (
                <div className="st-inline-actions st-match-foot">
                    <Btn disabled={!(question.terms || []).every((term) => draft[term.id])} onClick={() => onAnswer({ links: draft })}>تأكيد الإجابة</Btn>
                    <span className="st-hint">اضغط مصطلحاً ثم تعريفه، والتصحيح يظهر بعد التأكيد</span>
                </div>
            ) : null}
            {showFeedback && answered ? (
                <div className="st-match-key">
                    {(question.pairs || []).map((pair) => (
                        <span className="st-match-pair" key={pair.term}>
                            {textOf(question.terms, pair.term)} ← {textOf(question.definitions, pair.definition)}
                        </span>
                    ))}
                </div>
            ) : null}
        </div>
    );
}

/* ------------------------------------------------------------------- fill --- */

function Fill({ question, given, onAnswer, showFeedback, editable }) {
    const shuffled = useShuffled(question);
    const values = (given && given.blanks) || {};
    const [draft, setDraft] = useState(values);
    const [focus, setFocus] = useState(null);
    useEffect(() => {
        setDraft(values);
        setFocus(null);
    }, [question.id, given]);

    const answered = Boolean(given && given.blanks);
    const locked = !editable || (answered && showFeedback);
    const blanks = question.blanks || [];
    const parts = useMemo(() => String(question.text || '').split(/(\{\{[^}]+\}\})/g), [question.text]);
    const ready = blanks.every((blank) => String(draft[blank.id] || '').trim().length > 0);

    const setValue = (blankId, value) => {
        setDraft((prev) => ({ ...prev, [blankId]: value }));
    };

    const useWord = (word) => {
        const target = focus || blanks.find((blank) => !String(draft[blank.id] || '').trim());
        if (!target) return;
        setValue(target.id, word);
    };

    return (
        <>
            {question.wordBank && question.wordBank.length ? (
                <div className="st-bank">
                    {(shuffled && shuffled.words ? shuffled.words : question.wordBank.map((word) => word.id)).map((wordId) => {
                        const word = (question.wordBank || []).find((row) => row.id === wordId);
                        if (!word) return null;
                        const used = Object.keys(draft).some((key) => draft[key] === word.text);
                        return (
                            <button
                                key={word.id}
                                type="button"
                                className="st-bank-word"
                                data-state={used ? 'used' : 'idle'}
                                disabled={locked}
                                onClick={() => useWord(word.text)}
                            >
                                {word.text}
                            </button>
                        );
                    })}
                </div>
            ) : null}

            <p className="st-fill-text">
                {parts.map((part, index) => {
                    const match = part.match(/\{\{([^}]+)\}\}/);
                    if (!match) return <span key={`t${index}`}>{part}</span>;
                    const blank = blanks.find((row) => row.id === match[1]);
                    if (!blank) return null;
                    const ok = (blank.answers || []).some((expected) => answerMatches(draft[blank.id], expected));
                    const state = showFeedback && answered ? (ok ? 'ok' : 'bad') : focus === blank.id ? 'focus' : 'idle';
                    return (
                        <input
                            key={blank.id}
                            className="st-blank"
                            data-state={state}
                            value={draft[blank.id] || ''}
                            placeholder="…"
                            disabled={locked}
                            onFocus={() => setFocus(blank.id)}
                            onChange={(event) => setValue(blank.id, event.target.value)}
                        />
                    );
                })}
            </p>

            {showFeedback && answered && !blanks.every((blank) => (blank.answers || []).some((expected) => answerMatches(draft[blank.id], expected))) ? (
                <p className="st-fill-key">
                    {blanks.map((blank, index) => `فراغ ${index + 1}: ${(blank.answers || [])[0]}`).join(' · ')}
                </p>
            ) : null}

            {!answered && editable ? (
                <div className="st-inline-actions">
                    <Btn disabled={!ready} onClick={() => onAnswer({ blanks: draft })}>تأكيد الإجابة</Btn>
                    <span className="st-hint">اكتب في الفراغ أو اضغط كلمة من البنك</span>
                </div>
            ) : null}
        </>
    );
}

/* -------------------------------------------------------------- flashcard --- */

function Flashcard({ question, given, onAnswer, editable }) {
    const answered = Boolean(given) && typeof given.known === 'boolean';
    const [open, setOpen] = useState(false);
    useEffect(() => setOpen(false), [question.id]);
    return (
        <>
            <div className="st-flash" data-open={open ? '1' : '0'}>
                <p className="st-flash-label">الوجه</p>
                <p className="st-flash-front">{question.front}</p>
                {open ? (
                    <div className="st-flash-back">
                        <p className="st-flash-label">الظهر</p>
                        <p>{question.back}</p>
                    </div>
                ) : null}
            </div>
            {!open ? (
                <div className="st-inline-actions">
                    <Btn onClick={() => setOpen(true)}>إظهار الجواب</Btn>
                </div>
            ) : null}
            {open && !answered && editable ? (
                <div className="st-inline-actions">
                    <Btn onClick={() => onAnswer({ known: true })}>أعرفها</Btn>
                    <Btn variant="secondary" onClick={() => onAnswer({ known: false })}>أراجعها</Btn>
                </div>
            ) : null}
            {answered ? (
                <p className="st-flash-tag" data-tone={given.known ? 'ok' : 'bad'}>
                    {given.known ? 'سجّلتها: أعرفها' : 'سجّلتها: تحتاج مراجعة، وستعود في بنك الأخطاء'}
                </p>
            ) : null}
        </>
    );
}

/* -------------------------------------------------------------- dispatch --- */

export function QuestionBody({ question, given, onAnswer, showFeedback, editable }) {
    const shared = { question, given, onAnswer, showFeedback, editable };
    switch (question.type) {
        case 'qcm':
            return <Choices {...shared} />;
        case 'case':
            return <CaseBody {...shared} />;
        case 'truefalse':
            return <TrueFalse {...shared} />;
        case 'fill':
            return <Fill {...shared} />;
        case 'matching':
            return <Matching {...shared} />;
        case 'ordering':
            return <Ordering {...shared} />;
        case 'flashcard':
            return <Flashcard {...shared} />;
        default:
            return <p className="st-hint">نوع سؤال غير معروف: {question.type}</p>;
    }
}

/* ------------------------------------------------------ correction panel --- */

export function CorrectionPanel({ question, result, feedback, onAddToBank, inBank }) {
    if (!feedback) return null;
    const ok = result && result.ok;
    return (
        <section className="st-corr" data-tone={ok ? 'ok' : 'bad'}>
            <div className="st-corr-head">
                <span className="st-corr-badge">{ok ? '✓' : '✕'}</span>
                <span className="st-corr-title">{ok ? 'إجابة صحيحة' : 'تصحيح السؤال'}</span>
            </div>
            {!ok && feedback.statement ? (
                <div className="st-corr-block">
                    <p className="st-corr-label">التصحيح</p>
                    <p className="st-corr-text">{feedback.statement}</p>
                </div>
            ) : null}
            {feedback.reason ? (
                <div className="st-corr-block">
                    <p className="st-corr-label">التعليل</p>
                    <p className="st-corr-text">{feedback.reason}</p>
                </div>
            ) : null}
            {feedback.steps && feedback.steps.length ? (
                <div className="st-corr-block">
                    <p className="st-corr-label">ترتيب المراحل وتعليلها</p>
                    <ol className="st-corr-steps">
                        {feedback.steps.map((step) => (
                            <li key={step.text}>
                                <span className="st-corr-step-text">{step.text}</span>
                                {step.note ? <span className="st-corr-step-note">{step.note}</span> : null}
                            </li>
                        ))}
                    </ol>
                </div>
            ) : null}
            {!ok && feedback.mistake ? (
                <div className="st-corr-block st-corr-mistake">
                    <p className="st-corr-label">الخطأ الشائع</p>
                    <p className="st-corr-text">{feedback.mistake}</p>
                </div>
            ) : null}
            {!ok && onAddToBank ? (
                <div className="st-corr-foot">
                    <Btn small variant="secondary" disabled={inBank} onClick={onAddToBank}>
                        {inBank ? 'السؤال في بنك الأخطاء' : 'إضافة إلى بنك الأخطاء'}
                    </Btn>
                </div>
            ) : null}
        </section>
    );
}
