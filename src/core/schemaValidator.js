// Validation and normalization for the content format Hamza writes.
//
// His files are the canonical format: `subjects.json` (the index) and one file
// per subject with modules, quizzes, questions and flashcards. This file checks
// them and converts them to the internal model the engine reads. Nothing here
// touches React or the DOM.

export const TYPE_MAP = {
    qcm: 'qcm',
    true_false: 'truefalse',
    ordering: 'ordering',
    matching: 'matching',
    fill_in_the_blanks: 'fill',
    cas_pratique: 'case',
    flashcards: 'flashcard',
};

export const TYPE_NAMES = {
    qcm: 'اختيار من متعدد',
    true_false: 'صح أو خطأ',
    ordering: 'ترتيب المراحل',
    matching: 'الربط',
    fill_in_the_blanks: 'إملاء الفراغات',
    cas_pratique: 'حالة تطبيقية',
    flashcards: 'بطاقة تعليمية',
};

export const DIFFICULTY_LEVEL = { easy: 1, medium: 2, hard: 3 };

const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isNum = (value) => typeof value === 'number' && Number.isFinite(value);

function empty() {
    return { errors: [], warnings: [] };
}

function push(bucket, path, message) {
    bucket.push({ path, message });
}

function unique(list) {
    return Array.isArray(list) && new Set(list).size === list.length;
}

/* ------------------------------------------------------------------ index --- */

