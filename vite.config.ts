import { defineConfig, type Plugin } from 'vite';

/** Lets the browser fetch the islands together with the page, instead of only after its first script has run. */
const preloadIslands = (): Plugin => ({
	name: 'preload-islands',
	apply: 'build',
	transformIndexHtml: {
		order: 'post',
		handler: (_, { chunk, bundle }) =>
			(chunk?.dynamicImports ?? [])
				.flatMap((name) => {
					const lazy = bundle?.[name];
					return lazy?.type === 'chunk' ? [name, ...lazy.imports] : [];
				})
				.filter((name) => name !== chunk?.fileName && !chunk?.imports.includes(name))
				.map((name) => ({
					tag: 'link',
					attrs: { rel: 'modulepreload', crossorigin: true, href: `./${name}` },
					injectTo: 'head'
				}))
	}
});

export default defineConfig({
	// Relative addresses, so the same build works on github.io/svelte-portfolio and on a custom domain.
	base: './',
	plugins: [preloadIslands()],
	build: {
		outDir: 'build',
		chunkSizeWarningLimit: 700,
		rolldownOptions: {
			output: {
				// three.js changes far less often than the islands, so returning visitors keep their copy.
				codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] }
			}
		}
	}
});
