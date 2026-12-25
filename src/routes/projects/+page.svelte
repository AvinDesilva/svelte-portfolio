<script lang="ts">
	import { projects } from '#lib/projects.ts';
</script>

<svelte:head>
	<title>Projects · Bored Ape's Ledger</title>
	<meta name="description" content="Projects, with links to try them and read the code." />
</svelte:head>

<h1>Projects</h1>

{#each projects as project (project.slug)}
	<article id={project.slug}>
		<img src={project.image} alt={project.imageAlt} width="1440" height="900" />
		<div>
			<h2>{project.name}</h2>
			<p>{project.summary}</p>
			<p>{project.details}</p>
			<p class="links">
				<a href={project.site} rel="external">Open the site</a>
				<a href={project.code} rel="external">Read the code</a>
			</p>
		</div>
	</article>
{/each}

<style>
	article {
		display: grid;
		grid-template-columns: 3fr 2fr;
		margin-top: 1.5rem;
		border-radius: 4px;
		overflow: hidden;
		background: var(--paper);
		color: var(--paper-ink);
		scroll-margin-top: 1rem;
	}

	article div {
		padding: 1.5rem;
	}

	p {
		margin-top: 0.75rem;
	}

	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin-top: 1.25rem;
	}

	article a:focus-visible {
		outline-color: var(--paper-ink);
	}

	@media (max-width: 48rem) {
		article {
			grid-template-columns: 1fr;
		}
	}
</style>