export function validateIndex(index) {
    const { errors, warnings } = empty();
    if (!index || typeof index !== 'object') {
        push(errors, 'subjects.json', 'الملف ليس كائن JSON صالح.');
        return { ok: false, errors, warnings };
    }
    if (!isText(index.schemaVersion)) push(errors, 'schemaVersion', 'نسخة المخطط مطلوبة.');
    if (!isText(index.semester)) push(warnings, 'semester', 'رمز الفصل غير مذكور.');
    if (!isText(index.title)) push(warnings, 'title', 'عنوان الفصل غير مذكور.');
    const subjects = Array.isArray(index.subjects) ? index.subjects : [];
    if (!subjects.length) push(errors, 'subjects', 'الفهرس بلا مواد.');
    const ids = [];
    subjects.forEach((entry, i) => {
        const at = `subjects[${i}]`;
        if (!isText(entry.id)) push(errors, `${at}.id`, 'معرّف المادة مطلوب.');
        else if (ids.indexOf(entry.id) !== -1) push(errors, `${at}.id`, `المعرّف "${entry.id}" مكرر.`);
        else ids.push(entry.id);
        if (!isNum(entry.order)) push(warnings, `${at}.order`, 'ترتيب المادة غير مذكور.');
        if (!isText(entry.name)) push(errors, `${at}.name`, 'اسم المادة مطلوب.');
        if (!isText(entry.code)) push(warnings, `${at}.code`, 'رمز المادة غير مذكور.');
        if (!isText(entry.dataFile)) push(errors, `${at}.dataFile`, 'مسار ملف المادة مطلوب.');
        else if (/^\//.test(entry.dataFile)) push(warnings, `${at}.dataFile`, 'المسار يبدأ بـ"/": يُقرأ كمسار مطلق، والأفضل أن يكون نسبياً مثل "subject-1.json".');
        const exam = entry.comprehensiveExamConfig;
        if (!exam || typeof exam !== 'object') push(warnings, `${at}.comprehensiveExamConfig`, 'إعداد الاختبار الشامل غير مذكور.');
        else {
            if (!isNum(exam.durationMinutes) || exam.durationMinutes <= 0) push(warnings, `${at}.comprehensiveExamConfig.durationMinutes`, 'مدة الاختبار الشامل غير صالحة.');
            if (!isNum(exam.questionCount) || exam.questionCount <= 0) push(warnings, `${at}.comprehensiveExamConfig.questionCount`, 'عدد أسئلة الاختبار الشامل غير صالح.');
            for (const flag of ['balanceByModule', 'mixDifficulties', 'avoidConsecutiveConceptId']) {
                if (typeof exam[flag] !== 'boolean') push(warnings, `${at}.comprehensiveExamConfig.${flag}`, 'هذا الخيار غير محدد بقيمة منطقية.');
            }
        }
    });
    return { ok: errors.length === 0, errors, warnings };
}

/* ---------------------------------------------------------------- subject --- */

function collectIds(file, errors) {
    const seen = new Map();
    const claim = (id, path) => {
        if (!isText(id)) return;
        if (seen.has(id)) push(errors, path, `المعرّف "${id}" مكرر، وهو مستعمل في ${seen.get(id)}.`);
        else seen.set(id, path);
    };
    return claim;
}

function selectionModeOf(question) {
    const raw = String(question.selectionMode || '').toLowerCase();
    if (raw === 'single' || raw === 'one') return 'single';
    if (raw === 'multi' || raw === 'multiple' || raw === 'multi_select') return 'multi';
    return null;
}

function checkQcm(question, at, errors, warnings) {
    const mode = selectionModeOf(question);
    if (!mode) {
        push(errors, `${at}.selectionMode`, 'يجب أن يكون single أو multi.');
    } else if (String(question.selectionMode).toLowerCase() !== mode) {
        push(warnings, `${at}.selectionMode`, `القيمة "${question.selectionMode}" مقبولة كـ${mode}، والأنسب أن تكون ${mode} صريحة.`);
    }
    if (!isText(question.prompt)) push(errors, `${at}.prompt`, 'نص السؤال مطلوب.');
    const options = Array.isArray(question.options) ? question.options : [];
    if (options.length < 2) push(errors, `${at}.options`, 'السؤال يحتاج خيارين على الأقل.');
    if (!unique(options.map((option) => option.id))) push(errors, `${at}.options`, 'معرّفات الخيارات مكررة.');
    options.forEach((option, i) => {
        if (!isText(option.id)) push(errors, `${at}.options[${i}].id`, 'معرّف الخيار مطلوب.');
        if (!isText(option.text)) push(errors, `${at}.options[${i}].text`, 'نص الخيار مطلوب.');
    });
    const ids = options.map((option) => option.id);
    const answers = Array.isArray(question.correctOptionIds) ? question.correctOptionIds : [];
    if (!answers.length) push(errors, `${at}.correctOptionIds`, 'لا يوجد جواب صحيح.');
    answers.forEach((id, i) => {
        if (ids.indexOf(id) === -1) push(errors, `${at}.correctOptionIds[${i}]`, `المعرّف "${id}" ليس من خيارات السؤال.`);
    });
    if (selectionModeOf(question) === 'single' && answers.length !== 1) {
        push(errors, `${at}.correctOptionIds`, 'السؤال أحادي الجواب يجب أن يحمل جواباً صحيحاً واحداً.');
    }
    if (answers.length === ids.length) push(warnings, `${at}.correctOptionIds`, 'كل الخيارات صحيحة، فلا يميّز السؤال شيئاً.');
    const feedback = question.feedback || {};
    if (!isText(feedback.correctExplanation)) push(warnings, `${at}.feedback.correctExplanation`, 'تعليل الجواب الصحيح غير مذكور.');
    if (!isText(feedback.incorrectExplanation)) push(warnings, `${at}.feedback.incorrectExplanation`, 'تعليل الخطأ غير مذكور.');
    if (!isText(feedback.commonMistake)) push(warnings, `${at}.feedback.commonMistake`, 'الخطأ الشائع غير مذكور.');
}

function checkTrueFalse(question, at, errors, warnings) {
    if (!isText(question.statement)) push(errors, `${at}.statement`, 'العبارة مطلوبة.');
    if (typeof question.correctAnswer !== 'boolean') push(errors, `${at}.correctAnswer`, 'الجواب يجب أن يكون true أو false.');
    const feedback = question.feedback || {};
    if (!isText(feedback.whenFalseExplanation)) push(warnings, `${at}.feedback.whenFalseExplanation`, 'تعليل حالة الخطأ غير مذكور.');
    if (question.correctAnswer === false && !isText(feedback.correctedStatement)) {
        push(warnings, `${at}.feedback.correctedStatement`, 'العبارة الخاطئة تحتاج عبارة مصححة، لا كلمة «خطأ».');
    }
    if (!isText(feedback.commonMistake)) push(warnings, `${at}.feedback.commonMistake`, 'الخطأ الشائع غير مذكور.');
}

function checkOrdering(question, at, errors, warnings) {
    if (!isText(question.instruction)) push(warnings, `${at}.instruction`, 'التعليمة غير مذكورة.');
    const items = Array.isArray(question.items) ? question.items : [];
    if (items.length < 2) push(errors, `${at}.items`, 'الترتيب يحتاج عنصرين على الأقل.');
    if (!unique(items.map((item) => item.id))) push(errors, `${at}.items`, 'معرّفات العناصر مكررة.');
    const ids = items.map((item) => item.id);
    const order = Array.isArray(question.correctOrder) ? question.correctOrder : [];
    if (order.length !== ids.length) push(errors, `${at}.correctOrder`, 'الترتيب الصحيح لا يغطي كل العناصر.');
    order.forEach((id, i) => {
        if (ids.indexOf(id) === -1) push(errors, `${at}.correctOrder[${i}]`, `المعرّف "${id}" ليس من عناصر السؤال.`);
    });
    if (!unique(order)) push(errors, `${at}.correctOrder`, 'الترتيب الصحيح يكرر عنصراً.');
    if (question.gradingTiming && question.gradingTiming !== 'on_confirm') {
        push(warnings, `${at}.gradingTiming`, 'الترتيب يُصحح بعد التأكيد، والقيمة الموصى بها on_confirm.');
    }
    const feedback = question.feedback || {};
    if (!isText(feedback.generalExplanation)) push(warnings, `${at}.feedback.generalExplanation`, 'التعليل العام غير مذكور.');
    if (!isText(feedback.commonMistake)) push(warnings, `${at}.feedback.commonMistake`, 'الخطأ الشائع غير مذكور.');
    const steps = feedback.stepExplanations;
    if (steps && typeof steps === 'object') {
        for (const id of Object.keys(steps)) {
            if (ids.indexOf(id) === -1) push(warnings, `${at}.feedback.stepExplanations.${id}`, 'تعليل مرحلة لا تقابل أي عنصر.');
        }
    }
}

function checkMatching(question, at, errors, warnings) {
    if (!isText(question.instruction)) push(warnings, `${at}.instruction`, 'التعليمة غير مذكورة.');
    const terms = Array.isArray(question.terms) ? question.terms : [];
    const defs = Array.isArray(question.definitions) ? question.definitions : [];
    if (terms.length < 2) push(errors, `${at}.terms`, 'الربط يحتاج مصطلحين على الأقل.');
    if (defs.length < 2) push(errors, `${at}.definitions`, 'الربط يحتاج تعريفين على الأقل.');
    if (!unique(terms.map((term) => term.id))) push(errors, `${at}.terms`, 'معرّفات المصطلحات مكررة.');
    if (!unique(defs.map((row) => row.id))) push(errors, `${at}.definitions`, 'معرّفات التعريفات مكررة.');
    const termIds = terms.map((term) => term.id);
    const defIds = defs.map((row) => row.id);
    terms.forEach((term, i) => {
        if (!isText(term.label)) push(errors, `${at}.terms[${i}].label`, 'نص المصطلح مطلوب.');
    });
    defs.forEach((row, i) => {
        if (!isText(row.text)) push(errors, `${at}.definitions[${i}].text`, 'نص التعريف مطلوب.');
    });
    const pairs = Array.isArray(question.correctPairs) ? question.correctPairs : [];
    const covered = pairs.map((pair) => pair.termId);
    if (!unique(covered)) push(errors, `${at}.correctPairs`, 'مصطلح مكرر في الأزواج الصحيحة.');
    for (const id of termIds) {
        if (covered.indexOf(id) === -1) push(errors, `${at}.correctPairs`, `المصطلح "${id}" بلا تعريف في الأزواج الصحيحة.`);
    }
    pairs.forEach((pair, i) => {
        if (termIds.indexOf(pair.termId) === -1) push(errors, `${at}.correctPairs[${i}].termId`, `المعرّف "${pair.termId}" ليس من المصطلحات.`);
        if (defIds.indexOf(pair.definitionId) === -1) push(errors, `${at}.correctPairs[${i}].definitionId`, `المعرّف "${pair.definitionId}" ليس من التعريفات.`);
    });
    const distractors = Array.isArray(question.distractorDefinitionIds) ? question.distractorDefinitionIds : [];
    distractors.forEach((id, i) => {
        if (defIds.indexOf(id) === -1) push(errors, `${at}.distractorDefinitionIds[${i}]`, `المعرّف "${id}" ليس من التعريفات.`);
        if (covered.some((pair) => pairs.find((row) => row.termId === pair && row.definitionId === id))) {
            push(errors, `${at}.distractorDefinitionIds[${i}]`, 'تعريف مضلل مستعمل في الأزواج الصحيحة.');
        }
    });
    const unused = defIds.filter((id) => covered.every((termId) => (pairs.find((pair) => pair.termId === termId) || {}).definitionId !== id));
    for (const id of unused) {
        if (distractors.indexOf(id) === -1) push(warnings, `${at}.distractorDefinitionIds`, `التعريف "${id}" غير مربوط بأي مصطلح وغير موسوم كمضلل.`);
    }
    if (!isText((question.feedback || {}).explanation)) push(warnings, `${at}.feedback.explanation`, 'تعليل الربط غير مذكور.');
}

function checkFill(question, at, errors, warnings) {
    if (!isText(question.instruction)) push(warnings, `${at}.instruction`, 'التعليمة غير مذكورة.');
    const fullText = String(question.fullText || '');
    if (!fullText.trim()) push(errors, `${at}.fullText`, 'النص الكامل مطلوب.');
    const placeholders = [...fullText.matchAll(/\{\{([^}]+)\}\}/g)].map((match) => match[1].trim());
    if (!placeholders.length) push(errors, `${at}.fullText`, 'النص لا يحوي أي فراغ بالشكل {{blank_id}}.');
    const blanks = Array.isArray(question.blanks) ? question.blanks : [];
    const blankIds = blanks.map((blank) => blank.id);
    if (!unique(blankIds)) push(errors, `${at}.blanks`, 'معرّفات الفراغات مكررة.');
    for (const id of placeholders) {
        if (blankIds.indexOf(id) === -1) push(errors, `${at}.blanks`, `الفراغ "${id}" موجود في النص وبلا تعريف في blanks.`);
    }
    for (const id of blankIds) {
        if (placeholders.indexOf(id) === -1) push(errors, `${at}.fullText`, `الفراغ "${id}" معرّف ولا يقابل أي {{...}} في النص.`);
    }
    const bank = Array.isArray(question.wordBank) ? question.wordBank : [];
    const wordIds = bank.map((word) => word.id);
    if (!unique(wordIds)) push(errors, `${at}.wordBank`, 'معرّفات كلمات البنك مكررة.');
    const distractors = bank.filter((word) => word.isDistractor).map((word) => word.id);
    const accepted = [];
    blanks.forEach((blank, i) => {
        const ids = Array.isArray(blank.acceptedWordIds) ? blank.acceptedWordIds : [];
        if (!ids.length) push(errors, `${at}.blanks[${i}].acceptedWordIds`, 'الفراغ بلا كلمة مقبولة.');
        ids.forEach((id) => {
            accepted.push(id);
            if (wordIds.indexOf(id) === -1) push(errors, `${at}.blanks[${i}].acceptedWordIds`, `الكلمة "${id}" غير موجودة في بنك الكلمات.`);
            if (distractors.indexOf(id) !== -1) push(errors, `${at}.blanks[${i}].acceptedWordIds`, `الكلمة "${id}" موسومة كمضللة ولا يمكن قبولها.`);
        });
    });
    for (const id of distractors) {
        if (accepted.indexOf(id) !== -1) push(errors, `${at}.wordBank`, `الكلمة المضللة "${id}" مقبولة في فراغ.`);
    }
    const segments = Array.isArray(question.segments) ? question.segments : [];
    if (!segments.length) push(warnings, `${at}.segments`, 'المقاطع غير مذكورة؛ يُبنى العرض من النص الكامل.');
    else {
        let rebuilt = '';
        segments.forEach((segment, i) => {
            if (segment.kind === 'text') rebuilt += String(segment.value || '');
            else if (segment.kind === 'blank') {
                rebuilt += `{{${segment.blankId}}}`;
                if (blankIds.indexOf(segment.blankId) === -1) push(errors, `${at}.segments[${i}].blankId`, `الفراغ "${segment.blankId}" غير معرّف في blanks.`);
            } else push(errors, `${at}.segments[${i}].kind`, 'نوع المقطع يجب أن يكون text أو blank.');
        });
        const normalize = (text) => text.replace(/\s+/g, ' ').trim();
        if (normalize(rebuilt) !== normalize(fullText)) {
            push(errors, `${at}.segments`, 'المقاطع لا تعيد بناء fullText كما هو (فرق في النص أو في الفراغات).');
        }
    }
    const feedback = question.feedback || {};
    if (!isText(feedback.explanation)) push(warnings, `${at}.feedback.explanation`, 'تعليل النص غير مذكور.');
    if (!isText(feedback.commonMistake)) push(warnings, `${at}.feedback.commonMistake`, 'الخطأ الشائع غير مذكور.');
}

