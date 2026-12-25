export const kinds = { book: 'Books', lecture: 'Lectures', other: 'Other' } as const;

export type Kind = keyof typeof kinds;

export interface NoteSummary {
	slug: string;
	title: string;
	kind: Kind;
	/** YYYY-MM-DD */
	date: string;
	takeaway: string;
}

export interface Note extends NoteSummary {
	html: string;
}

export const kindNames: Record<Kind, string> = { book: 'Book', lecture: 'Lecture', other: 'Other' };

export function monthOf(date: string): string {
	return new Date(date).toLocaleDateString('en-US', {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	});
}
