import { marked } from 'marked';
import { kinds, type Kind, type Note, type NoteSummary } from '../notes';

const files = import.meta.glob<string>('/src/notes/*.md', {
	query: '?raw',
	import: 'default',
	eager: true
});

function parse(path: string, source: string): Note {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
	if (!match) throw new Error(`${path} needs a header between two --- lines`);

	const fields = new Map(
		match[1].split(/\r?\n/).map((line) => {
			const colon = line.indexOf(':');
			return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
		})
	);
	const field = (name: string) => {
		const value = fields.get(name);
		if (!value) throw new Error(`${path} is missing "${name}" in its header`);
		return value;
	};

	const kind = field('kind');
	if (!Object.hasOwn(kinds, kind)) {
		throw new Error(`${path} has kind "${kind}", not one of ${Object.keys(kinds).join(', ')}`);
	}
	const date = field('date');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
		throw new Error(`${path} has date "${date}", not a YYYY-MM-DD date`);
	}

	return {
		slug: path.slice(path.lastIndexOf('/') + 1, -'.md'.length),
		title: field('title'),
		kind: kind as Kind,
		date,
		takeaway: field('takeaway'),
		html: marked.parse(match[2], { async: false })
	};
}

/** Every published note, newest first. */
export const notes: Note[] = Object.entries(files)
	.map(([path, source]) => parse(path, source))
	.sort((a, b) => b.date.localeCompare(a.date));

export const summaries: NoteSummary[] = notes.map(({ slug, title, kind, date, takeaway }) => ({
	slug,
	title,
	kind,
	date,
	takeaway
}));
