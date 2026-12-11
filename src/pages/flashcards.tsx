import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@instinct/files';
import { useStudy } from '../core/sessionEngine';
import { Bar, Btn, Chip, Empty } from '../components/layout/atoms';

export function FlashcardsScreen() {
    const study = useStudy();
    const navigate = useNavigate();
    const subjects = study.allSubjects || [];
    const defaultSubj = study.subject || subjects[0] || null;

    const [selectedSubjectId, setSelectedSubjectId] = useState(defaultSubj ? defaultSubj.id : '');
    const [selectedAxisId, setSelectedAxisId] = useState(study.axisId || 'all');
    const [cardIndex, setCardIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);

    // Custom flashcards per axis stored in state for quick customization & export
    const [customCardsByKey, setCustomCardsByKey] = useState({});
    const [newAxisId, setNewAxisId] = useState('');
    const [newFront, setNewFront] = useState('');
    const [newBack, setNewBack] = useState('');
    const [statusMsg, setStatusMsg] = useState('');

    useEffect(() => {
        if (!selectedSubjectId && defaultSubj) {
            setSelectedSubjectId(defaultSubj.id);
        }
    }, [defaultSubj, selectedSubjectId]);

    const currentSubject = useMemo(
        () => subjects.find((s) => s.id === selectedSubjectId) || defaultSubj || null,
        [subjects, selectedSubjectId, defaultSubj]
    );

    const axes = currentSubject ? (currentSubject.axes || []) : [];

    useEffect(() => {
        if (axes.length && !newAxisId) {
            setNewAxisId(selectedAxisId && selectedAxisId !== 'all' ? selectedAxisId : axes[0].id);
        } else if (axes.length && selectedAxisId && selectedAxisId !== 'all') {
            setNewAxisId(selectedAxisId);
        }
    }, [axes, selectedAxisId]);

    const allCardsForSubject = useMemo(() => {
        if (!currentSubject) return [];
        const baseCards = [];
        const seen = new Set();

        for (const fc of currentSubject.flashcards || []) {
            if (!fc || !fc.front || !fc.back) continue;
            const cid = fc.id || `${currentSubject.id}-fc-${baseCards.length + 1}`;
            if (seen.has(cid)) continue;
            seen.add(cid);
            baseCards.push({
                id: cid,
                front: fc.front,
                back: fc.back,
                axis: fc.axis || fc.moduleId || ((axes[0] && axes[0].id) || ''),
                custom: false,
            });
        }

        for (const q of currentSubject.questions || []) {
            if (q && q.type === 'flashcard' && q.front && q.back && !seen.has(q.id)) {
                seen.add(q.id);
                baseCards.push({
                    id: q.id,
                    front: q.front,
                    back: q.back,
                    axis: q.axis || ((axes[0] && axes[0].id) || ''),
                    custom: false,
                });
            }
        }

        const extra = customCardsByKey[currentSubject.id] || [];
        for (const ec of extra) {
            if (!seen.has(ec.id)) {
                seen.add(ec.id);
                baseCards.push({ ...ec, custom: true });
            }
        }

        return baseCards;
    }, [currentSubject, axes, customCardsByKey]);

    const filteredCards = useMemo(() => {
        if (!selectedAxisId || selectedAxisId === 'all') return allCardsForSubject;
        return allCardsForSubject.filter((c) => c.axis === selectedAxisId);
    }, [allCardsForSubject, selectedAxisId]);

    useEffect(() => {
        setCardIndex(0);
        setFlipped(false);
    }, [selectedSubjectId, selectedAxisId, filteredCards.length]);

    const currentCard = filteredCards[cardIndex] || null;
    const axisTitleOf = (axId) => (axes.find((a) => a.id === axId) || {}).title || 'محور عام';

    const handleAddCardToAxis = (e) => {
        e.preventDefault();
        if (!currentSubject) return;
        const frontTrim = newFront.trim();
        const backTrim = newBack.trim();
        if (!frontTrim || !backTrim) {
            setStatusMsg('يرجى إدخال وجه البطاقة وظهرها قبل الإضافة.');
            return;
        }
        const targetAxis = newAxisId || (axes[0] ? axes[0].id : 'axis-1');
        const nextCard = {
            id: `${currentSubject.id}-fc-${Date.now().toString(36)}`,
            front: frontTrim,
            back: backTrim,
            axis: targetAxis,
            custom: true,
        };
        setCustomCardsByKey((prev) => ({
            ...prev,
            [currentSubject.id]: [...(prev[currentSubject.id] || []), nextCard],
        }));
        setNewFront('');
        setNewBack('');
        setStatusMsg(`تمت إضافة بطاقة جديدة إلى محور «${axisTitleOf(targetAxis)}».`);
    };

    const handleDeleteCustomCard = (cardId) => {
        if (!currentSubject) return;
        setCustomCardsByKey((prev) => ({
            ...prev,
            [currentSubject.id]: (prev[currentSubject.id] || []).filter((c) => c.id !== cardId),
        }));
        setStatusMsg('تم حذف البطاقة المخصصة.');
    };

    const startFlashRun = (axisFilter) => {
        if (!currentSubject) return;
        const run = study.startRun({
            mode: 'flash',
            subjectId: currentSubject.id,
            axis: axisFilter || 'all',
        });
        if (run) {
            navigate('/quiz');
        } else {
            setStatusMsg('لا توجد بطاقات تعليمية جاهزة للتشغيل في هذا النطاق.');
        }
    };

    return (
        <>
            <div className="st-crumbs">
                <span>الرئيسية</span>
                <span className="st-crumb-sep">/</span>
                <span>البطاقات التعليمية (Flashcards)</span>
                <span className="st-crumb-spacer" />
                <button type="button" className="st-crumb-back" onClick={() => navigate('/subject')}>العودة للمادة ←</button>
            </div>

            <section className="st-hero">
                <div className="st-hero-main">
                    <div className="st-hero-head">
                        <span className="st-hero-icon">❖</span>
                        <span className="st-hero-title">البطاقات التعليمية وتخصيص بطاقات كل محور</span>
                    </div>
                    <p className="st-hero-desc">
                        استعرض البطاقات حسب المادة والمحور، أو شغّل وضع البطاقات السريعة، أو أضف بطاقات مخصصة لكل محور على حدة.
                    </p>
                    <div className="st-hero-actions">
                        <Btn onClick={() => startFlashRun(selectedAxisId)}>
                            تشغيل بطاقات {selectedAxisId === 'all' ? 'كل المحاور' : axisTitleOf(selectedAxisId)} ({filteredCards.length})
                        </Btn>
                    </div>
                </div>
                <div className="st-hero-side">
                    <div className="st-hero-figs">
                        <span><strong>بطاقات المادة:</strong> {allCardsForSubject.length}</span>
                        <span><strong>البطاقات المعروضة:</strong> {filteredCards.length}</span>
                        <span><strong>المحاور:</strong> {axes.length}</span>
                    </div>
                </div>
            </section>

            {statusMsg ? (
                <div className="st-card" style={{ padding: '10px 16px' }}>
                    <Chip tone="green">{statusMsg}</Chip>
                </div>
            ) : null}

            <section className="st-card">
                <div className="st-card-head">
                    <span className="st-card-icon">▤</span>
                    <span className="st-card-title">تصفية البطاقات حسب المادة والمحور</span>
                </div>
                <div className="st-filter-row">
                    <label className="st-field">
                        <span className="st-field-label">المادة</span>
                        <select
                            className="st-select"
                            value={currentSubject ? currentSubject.id : ''}
                            onChange={(e) => {
                                setSelectedSubjectId(e.target.value);
                                setSelectedAxisId('all');
                            }}
                        >
                            {subjects.map((s) => (
                                <option key={s.id} value={s.id}>{s.title}</option>
                            ))}
                        </select>
                    </label>

                    <label className="st-field">
                        <span className="st-field-label">المحور</span>
                        <select
                            className="st-select"
                            value={selectedAxisId}
                            onChange={(e) => setSelectedAxisId(e.target.value)}
                        >
                            <option value="all">جميع المحاور ({allCardsForSubject.length})</option>
                            {axes.map((ax) => {
                                const cnt = allCardsForSubject.filter((c) => c.axis === ax.id).length;
                                return (
                                    <option key={ax.id} value={ax.id}>{ax.title} ({cnt})</option>
                                );
                            })}
                        </select>
                    </label>
                </div>
            </section>

            <div className="st-subgrid">
                <div className="st-submain">
                    {currentCard ? (
                        <section className="st-card">
                            <div className="st-card-head">
                                <Chip tone="brand">{axisTitleOf(currentCard.axis)}</Chip>
                                <span className="st-run-count">بطاقة {cardIndex + 1} من {filteredCards.length}</span>
                                {currentCard.custom ? <Chip tone="amber">مخصصة</Chip> : null}
                            </div>
                            <Bar value={cardIndex + 1} max={filteredCards.length || 1} label="تقدم البطاقات" />
                            <div className="st-flash" data-open={flipped ? '1' : '0'} style={{ marginTop: 12 }}>
                                <p className="st-flash-label">الوجه (المفهوم / السؤال)</p>
                                <p className="st-flash-front">{currentCard.front}</p>
                                {flipped ? (
                                    <div className="st-flash-back">
                                        <p className="st-flash-label">الظهر (الجواب / الخلاصة)</p>
                                        <p>{currentCard.back}</p>
                                    </div>
                                ) : null}
                            </div>
                            <div className="st-inline-actions">
                                <Btn onClick={() => setFlipped((f) => !f)}>
                                    {flipped ? 'إخفاء الجواب' : 'إظهار الجواب'}
                                </Btn>
                                <Btn
                                    variant="secondary"
                                    disabled={cardIndex === 0}
                                    onClick={() => {
                                        setCardIndex((i) => Math.max(0, i - 1));
                                        setFlipped(false);
                                    }}
                                >
                                    السابقة
                                </Btn>
                                <Btn
                                    variant="secondary"
                                    disabled={cardIndex + 1 >= filteredCards.length}
                                    onClick={() => {
                                        setCardIndex((i) => Math.min(filteredCards.length - 1, i + 1));
                                        setFlipped(false);
                                    }}
                                >
                                    التالية
                                </Btn>
                                {currentCard.custom ? (
                                    <Btn variant="ghost" onClick={() => handleDeleteCustomCard(currentCard.id)}>حذف البطاقة</Btn>
                                ) : null}
                            </div>
                        </section>
                    ) : (
                        <Empty title="لا توجد بطاقات في هذا المحور">يمكنك إضافة بطاقة جديدة لهذا المحور من النموذج الجانبي.</Empty>
                    )}

                    <section className="st-card">
                        <div className="st-card-head">
                            <span className="st-card-icon">▦</span>
                            <span className="st-card-title">قائمة بطاقات النطاق الحالي ({filteredCards.length})</span>
                        </div>
                        {filteredCards.length ? (
                            <div className="st-quizlist">
                                {filteredCards.map((card, idx) => (
                                    <div className="st-quizrow" key={card.id}>
                                        <span className="st-quizrow-icon">{idx + 1}</span>
                                        <div className="st-quizrow-main">
                                            <div className="st-quizrow-top">
                                                <span className="st-quizrow-title">{card.front}</span>
                                                <Chip tone="plain">{axisTitleOf(card.axis)}</Chip>
                                            </div>
                                            <p className="st-quizrow-meta">{card.back}</p>
                                        </div>
                                        <Btn small variant="secondary" onClick={() => { setCardIndex(idx); setFlipped(true); }}>عرض</Btn>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="st-empty">لا توجد بطاقات مطابقة للتصفية الحالية.</p>
                        )}
                    </section>
                </div>

                <aside className="st-subside">
                    <form className="st-sidecard" onSubmit={handleAddCardToAxis}>
                        <p className="st-sidecard-title">تخصيص بطاقة لمحور محدد</p>
                        <label className="st-field">
                            <span className="st-field-label">اختر المحور</span>
                            <select
                                className="st-select"
                                value={newAxisId}
                                onChange={(e) => setNewAxisId(e.target.value)}
                            >
                                {axes.map((ax) => (
                                    <option key={ax.id} value={ax.id}>{ax.title}</option>
                                ))}
                            </select>
                        </label>
                        <label className="st-field">
                            <span className="st-field-label">وجه البطاقة (السؤال / المصطلح)</span>
                            <input
                                type="text"
                                className="st-select"
                                value={newFront}
                                onChange={(e) => setNewFront(e.target.value)}
                                placeholder="مثال: ما نطاق الرقابة القضائية؟"
                            />
                        </label>
                        <label className="st-field">
                            <span className="st-field-label">ظهر البطاقة (الجواب / الشرح)</span>
                            <textarea
                                className="st-select"
                                rows={3}
                                value={newBack}
                                onChange={(e) => setNewBack(e.target.value)}
                                placeholder="اكتب خلاصة الجواب باختصار ووضوح..."
                            />
                        </label>
                        <Btn type="submit" small>إضافة البطاقة للمحور</Btn>
                    </form>
                </aside>
            </div>
        </>
    );
}
