<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status} · Bored Ape's Ledger</title>
</svelte:head>

<h1>{page.status === 404 ? "This page isn't here" : 'Something went wrong'}</h1>
<p><a href={resolve('/')}>Go to the home page</a></p>