function checkCase(question, at, errors, warnings) {
    if (!isText(question.facts)) push(errors, `${at}.facts`, 'الوقائع مطلوبة.');
    if (!isText(question.instruction)) push(warnings, `${at}.instruction`, 'التعليمة غير مذكورة.');
    const subs = Array.isArray(question.subQuestions) ? question.subQuestions : [];
    if (!subs.length) push(errors, `${at}.subQuestions`, 'الحالة بلا أسئلة فرعية.');
    if (!unique(subs.map((sub) => sub.id))) push(errors, `${at}.subQuestions`, 'معرّفات الأسئلة الفرعية مكررة.');
    subs.forEach((sub, i) => {
        const subAt = `${at}.subQuestions[${i}]`;
        if (!isText(sub.prompt)) push(errors, `${subAt}.prompt`, 'نص السؤال الفرعي مطلوب.');
        const options = Array.isArray(sub.options) ? sub.options : [];
        if (options.length < 2) push(errors, `${subAt}.options`, 'السؤال الفرعي يحتاج خيارين على الأقل.');
        if (!unique(options.map((option) => option.id))) push(errors, `${subAt}.options`, 'معرّفات خيارات السؤال الفرعي مكررة.');
        const ids = options.map((option) => option.id);
        const answers = Array.isArray(sub.correctOptionIds) ? sub.correctOptionIds : [];
        if (!answers.length) push(errors, `${subAt}.correctOptionIds`, 'السؤال الفرعي بلا جواب صحيح.');
        answers.forEach((id) => {
            if (ids.indexOf(id) === -1) push(errors, `${subAt}.correctOptionIds`, `المعرّف "${id}" ليس من خيارات السؤال الفرعي.`);
        });
        if (!isText(sub.legalReasoning)) push(warnings, `${subAt}.legalReasoning`, 'التعليل القانوني غير مذكور.');
    });
    if (!question.feedback) push(warnings, `${at}.feedback`, 'الحالة بلا تعليل عام ولا خطأ شائع على مستوى السؤال.');
}

