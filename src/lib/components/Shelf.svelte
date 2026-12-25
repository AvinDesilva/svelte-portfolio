<script lang="ts">
	import { resolve } from '$app/paths';
	import type { NoteSummary } from '#lib/notes.ts';
	import { coverOf } from '#lib/spine.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import Monkey from './Monkey.svelte';

	let { notes }: { notes: NoteSummary[] } = $props();

	const books = $derived(notes.map((note) => ({ note, cover: coverOf(note, theme.current.dark) })));
</script>

<div class={['shelf', { full: notes.length > 3 }]}>
	{#if notes.length}
		<ul>
			{#each books as { note, cover } (note.slug)}
				<li style:width="{cover.width}px">
					<a
						href={resolve('/notes/[slug]', { slug: note.slug })}
						title={note.title}
						style:background={cover.color}
						style:color={cover.text}
						style:height="{cover.height}px"
					>
						<span>{note.title}</span>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<p>Nothing on the shelf yet.</p>
	{/if}
	<div class="monkey"><Monkey /></div>
</div>

<style>
	.shelf {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		padding: 1.5rem 0.75rem 0;
		border-bottom: 12px solid var(--ink);
	}

	ul {
		display: flex;
		flex: 1;
		min-width: 0;
		align-items: flex-end;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		flex: 0 1 auto;
		min-width: 0;
	}

	a {
		display: flex;
		width: 100%;
		align-items: center;
		padding: 0.8rem 0;
		border-radius: 3px 3px 0 0;
		text-decoration: none;
		writing-mode: vertical-rl;
		transition: transform 0.2s;
	}

	a:hover,
	a:focus-visible {
		transform: translateY(-8px);
	}

	span {
		max-height: 100%;
		overflow: hidden;
		font-size: 0.95rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	p {
		padding-bottom: 1rem;
	}

	.monkey {
		flex: 0 1 14rem;
		min-width: 6rem;
		color: var(--accent);
	}

	@media (max-width: 40rem) {
		.full .monkey {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		a {
			transition: none;
		}
	}
</style>
