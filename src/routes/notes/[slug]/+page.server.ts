import { error } from '@sveltejs/kit';
import { notes } from '#lib/server/notes.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => notes.map(({ slug }) => ({ slug }));

export const load: PageServerLoad = ({ params }) => {
	const note = notes.find(({ slug }) => slug === params.slug);
	if (!note) error(404, 'There is no note here');
	return { note };
};
