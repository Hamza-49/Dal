import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// The publishing platform provides `@instinct/files`. Locally it is replaced by
// the small harness in src/kit so the project runs with a plain `npm run dev`.
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@instinct/files': fileURLToPath(new URL('./src/kit/index.tsx', import.meta.url)),
        },
    },
    server: { port: 5173, host: true },
});
