<script lang="ts">
	import { resolve } from '$app/paths';
	import { kindNames, kinds, monthOf, type Kind } from '#lib/notes.ts';
	import { coverOf } from '#lib/spine.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let filter = $state<Kind | 'all'>('all');
	const used = $derived(
		(Object.keys(kinds) as Kind[]).filter((kind) => data.notes.some((note) => note.kind === kind))
	);
	const shown = $derived(
		data.notes
			.filter((note) => filter === 'all' || note.kind === filter)
			.map((note) => ({ note, cover: coverOf(note, theme.current.dark) }))
	);
</script>

<svelte:head>
	<title>Notes · Bored Ape's Ledger</title>
	<meta name="description" content="Notes on books, lectures and anything interesting." />
</svelte:head>

<h1>Notes</h1>
<p>On books, lectures and anything interesting.</p>

{#if used.length > 1}
	<div class="filters" role="group" aria-label="Show">
		<button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>
			All
		</button>
		{#each used as kind (kind)}
			<button type="button" aria-pressed={filter === kind} onclick={() => (filter = kind)}>
				{kinds[kind]}
			</button>
		{/each}
	</div>
{/if}

{#if shown.length}
	<ul>
		{#each shown as { note, cover } (note.slug)}
			<li>
				<a href={resolve('/notes/[slug]', { slug: note.slug })}>
					<div class="cover" style:background={cover.color} style:color={cover.text}>
						<h2>{note.title}</h2>
						<span>{kindNames[note.kind]}</span>
					</div>
					<p class="month">{monthOf(note.date)}</p>
					<p>{note.takeaway}</p>
				</a>
			</li>
		{/each}
	</ul>
{:else}
	<p class="empty">Nothing on the shelf yet.</p>
{/if}

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.5rem;
		margin-top: 1rem;
	}

	button {
		padding: 0.6rem 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	button:hover,
	button[aria-pressed='true'] {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr));
		gap: 1.75rem 1.25rem;
		margin: 1.25rem 0 0;
		padding: 0;
		list-style: none;
	}

	li a {
		text-decoration: none;
	}

	.cover {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		aspect-ratio: 3 / 4;
		margin-bottom: 0.6rem;
		padding: 1rem;
		border-radius: 3px;
		overflow: hidden;
	}

	.cover h2 {
		font-size: 1.1rem;
		overflow-wrap: anywhere;
	}

	li a:hover h2 {
		text-decoration: underline;
	}

	.cover span,
	.month {
		font-size: 0.9rem;
	}

	li p {
		line-height: 1.45;
	}

	.empty {
		margin-top: 2rem;
	}
</style>
