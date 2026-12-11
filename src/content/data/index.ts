// Content files are discovered automatically at build time.
//
// Drop any `subject-*.json` into this folder and it loads: no import line to
// add here. `subjects.json` stays the index for display metadata (name, code,
// order, description); a file that is not listed there still loads, using the
// metadata inside the file itself.
//
// The canonical copies live here because the File host serves only images,
// fonts, media and documents: JSON in `public/` is not served at runtime, so
// content is bundled at build time.

import subjectsIndex from './subjects.json';

const discovered = import.meta.glob('./subject-*.json', { eager: true, import: 'default' }) as Record<string, any>;

const files: Record<string, any> = {};
for (const path of Object.keys(discovered)) {
    const name = path.split('/').pop() || path;
    files[name] = discovered[path];
}

export const manifest = {
    index: subjectsIndex as any,
    files,
};
