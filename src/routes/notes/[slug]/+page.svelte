<script lang="ts">
	import { resolve } from '$app/paths';
	import { kindNames, monthOf } from '#lib/notes.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const note = $derived(data.note);
</script>

<svelte:head>
	<title>{note.title} · Bored Ape's Ledger</title>
	<meta name="description" content={note.takeaway} />
</svelte:head>

<article>
	<p class="meta">{kindNames[note.kind]}, {monthOf(note.date)}</p>
	<h1>{note.title}</h1>
	<p class="takeaway">{note.takeaway}</p>
	<!-- The HTML comes from the Markdown files in src/notes, never from a visitor. -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	<div class="body">{@html note.html}</div>
</article>
<p class="back"><a href={resolve('/notes')}>All notes</a></p>

<style>
	article {
		max-width: 46rem;
		margin: 0 auto;
		padding: clamp(1.4rem, 5vw, 3rem);
		border-radius: 4px;
		background: var(--paper);
		color: var(--paper-ink);
	}

	.meta {
		margin-bottom: 0.25rem;
		color: #6b5f60;
		font-size: 0.95rem;
	}

	.takeaway {
		margin-top: 0.75rem;
		font-size: 1.2rem;
	}

	.body {
		overflow-wrap: break-word;
	}

	.body :global(:is(p, ul, ol, blockquote, pre, table, img)) {
		margin: 1rem 0 0;
	}

	.body :global(:is(h1, h2, h3)) {
		margin-top: 2rem;
		font-size: 1.3rem;
	}

	.body :global(blockquote) {
		padding-left: 1rem;
		border-left: 3px solid #cfc7ae;
	}

	.body :global(:is(pre, table)) {
		display: block;
		overflow-x: auto;
	}

	.body :global(:is(td, th)) {
		padding: 0.3rem 0.8rem 0.3rem 0;
		text-align: left;
	}

	.back {
		max-width: 46rem;
		margin: 1.25rem auto 0;
	}
</style>
