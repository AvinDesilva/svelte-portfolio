import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Every page is built ahead of time, so the site can sit on any static host.
			// GitHub Pages shows 404.html for any address that doesn't exist.
			adapter: adapter({ fallback: '404.html' }),
			paths: {
				// Set BASE_PATH to /svelte-portfolio if it's served from a folder, as on GitHub Pages.
				base: (process.env.BASE_PATH ?? '') as '' | `/${string}`
			},
			prerender: {
				// The note route has nothing to build until the first note is published.
				handleUnseenRoutes: 'warn'
			}
		})
	]
});