/* --------------------------------------------------------------- normalize --- */

function mapFeedback(question, type) {
    const feedback = question.feedback || {};
    if (type === 'qcm') {
        return {
            explain: feedback.correctExplanation || '',
            reasonWrong: feedback.incorrectExplanation || '',
            commonError: feedback.commonMistake || '',
            notes: feedback.additionalNotes || '',
        };
    }
    if (type === 'truefalse') {
        return {
            explain: feedback.whenTrueExplanation || '',
            reasonWrong: feedback.whenFalseExplanation || '',
            commonError: feedback.commonMistake || '',
            corrected: feedback.correctedStatement || '',
        };
    }
    if (type === 'ordering') {
        return {
            explain: feedback.generalExplanation || '',
            commonError: feedback.commonMistake || '',
            stepNotes: feedback.stepExplanations || null,
        };
    }
    return {
        explain: feedback.explanation || feedback.generalExplanation || '',
        commonError: feedback.commonMistake || '',
    };
}

function normalizeQuestion(raw, moduleId, quizId) {
    const type = TYPE_MAP[raw.type];
    const base = {
        id: raw.id,
        type,
        sourceType: raw.type,
        axis: moduleId,
        quiz: quizId,
        difficulty: DIFFICULTY_LEVEL[raw.difficulty] || 2,
        difficultyWord: raw.difficulty || 'medium',
        objectiveId: raw.conceptId || '',
        chapter: '',
        ...mapFeedback(raw, type),
    };
    switch (type) {
        case 'qcm':
            return {
                ...base,
                multiple: selectionModeOf(raw) === 'multi',
                prompt: raw.prompt,
                options: (raw.options || []).map((option) => ({ id: option.id, text: option.text })),
                answer: (raw.correctOptionIds || []).slice(),
            };
        case 'truefalse':
            return {
                ...base,
                statement: raw.statement,
                prompt: raw.statement,
                answer: Boolean(raw.correctAnswer),
                correctedStatement: (raw.feedback || {}).correctedStatement || '',
                trueReason: (raw.feedback || {}).whenTrueExplanation || '',
                falseReason: (raw.feedback || {}).whenFalseExplanation || '',
            };
        case 'ordering':
            return {
                ...base,
                prompt: raw.instruction || '',
                items: (raw.items || []).map((item) => ({ id: item.id, text: item.text })),
                correctOrder: (raw.correctOrder || []).slice(),
            };
        case 'matching': {
            const distractors = raw.distractorDefinitionIds || [];
            return {
                ...base,
                prompt: raw.instruction || '',
                terms: (raw.terms || []).map((term) => ({ id: term.id, text: term.label })),
                definitions: (raw.definitions || []).map((row) => ({
                    id: row.id,
                    text: row.text,
                    distractor: distractors.indexOf(row.id) !== -1,
                })),
                pairs: (raw.correctPairs || []).map((pair) => ({ term: pair.termId, definition: pair.definitionId })),
                shuffleTerms: raw.shuffleTerms !== false,
                shuffleDefinitions: raw.shuffleDefinitions !== false,
            };
        }
        case 'fill': {
            const words = raw.wordBank || [];
            const wordText = (id) => {
                const hit = words.find((word) => word.id === id);
                return hit ? hit.text : id;
            };
            return {
                ...base,
                prompt: raw.instruction || '',
                text: raw.fullText,
                segments: raw.segments || null,
                blanks: (raw.blanks || []).map((blank) => ({
                    id: blank.id,
                    answers: (blank.acceptedWordIds || []).map(wordText),
                    wordIds: (blank.acceptedWordIds || []).slice(),
                })),
                wordBank: words.map((word) => ({ id: word.id, text: word.text, distractor: Boolean(word.isDistractor) })),
                settings: {
                    shuffleWords: !raw.wordBankRules || raw.wordBankRules.shuffle !== false,
                    reuseWords: raw.wordBankRules ? raw.wordBankRules.preventReuseInSameQuestion === false : false,
                    gradeAfterAllBlanks: true,
                },
            };
        }
        case 'case':
            return {
                ...base,
                prompt: raw.instruction || '',
                facts: raw.facts,
                questions: (raw.subQuestions || []).map((sub) => ({
                    id: sub.id,
                    prompt: sub.prompt,
                    options: (sub.options || []).map((option) => ({ id: option.id, text: option.text })),
                    answer: (sub.correctOptionIds || []).slice(),
                    reasoning: sub.legalReasoning || '',
                })),
            };
        case 'flashcard':
            return {
                ...base,
                front: raw.front,
                back: raw.back,
                prompt: raw.front,
                tags: raw.tags || [],
            };
        default:
            return base;
    }
}

