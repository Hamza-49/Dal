import React, { useRef, useState } from 'react';
import { Btn } from './atoms';
import { describeCode, useStudy } from '../../core/sessionEngine';

function summaryLine(summary) {
    if (!summary) return '';
    const bits = [];
    if (summary.answers) bits.push(`${summary.answers} إجابة`);
    if (summary.xp) bits.push(`${summary.xp} XP`);
    if (summary.bank) bits.push(`${summary.bank} في بنك الأخطاء`);
    if (!bits.length) return 'الرمز صالح، لكن ما فيه تقدّم محفوظ بعد.';
    return bits.join(' · ');
}

/**
 * Shown only when the viewer blocks device storage. Keeps progress in memory
 * for the session and gives one copyable code to carry it to another opening.
 */
export function SaveGuard() {
    const study = useStudy();
    const [open, setOpen] = useState(false);
    const [code, setCode] = useState('');
    const [note, setNote] = useState('');
    const [raw, setRaw] = useState('');
    const [check, setCheck] = useState(null);
    const [done, setDone] = useState('');
    const box = useRef(null);

    if (!study || !study.storageBlocked) return null;

    const summary = describeCode(study.data);

    function toggle() {
        const next = !open;
        setOpen(next);
        if (next) {
            setCode(study.exportCode());
            setNote('');
        }
    }

    async function copy() {
        const text = code || study.exportCode();
        try {
            await navigator.clipboard.writeText(text);
            setNote('تم نسخ الرمز. الصقه في الملاحظات أو أرسله لنفسك.');
            return;
        } catch (error) {
            /* clipboard is blocked in the viewer frame; fall through */
        }
        try {
            if (box.current) {
                box.current.focus();
                box.current.select();
            }
            if (document.execCommand && document.execCommand('copy')) {
                setNote('تم نسخ الرمز.');
                return;
            }
        } catch (error) {
            /* select still worked; tell the reader how to copy by hand */
        }
        setNote('النسخ التلقائي متوقف هنا: اضغط مطوّلًا داخل المربع، اختر «تحديد الكل» ثم «نسخ».');
    }

    function verify() {
        setDone('');
        setCheck(study.checkCode(raw));
    }

    function apply() {
        const result = study.applyCode(raw);
        if (!result.ok) {
            setCheck(result);
            return;
        }
        setDone(`تم استعادة تقدّمك: ${summaryLine(result.summary)}`);
        setCheck(null);
        setRaw('');
    }

    return (
        <section className="st-save" aria-label="حفظ التقدّم">
            <div className="st-save-top">
                <span className="st-save-dot" aria-hidden="true" />
                <p className="st-save-title">الحفظ التلقائي متوقف في هذه النافذة</p>
            </div>
            <p className="st-save-body">
                نقاطك و XP وبنك الأخطاء ولوحة النتائج محفوظة الآن في هذه الجلسة فقط، وتضيع إذا سدّيت الصفحة أو أعدت تحميلها.
                صدّر رمز الحفظ قبل ما تسدّها، والصقه في المرة الجاية لترجع من وين وقفت.
            </p>
            <Btn small variant={open ? 'ghost' : 'primary'} onClick={toggle}>
                {open ? 'إخفاء رمز الحفظ' : 'صدّر رمز الحفظ'}
            </Btn>
            {open ? (
                <div className="st-save-panel">
                    <p className="st-save-label">رمز الحفظ الآن ({summaryLine(summary)})</p>
                    <textarea
                        ref={box}
                        className="st-code"
                        dir="ltr"
                        readOnly
                        rows={4}
                        value={code}
                        onFocus={(event) => event.target.select()}
                    />
                    <div className="st-save-actions">
                        <Btn small onClick={copy}>نسخ الرمز</Btn>
                        <Btn small variant="ghost" onClick={() => { setCode(study.exportCode()); setNote('تم تحديث الرمز بآخر تقدّم.'); }}>
                            تحديث الرمز
                        </Btn>
                        <span className="st-save-note">{note}</span>
                    </div>

                    <p className="st-save-label">استعادة تقدّم من رمز</p>
                    <textarea
                        className="st-code"
                        dir="ltr"
                        rows={3}
                        value={raw}
                        placeholder="الصق رمز الحفظ هنا"
                        onChange={(event) => {
                            setRaw(event.target.value);
                            setCheck(null);
                            setDone('');
                        }}
                    />
                    <div className="st-save-actions">
                        <Btn small variant="secondary" onClick={verify} disabled={!raw.trim()}>تحقّق من الرمز</Btn>
                        {check && check.ok ? <Btn small onClick={apply}>استعادة الآن</Btn> : null}
                        <span className="st-save-note">{check ? (check.ok ? `الرمز صالح: ${summaryLine(check.summary)}` : check.error) : ''}</span>
                    </div>
                    {done ? <p className="st-save-note st-save-done">{done}</p> : null}
                    <p className="st-save-fine">{study.savedMessage}</p>
                </div>
            ) : null}
        </section>
    );
}
