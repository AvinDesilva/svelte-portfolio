import { defineConfig } from 'vite';

export default defineConfig({
	// Relative addresses, so the same build works on github.io/svelte-portfolio and on a custom domain.
	base: './',
	build: { outDir: 'build', chunkSizeWarningLimit: 700 }
});
