import { defineConfig } from 'vite';
// base './' — щоб працювало і на GitHub Pages (/repo/), і локально
export default defineConfig({ base: './', build: { target: 'es2022' } });
