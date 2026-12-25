import { BoxGeometry, Group, Vector3 } from 'three';
import { Batch, ink } from './kit';
import type { Materials } from './index';
import { vine } from './plants';

export const WALL = 3.2;
export const FLOOR = 0.18;
/** Half the building's width and depth. */
export const HALF_W = 5;
export const HALF_D = 4;

/** Everything one building is made of. The two tall walls are apart, so either can sink out of the way. */
export interface Rooms {
	b: Batch;
	glass: Batch;
	glow: Batch;
	/** The wall along the back (-z) and what hangs on it. */
	back: Batch;
	/** The wall along the left (-x) and what hangs on it. */
	left: Batch;
}

interface Shell {
	floor: string[];
	trim: string;
	/** Which front wall holds the door, and where along it the door is. */
	door: ['x' | 'z', number];
}

const DOOR = 1.5;

/** Floor, two tall back walls, and two low front walls with glass above, so you can always see in. */
export function shell({ b, glass, back, left }: Rooms, s: Shell) {
	const w = HALF_W * 2;
	const d = HALF_D * 2;
	b.box(w + 0.3, FLOOR - 0.02, d + 0.3, ink.woodDeep, 0, 0, 0);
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
				s.floor[(k * 3 + r) % s.floor.length],
				x + long / 2,
				FLOOR - 0.025,
				-HALF_D + (d / 14) * (r + 0.5)
			);
			x += long;
			k++;
		}
	}

	const tall = (into: Batch, width: number, depth: number, x: number, z: number) => {
		into.box(width, WALL, depth, ink.wall, x, FLOOR, z);
		into.box(width + 0.06, 0.26, depth + 0.08, ink.woodDark, x, FLOOR, z);
		into.box(width + 0.1, 0.16, depth + 0.16, s.trim, x, FLOOR + WALL, z);
	};
	tall(back, w + 0.2, 0.2, 0, -HALF_D);
	tall(left, 0.2, d + 0.2, -HALF_W, 0);
	for (const x of [-HALF_W, HALF_W])
		for (const z of [-HALF_D, HALF_D]) b.cyl(0.12, 0.14, WALL + 0.25, ink.bamboo, x, 0, z, 9);
	for (let i = 0; i < 7; i++) {
		vine(back, -4.3 + i * 1.4, WALL + 0.2, -HALF_D - 0.16, 0.7 + ((i * 5) % 4) * 0.5);
		vine(left, -HALF_W - 0.16, WALL + 0.2, -3.3 + i * 1.1, 0.6 + ((i * 3) % 4) * 0.5);
	}

	const front = (axis: 'x' | 'z') => {
		const half = axis === 'z' ? HALF_W : HALF_D;
		const at = axis === 'z' ? HALF_D : HALF_W;
		const put = (
			into: Batch,
			along: number,
			len: number,
			y: number,
			h: number,
			thick: number,
			color: string
		) =>
			axis === 'z'
				? into.box(len, h, thick, color, along, y, at)
				: into.box(thick, h, len, color, at, y, along);
		const runs: [number, number][] =
			s.door[0] === axis
				? [
						[-half, s.door[1] - DOOR / 2],
						[s.door[1] + DOOR / 2, half]
					]
				: [[-half, half]];
		for (const [from, to] of runs) {
			const len = to - from;
			const mid = (from + to) / 2;
			put(b, mid, len + 0.1, FLOOR, 0.5, 0.18, ink.wall);
			put(b, mid, len + 0.1, 0, 0.3, 0.24, ink.woodDark);
			put(b, mid, len + 0.1, FLOOR + 0.5, 0.08, 0.26, s.trim);
			put(glass, mid, len, FLOOR + 0.58, WALL - 0.58, 0.04, '#bdf4ff');
			const posts = Math.max(1, Math.round(len / 2));
			for (let i = 0; i <= posts; i++) {
				const along = from + (len * i) / posts;
				if (axis === 'z') b.cyl(0.05, 0.06, WALL, ink.bamboo, along, FLOOR, at, 7);
				else b.cyl(0.05, 0.06, WALL, ink.bamboo, at, FLOOR, along, 7);
			}
		}
		put(b, 0, half * 2 + 0.2, FLOOR + WALL, 0.14, 0.18, s.trim);
	};
	front('x');
	front('z');
}

const beam = new BoxGeometry(1, 1, 1);

/** A flat glass roof that slides back over the wall, like a toolbox drawer. */
export function slidingRoof(m: Materials) {
	const roof = new Group();
	const frame = new Batch();
	const panes = new Batch();
	const w = HALF_W * 2;
	const d = HALF_D * 2;
	for (let i = 0; i <= 4; i++) frame.box(0.09, 0.09, d, ink.bamboo, -w / 2 + (w * i) / 4, 0, 0);
	for (let i = 0; i <= 2; i++) frame.box(w, 0.09, 0.09, ink.bamboo, 0, 0, -d / 2 + (d * i) / 2);
	panes.box(w, 0.03, d, '#bdf4ff', 0, 0.03, 0);
	for (const [x, z, l] of [
		[-4.9, 1.5, 0.8],
		[-4.9, -2.4, 1.2],
		[-2.5, 4, 0.7],
		[0.4, 4, 1],
		[2.7, 4, 0.5]
	])
		vine(frame, x, 0, z, l);
	roof.add(frame.build(m.solid, false), panes.build(m.glass, false));
	return roof;
}

/** Half of a pitched glass roof, hinged at the eaves so the pair opens like a book. */
export function hingedRoof(m: Materials, side: 1 | -1) {
	const roof = new Group();
	const frame = new Batch();
	const panes = new Batch();
	const w = HALF_W * 2;
	const rise = 1.5;
	const slope = Math.hypot(HALF_D, rise);
	const angle = Math.atan2(rise, HALF_D) * side;
	const mid = (-side * HALF_D) / 2;
	const sloped = (into: Batch, x: number, wide: number, thick: number, color: string) =>
		into.add(beam, color, x, rise / 2, mid, [angle, 0, 0], new Vector3(wide, thick, slope));
	for (let i = 0; i <= 5; i++) sloped(frame, -w / 2 + (w * i) / 5, 0.09, 0.09, ink.bamboo);
	for (const k of [0, 0.5, 1])
		frame.box(
			w + 0.1,
			0.1,
			0.1,
			k === 1 ? ink.leaf : ink.bamboo,
			0,
			rise * k - 0.05,
			-side * HALF_D * k
		);
	sloped(panes, 0, w, 0.03, '#bdf4ff');
	roof.add(frame.build(m.solid, false), panes.build(m.glass, false));
	return roof;
}
