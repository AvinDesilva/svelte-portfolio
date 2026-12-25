<script lang="ts">
	import { resolve } from '$app/paths';
	import Shelf from '#lib/components/Shelf.svelte';
	import { projects } from '#lib/projects.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Bored Ape's Ledger</title>
	<meta
		name="description"
		content="Projects, and notes on books, lectures and anything interesting."
	/>
</svelte:head>

<h1 class="intro">A website to jot down ideas.</h1>

<section aria-labelledby="projects">
	<h2 id="projects">Projects</h2>
	<ul>
		{#each projects as project (project.slug)}
			<li>
				<a href={resolve(`/projects#${project.slug}`)}>
					<img src={project.image} alt="" width="1440" height="900" />
					<div>
						<h3>{project.name}</h3>
						<p>{project.summary}</p>
					</div>
				</a>
			</li>
		{/each}
	</ul>
</section>

<section aria-labelledby="notes">
	<h2 id="notes">Notes shelf</h2>
	<Shelf notes={data.latest} />
</section>

<style>
	.intro {
		margin-bottom: 2rem;
		font-size: 1.4rem;
		font-weight: 400;
	}

	section + section {
		margin-top: 3rem;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		gap: 1.25rem;
		margin: 0.9rem 0 0;
		padding: 0;
		list-style: none;
	}

	li a {
		display: block;
		height: 100%;
		border-radius: 4px;
		overflow: hidden;
		background: var(--paper);
		color: var(--paper-ink);
		text-decoration: none;
	}

	li a:hover h3 {
		text-decoration: underline;
	}

	li div {
		padding: 1rem 1.15rem 1.2rem;
	}

	h3 {
		margin-bottom: 0.25rem;
		font-size: 1.15rem;
	}
</style>
