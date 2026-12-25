<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Dice from '#lib/components/Dice.svelte';
	import { theme } from '#lib/theme.svelte.ts';
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const links = ['/projects', '/notes'] as const;

	$effect(() => {
		const { background, accent, dark } = theme.current;
		const root = document.documentElement;
		root.style.setProperty('--background', background);
		root.style.setProperty('--accent', accent);
		root.style.setProperty('--ink', dark ? '#F9F8E6' : '#2B2326');
	});
</script>

<div class="site">
	<header>
		<a class="title" href={resolve('/')}>Bored Ape's Ledger</a>
		<nav aria-label="Main">
			{#each links as link (link)}
				<a href={resolve(link)} aria-current={page.route.id?.startsWith(link) ? 'page' : undefined}>
					{link === '/projects' ? 'Projects' : 'Notes'}
				</a>
			{/each}
		</nav>
		<button type="button" onclick={() => theme.roll()} aria-label="Change the colors">
			<Dice />
		</button>
	</header>
	<main>
		{@render children()}
	</main>
</div>

<style>
	.site {
		max-width: 68rem;
		margin: 0 auto;
		padding: 0 1.25rem 4rem;
	}

	header {
		display: grid;
		grid-template-columns: 1fr auto auto;
		align-items: center;
		gap: 0.25rem 2rem;
		padding: 1.5rem 0 2rem;
	}

	header a {
		text-decoration: none;
	}

	.title {
		font-size: clamp(1.5rem, 5vw, 2.1rem);
		font-weight: 600;
	}

	nav {
		display: flex;
		gap: 2rem;
	}

	nav a {
		padding: 0.6rem 0;
	}

	nav a:hover,
	nav a[aria-current] {
		text-decoration: underline;
	}

	button {
		width: 2.9rem;
		padding: 0.2rem;
		border: 0;
		background: none;
		cursor: pointer;
	}

	button :global(svg) {
		display: block;
		color: var(--ink);
		transition: transform 0.3s;
	}

	button:hover :global(svg) {
		transform: rotate(20deg);
	}

	@media (max-width: 40rem) {
		header {
			grid-template-columns: 1fr auto;
			padding-bottom: 1.25rem;
		}

		nav {
			grid-row: 2;
			grid-column: 1 / -1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		button :global(svg) {
			transition: none;
		}
	}
</style>
