import { Batch, ink } from './kit';
import { vine } from './plants';

/** Height of the boards you walk on, and of the short wall around them. */
export const FLOOR = 0.18;
const WALL = 0.52;
/** Half the platform's width and depth. */
export const HALF_W = 5;
export const HALF_D = 4;
/** Width of the gaps the monkeys walk through. */
const GAP = 1.6;

export type Side = 'north' | 'south' | 'east' | 'west';

/** What one outdoor room is made of: things lit by the moon, and things that shine. */
export interface Room {
	b: Batch;
	glow: Batch;
}

interface Look {
	floor: string[];
	trim: string;
	/** Each gap in the wall: which side it is on, and where along that side. */
	gaps: [Side, number][];
}

/** A wooden floor with a short wall around it, open to the sky and to anyone walking in. */
export function platform({ b, glow }: Room, look: Look) {
	const w = HALF_W * 2;
	const d = HALF_D * 2;
	b.box(w + 0.5, FLOOR - 0.02, d + 0.5, ink.woodDeep, 0, 0, 0);
	// Boards of uneven length
	for (let r = 0; r < 14; r++) {
		let x = -HALF_W;
		let k = r;
		while (x < HALF_W - 0.01) {
			const long = Math.min(1.6 + ((k * 7) % 5) * 0.45, HALF_W - x);
			b.box(
				long - 0.03,
				0.03,
				d / 14 - 0.03,
				look.floor[(k * 3 + r) % look.floor.length],
				x + long / 2,
				FLOOR - 0.025,
				-HALF_D + (d / 14) * (r + 0.5)
			);
			x += long;
			k++;
		}
	}

	const sides: [Side, number, number, number][] = [
		['south', 0, HALF_D, HALF_W],
		['east', Math.PI / 2, HALF_W, HALF_D],
		['north', Math.PI, HALF_D, HALF_W],
		['west', -Math.PI / 2, HALF_W, HALF_D]
	];
	for (const [side, turn, out, half] of sides) {
		// Seen from outside, `along` runs left to right, whichever side this is.
		const flip = side === 'north' || side === 'east' ? -1 : 1;
		const gaps = look.gaps
			.filter(([s]) => s === side)
			.map(([, at]) => at * flip)
			.sort((p, q) => p - q);
		const place = (into: Batch, make: () => void) => into.at(0, 0, 0, turn, make);
		place(b, () => {
			let from = -half;
			for (const to of [...gaps.map((g) => g - GAP / 2), half]) {
				const long = to - from;
				const mid = (from + to) / 2;
				b.box(long + 0.2, WALL, 0.22, ink.wall, mid, FLOOR, out);
				b.box(long + 0.24, 0.14, 0.28, ink.woodDark, mid, FLOOR, out);
				b.box(long + 0.3, 0.09, 0.36, look.trim, mid, FLOOR + WALL, out);
				for (let i = 0; i < Math.floor(long / 0.9); i++)
					b.box(
						0.32,
						0.11,
						0.02,
						i % 2 ? '#bdb5a6' : '#e2dccf',
						from + 0.5 + i * 0.9,
						FLOOR + 0.2 + (i % 3) * 0.09,
						out + 0.11
					);
				if (long > 2.4) vine(b, mid + 0.4, FLOOR + WALL + 0.05, out + 0.2, 0.6);
				from = to + GAP;
			}
			for (const g of gaps) {
				b.box(GAP + 0.3, 0.09, 0.75, ink.stone, g, 0, out + 0.62);
				b.box(GAP + 0.1, 0.03, 0.6, '#5695a1', g, 0.08, out + 0.6);
				for (const s of [-1, 1]) {
					const x = g + s * (GAP / 2 + 0.06);
					b.box(0.32, 0.95, 0.36, ink.wall, x, 0, out);
					b.box(0.42, 0.1, 0.46, look.trim, x, 0.95, out);
					b.cyl(0.03, 0.17, 0.12, ink.bamboo, x, 1.32, out, 8);
				}
			}
		});
		place(glow, () => {
			for (const g of gaps)
				for (const s of [-1, 1])
					glow.cyl(0.12, 0.1, 0.26, '#ffd27a', g + s * (GAP / 2 + 0.06), 1.05, out, 8);
		});
	}
}
