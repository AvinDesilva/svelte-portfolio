import { summaries } from '#lib/server/notes.ts';

export const load = () => ({ notes: summaries });
