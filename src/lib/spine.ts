import type { NoteSummary } from './notes';

// Cover colors that stand out on the light and on the dark backgrounds.
const onLight = ['#371722', '#125F62', '#3B465C', '#8A3038', '#28292B'];
const onDark = ['#F9F8E6', '#F3C9DD', '#FF8B8B', '#EFE8D8', '#8FD3C6'];

/** A cover for a note. It always looks the same for the same note. */
export function coverOf({ slug }: NoteSummary, dark: boolean) {
	let hash = 0;
	for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return {
		color: (dark ? onDark : onLight)[hash % 5],
		text: dark ? '#2B2326' : '#F9F8E6',
		height: 170 + (hash % 7) * 9,
		width: 42 + (hash % 4) * 6
	};
}