/* ------------------------------------------------------------- subject file --- */

export function validateSubjectFile(file, options = {}) {
    const { errors, warnings } = empty();
    if (!file || typeof file !== 'object') {
        push(errors, 'subject', 'الملف ليس كائن JSON صالح.');
        return { ok: false, errors, warnings, subject: null };
    }
    const claim = collectIds(file, errors);
    const head = file.subject || {};
    const indexEntry = options.indexEntry || null;

    if (!isText(head.id)) push(errors, 'subject.id', 'معرّف المادة مطلوب.');
    if (indexEntry && head.id !== indexEntry.id) {
        push(errors, 'subject.id', `معرّف المادة "${head.id}" لا يطابق الفهرس "${indexEntry.id}".`);
    }
    if (!isText(head.name)) push(errors, 'subject.name', 'اسم المادة مطلوب.');
    if (!isText(head.code)) push(warnings, 'subject.code', 'رمز المادة غير مذكور.');
    if (!isNum(head.defaultTimerMinutes) || head.defaultTimerMinutes <= 0) {
        push(warnings, 'subject.defaultTimerMinutes', 'المدة الافتراضية غير صالحة.');
    }
    claim(head.id, 'subject.id');

    const modules = Array.isArray(file.modules) ? file.modules : [];
    if (!modules.length) push(errors, 'modules', 'المادة بلا محاور.');
    // لا يوجد حد أقصى أو أدنى مفروض على عدد المحاور

    const questions = [];
    const quizzesOut = [];
    const axes = [];
    const conceptCount = new Map();

    modules.forEach((module, mIndex) => {
        const at = `modules[${mIndex}]`;
        if (!isText(module.id)) push(errors, `${at}.id`, 'معرّف المحور مطلوب.');
        else claim(module.id, `${at}.id`);
        if (module.subjectId !== head.id) push(errors, `${at}.subjectId`, 'معرّف المادة داخل المحور لا يطابق المادة.');
        if (!isNum(module.order)) push(warnings, `${at}.order`, 'ترتيب المحور غير مذكور.');
        if (!isText(module.title)) push(errors, `${at}.title`, 'عنوان المحور مطلوب.');
        const locked = module.locked === true;
        if (!isText(module.summary) && !locked) push(warnings, `${at}.summary`, 'ملخص المحور غير مذكور.');
        if (module.locked !== undefined && typeof module.locked !== 'boolean') {
            push(warnings, `${at}.locked`, 'حقل locked يجب أن يكون true أو false.');
        }
        if (module.lockNote !== undefined && !isText(module.lockNote)) {
            push(warnings, `${at}.lockNote`, 'ملاحظة القفل يجب أن تكون نصاً.');
        }
        axes.push({
            id: module.id,
            title: module.title || module.id,
            description: module.summary || '',
            order: module.order || mIndex + 1,
            locked,
            lockNote: isText(module.lockNote) ? module.lockNote : '',
        });

        const quizzes = Array.isArray(module.quizzes) ? module.quizzes : [];
        if (!quizzes.length && !locked) push(warnings, `${at}.quizzes`, 'المحور بلا اختبارات.');
        if (quizzes.length && locked) {
            push(warnings, `${at}.locked`, 'المحور مقفل: تم تجاهل الاختبارات والأسئلة اللي داخله.');
        }
        (locked ? [] : quizzes).forEach((quiz, qIndex) => {
            const qAt = `${at}.quizzes[${qIndex}]`;
            if (!isText(quiz.id)) push(errors, `${qAt}.id`, 'معرّف الاختبار مطلوب.');
            else claim(quiz.id, `${qAt}.id`);
            if (quiz.moduleId !== module.id) push(errors, `${qAt}.moduleId`, 'معرّف المحور داخل الاختبار لا يطابق المحور الذي يحمله.');
            if (quiz.subjectId !== head.id) push(errors, `${qAt}.subjectId`, 'معرّف المادة داخل الاختبار لا يطابق المادة.');
            if (!isText(quiz.title)) push(errors, `${qAt}.title`, 'عنوان الاختبار مطلوب.');
            if (!isText(quiz.description)) push(warnings, `${qAt}.description`, 'وصف الاختبار غير مذكور.');
            if (!DIFFICULTY_LEVEL[quiz.difficulty]) push(warnings, `${qAt}.difficulty`, 'صعوبة الاختبار يجب أن تكون easy أو medium أو hard.');
            if (!isNum(quiz.recommendedDurationMinutes) || quiz.recommendedDurationMinutes <= 0) {
                push(warnings, `${qAt}.recommendedDurationMinutes`, 'المدة الموصى بها غير صالحة.');
            }
            for (const flag of ['shuffleQuestions', 'shuffleOptions']) {
                if (typeof quiz[flag] !== 'boolean') push(warnings, `${qAt}.${flag}`, 'هذا الخيار غير محدد بقيمة منطقية.');
            }
            if (quiz.questionCount !== undefined && (!isNum(quiz.questionCount) || quiz.questionCount < 1)) {
                push(warnings, `${qAt}.questionCount`, 'عدد الأسئلة المسحوبة من البنك يجب أن يكون عدداً أكبر من صفر.');
            }
            const list = Array.isArray(quiz.questions) ? quiz.questions : [];
            if (!list.length) push(errors, `${qAt}.questions`, 'الاختبار بلا أسئلة.');
            if (isNum(quiz.questionCount) && quiz.questionCount > list.length) {
                push(warnings, `${qAt}.questionCount`, `عدد الأسئلة المسحوبة (${quiz.questionCount}) أكبر من بنك الاختبار (${list.length})؛ سيُستعمل حجم البنك.`);
            }
            // لا يوجد حد ثابت مفروض على عدد الأسئلة داخل الاختبار
            const ids = [];
            list.forEach((raw, index) => {
                const itemAt = `${qAt}.questions[${index}]`;
                if (!isText(raw.id)) push(errors, `${itemAt}.id`, 'معرّف السؤال مطلوب.');
                else claim(raw.id, `${itemAt}.id`);
                if (ids.indexOf(raw.id) !== -1) push(errors, `${itemAt}.id`, 'السؤال مكرر داخل الاختبار.');
                ids.push(raw.id);
                if (!TYPE_MAP[raw.type]) {
                    push(errors, `${itemAt}.type`, `النوع "${raw.type}" غير معروف. الأنواع المقبولة: ${Object.keys(TYPE_MAP).join('، ')}.`);
                    return;
                }
                if (raw.subjectId !== head.id) push(errors, `${itemAt}.subjectId`, 'معرّف المادة داخل السؤال لا يطابق المادة.');
                if (raw.moduleId !== module.id) push(errors, `${itemAt}.moduleId`, 'معرّف المحور داخل السؤال لا يطابق المحور.');
                if (raw.quizId !== quiz.id) push(errors, `${itemAt}.quizId`, 'معرّف الاختبار داخل السؤال لا يطابق الاختبار.');
                if (!isText(raw.conceptId)) push(warnings, `${itemAt}.conceptId`, 'المفهوم المشترك غير مذكور، فلا يمكن منع تكرار نفس الفكرة متتالياً.');
                else conceptCount.set(raw.conceptId, (conceptCount.get(raw.conceptId) || 0) + 1);
                if (!DIFFICULTY_LEVEL[raw.difficulty]) push(warnings, `${itemAt}.difficulty`, 'الصعوبة يجب أن تكون easy أو medium أو hard.');

                if (raw.type === 'qcm') checkQcm(raw, itemAt, errors, warnings);
                else if (raw.type === 'true_false') checkTrueFalse(raw, itemAt, errors, warnings);
                else if (raw.type === 'ordering') checkOrdering(raw, itemAt, errors, warnings);
                else if (raw.type === 'matching') checkMatching(raw, itemAt, errors, warnings);
                else if (raw.type === 'fill_in_the_blanks') checkFill(raw, itemAt, errors, warnings);
                else if (raw.type === 'cas_pratique') checkCase(raw, itemAt, errors, warnings);
                else if (raw.type === 'flashcards') {
                    if (!isText(raw.front)) push(errors, `${itemAt}.front`, 'وجه البطاقة مطلوب.');
                    if (!isText(raw.back)) push(errors, `${itemAt}.back`, 'ظهر البطاقة مطلوب.');
                }
                questions.push(normalizeQuestion(raw, module.id, quiz.id));
            });
            quizzesOut.push({
                id: quiz.id,
                title: quiz.title || quiz.id,
                axis: module.id,
                level: DIFFICULTY_LEVEL[quiz.difficulty] || 2,
                difficultyWord: quiz.difficulty || 'medium',
                description: quiz.description || '',
                minutes: isNum(quiz.recommendedDurationMinutes) ? quiz.recommendedDurationMinutes : null,
                shuffleQuestions: quiz.shuffleQuestions !== false,
                shuffleOptions: quiz.shuffleOptions !== false,
                questionCount: isNum(quiz.questionCount) && quiz.questionCount > 0 ? Math.floor(quiz.questionCount) : null,
                questions: ids,
            });
        });
    });

    const cards = Array.isArray(file.flashcards) ? file.flashcards : [];
    if (!cards.length) push(warnings, 'flashcards', 'المادة بلا بطاقات تعليمية على مستوى المادة.');
    const lockedAxisIds = new Set(axes.filter((axis) => axis.locked).map((axis) => axis.id));
    cards.forEach((card, i) => {
        const at = `flashcards[${i}]`;
        if (card.moduleId && lockedAxisIds.has(card.moduleId)) return;
        if (!isText(card.id)) push(errors, `${at}.id`, 'معرّف البطاقة مطلوب.');
        else claim(card.id, `${at}.id`);
        if (card.subjectId !== head.id) push(errors, `${at}.subjectId`, 'معرّف المادة داخل البطاقة لا يطابق المادة.');
        if (!isText(card.front)) push(errors, `${at}.front`, 'وجه البطاقة مطلوب.');
        if (!isText(card.back)) push(errors, `${at}.back`, 'ظهر البطاقة مطلوب.');
        if (card.moduleId && !modules.some((module) => module.id === card.moduleId)) {
            push(errors, `${at}.moduleId`, `المحور "${card.moduleId}" غير موجود.`);
        }
        if (!Array.isArray(card.tags) || !card.tags.length) push(warnings, `${at}.tags`, 'وسوم البطاقة غير مذكورة.');
        questions.push(normalizeQuestion({ ...card, type: 'flashcards', difficulty: card.difficulty || 'easy' }, card.moduleId || (modules[0] || {}).id, ''));
    });

    for (const [concept, count] of conceptCount) {
        if (count > 3) push(warnings, 'conceptId', `المفهوم "${concept}" يتكرر في ${count} أسئلة، والحد ثلاث صيغ.`);
    }

    const exam = (indexEntry && indexEntry.comprehensiveExamConfig) || {};
    const subject = errors.length
        ? null
        : {
              id: head.id,
              title: head.name,
              code: head.code || '',
              subtitle: head.description || '',
              description: head.description || '',
              partial: Boolean(options.partial),
              timerMinutes: isNum(head.defaultTimerMinutes) ? head.defaultTimerMinutes : 15,
              axes: axes.sort((a, b) => (a.order || 0) - (b.order || 0)),
              quizzes: quizzesOut,
              subjectQuiz: {
                  mode: 'auto',
                  count: isNum(exam.questionCount) ? exam.questionCount : 10,
                  balance: exam.balanceByModule === false ? 'random' : 'axes',
              },
              exam: {
                  mode: 'auto',
                  count: isNum(exam.questionCount) ? exam.questionCount : 20,
                  minutes: isNum(exam.durationMinutes) ? exam.durationMinutes : 30,
                  mixDifficulties: exam.mixDifficulties !== false,
                  avoidConsecutiveConceptId: exam.avoidConsecutiveConceptId !== false,
              },
              flashcards: cards.map((card) => ({ id: card.id, front: card.front, back: card.back, axis: card.moduleId || '', tags: card.tags || [] })),
              questions,
          };

    const gradedCount = questions.filter((question) => question.type !== 'flashcard').length;
    return {
        ok: errors.length === 0,
        errors,
        warnings,
        subject,
        stats: { modules: modules.length, quizzes: quizzesOut.length, questions: gradedCount, flashcards: cards.length },
    };
}

// Kept for the old call sites: they pass the raw subject file.
export function validateSubjectData(raw, options = {}) {
    return validateSubjectFile(raw, options);
}
