import { summaries } from '#lib/server/notes.ts';

export const load = () => ({ latest: summaries.slice(0, 6) });
