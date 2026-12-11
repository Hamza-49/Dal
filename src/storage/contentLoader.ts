/**
 * Content registry.
 *
 * The site never holds questions in code. Every subject is one JSON file in
 * `src/content/data/`, listed in `subjects.json`. Files are discovered at build
 * time, so adding a subject means dropping a file and adding one line to the
 * index, with no engine change.
 *
 * A file that fails validation is kept out of the registry and reported in
 * `contentIssues`, so one bad file never takes the whole site down.
 */

import { validateIndex, validateSubjectFile } from '../core/schemaValidator.js';
import { manifest } from '../content/data/index';

type Issue = {
    file: string;
    subjectId: string;
    title: string;
    errors: { path: string; message: string }[];
    warnings: { path: string; message: string }[];
};

function build() {
    const issues: Issue[] = [];
    const index = manifest.index || { subjects: [] };
    const entries: any[] = Array.isArray(index.subjects) ? index.subjects : [];
    const files = new Map<string, any>(Object.entries(manifest.files));

    const loaded: any[] = [];
    const pending: any[] = [];
    const taken: string[] = [];
    const usedFiles = new Set<string>();

    const indexReport = validateIndex(index);
    for (const problem of indexReport.errors) {
        issues.push({ file: 'subjects.json', subjectId: '', title: '', errors: [problem], warnings: [] });
    }

    for (const entry of entries) {
        const declared = String(entry && (entry.dataFile || entry.file) ? entry.dataFile || entry.file : '');
        const file = declared.split('/').pop() || declared;
        usedFiles.add(file);
        const raw = files.get(file);
        if (!raw) {
            pending.push({
                id: String(entry.id || ''),
                title: String(entry.name || ''),
                code: String(entry.code || ''),
                order: typeof entry.order === 'number' ? entry.order : pending.length + 1,
                file,
                hint: `بانتظار ملف المادة (${declared || file})`,
            });
            continue;
        }
        const result = validateSubjectFile(raw, { indexEntry: entry, takenIds: taken });
        if (!result.ok) {
            issues.push({
                file,
                subjectId: String(raw.id || entry.id || ''),
                title: String(raw.title || entry.name || ''),
                errors: result.errors,
                warnings: result.warnings,
            });
            continue;
        }
        const subject = result.subject as any;
        taken.push(subject.id);
        loaded.push({
            ...subject,
            id: subject.id,
            title: subject.title || entry.name,
            description: entry.description || subject.description || '',
            code: entry.code || subject.code || '',
            order: typeof entry.order === 'number' ? entry.order : loaded.length + 1,
            fileName: file,
            fromFile: true,
            warnings: result.warnings,
        });
    }

    // Files dropped into src/content/data that the index does not mention still
    // load, using the metadata inside the file. Adding a file by hand is enough.
    let extraOrder = loaded.length + 1;
    for (const [file, raw] of files) {
        if (usedFiles.has(file)) continue;
        const result = validateSubjectFile(raw, { takenIds: taken });
        if (!result.ok) {
            issues.push({
                file,
                subjectId: String((raw && raw.subject && raw.subject.id) || raw.id || ''),
                title: String((raw && raw.subject && raw.subject.name) || ''),
                errors: result.errors,
                warnings: result.warnings,
            });
            continue;
        }
        const subject = result.subject as any;
        taken.push(subject.id);
        loaded.push({
            ...subject,
            id: subject.id,
            title: subject.title,
            description: subject.description || '',
            code: subject.code || '',
            order: extraOrder,
            fileName: file,
            fromFile: true,
            unlisted: true,
            warnings: result.warnings,
        });
        extraOrder += 1;
    }

    loaded.sort((a, b) => (a.order || 0) - (b.order || 0));
    pending.sort((a, b) => (a.order || 0) - (b.order || 0));
    return { subjects: loaded, issues, pending, index: indexReport };
}

const registry = build();

export const contentIssues = registry.issues;

export const indexReport = registry.index;

/** Subjects the index lists but whose file has not arrived yet. */
export const awaitingFiles = registry.pending;

export const builtinSubjects = registry.subjects;

export function getBuiltinSubject(id: string) {
    return builtinSubjects.find((subject: any) => subject.id === id) || null;
}

// Subject registry adapter.
//
// Built-in subjects come from `src/content/data/` through the content module.
// Subjects added from the reader's own file (Question Builder import) live in
// the saved state and join the same list at runtime.



export const subjects = builtinSubjects;

export const contentErrors = contentIssues;

let custom = [];

export function setCustomSubjects(list) {
    custom = Array.isArray(list) ? list : [];
}

export function allSubjects() {
    return [...subjects, ...custom];
}

export const planned = awaitingFiles.map((entry: any) => ({
    id: entry.id,
    title: entry.title,
    hint: entry.hint,
}));

export function getSubject(id) {
    return getBuiltinSubject(id) || custom.find((subject) => subject.id === id) || null;
}

export function questionKey(subjectId, questionId) {
    return `${subjectId}/${questionId}`;
}

export function splitKey(key) {
    const at = String(key).indexOf('/');
    if (at < 0) return { subjectId: key, questionId: '' };
    return { subjectId: key.slice(0, at), questionId: key.slice(at + 1) };
}

export function mixedPool() {
    const pool = [];
    for (const subject of allSubjects()) {
        for (const question of subject.questions || []) {
            pool.push({
                ...question,
                fact: `${subject.id}/${question.fact || question.id}`,
                __subjectId: subject.id,
            });
        }
    }
    return pool;
}

export function totalQuestions() {
    return allSubjects().reduce((sum, subject) => sum + (subject.questions || []).length, 0);
}

