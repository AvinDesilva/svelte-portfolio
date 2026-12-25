import { BoxGeometry, Group, Vector3 } from 'three';
import { Batch, ink } from './kit';
import type { Materials } from './index';

export const WALL = 3.2;
export const FLOOR = 0.18;
/** Half the building's width and depth. */
export const HALF_W = 5;
export const HALF_D = 4;

interface Shell {
	at: Vector3;
	floor: string;
	plank: string;
	trim: string;
	/** Which front wall holds the door, and where along it the door is. */
	door: ['x' | 'z', number];
}

const DOOR = 1.5;

/** Floor, two solid back walls, and two low front walls with glass above, so you can always see in. */
export function shell(b: Batch, glass: Batch, s: Shell) {
	b.box(HALF_W * 2 + 0.3, FLOOR, HALF_D * 2 + 0.3, ink.wallShade, 0, 0, 0);
	b.box(HALF_W * 2, 0.02, HALF_D * 2, s.floor, 0, FLOOR - 0.01, 0);
	for (let i = 0; i < 10; i++)
		b.box(HALF_W * 2 - 0.1, 0.012, 0.03, s.plank, 0, FLOOR + 0.005, -3.6 + i * 0.8);

	b.box(HALF_W * 2 + 0.2, WALL, 0.2, ink.wall, 0, FLOOR, -HALF_D);
	b.box(0.2, WALL, HALF_D * 2 + 0.2, ink.wall, -HALF_W, FLOOR, 0);
	b.box(HALF_W * 2 + 0.24, 0.12, 0.26, s.trim, 0, FLOOR + WALL, -HALF_D);
	b.box(0.26, 0.12, HALF_D * 2 + 0.24, s.trim, -HALF_W, FLOOR + WALL, 0);

	const front = (axis: 'x' | 'z') => {
		const half = axis === 'z' ? HALF_W : HALF_D;
		const at = axis === 'z' ? HALF_D : HALF_W;
		const put = (
			batch: Batch,
			along: number,
			len: number,
			y: number,
			h: number,
			thick: number,
			color: string
		) =>
			axis === 'z'
				? batch.box(len, h, thick, color, along, y, at)
				: batch.box(thick, h, len, color, at, y, along);
		const runs: [number, number][] =
			s.door[0] === axis
				? [
						[-half, s.door[1] - DOOR / 2],
						[s.door[1] + DOOR / 2, half]
					]
				: [[-half, half]];
		for (const [from, to] of runs) {
			const len = to - from;
			put(b, (from + to) / 2, len + 0.1, FLOOR, 0.6, 0.18, ink.wall);
			put(b, (from + to) / 2, len + 0.1, FLOOR + 0.6, 0.06, 0.24, s.trim);
			put(glass, (from + to) / 2, len, FLOOR + 0.66, WALL - 0.66, 0.04, '#e4fbfa');
			const posts = Math.max(1, Math.round(len / 2));
			for (let i = 0; i <= posts; i++)
				put(b, from + (len * i) / posts, 0.09, FLOOR, WALL, 0.09, ink.wall);
		}
		put(b, 0, half * 2 + 0.2, FLOOR + WALL, 0.12, 0.16, s.trim);
	};
	front('x');
	front('z');
}

/** A flat glass roof that slides back over the wall, like a toolbox drawer. */
export function slidingRoof(m: Materials) {
	const roof = new Group();
	const frame = new Batch();
	const panes = new Batch();
	const w = HALF_W * 2;
	const d = HALF_D * 2;
	for (let i = 0; i <= 4; i++) frame.box(0.08, 0.1, d, ink.wall, -w / 2 + (w * i) / 4, 0, 0);
	for (let i = 0; i <= 2; i++) frame.box(w, 0.1, 0.08, ink.wall, 0, 0, -d / 2 + (d * i) / 2);
	panes.box(w, 0.03, d, '#e4fbfa', 0, 0.03, 0);
	roof.add(frame.build(m.solid), panes.build(m.glass, false));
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
	for (let i = 0; i <= 5; i++)
		frame.add(beam(0.08, 0.08, slope), ink.wall, -w / 2 + (w * i) / 5, rise / 2, mid, [
			angle,
			0,
			0
		]);
	for (const k of [0, 0.5, 1])
		frame.box(
			w + 0.1,
			0.1,
			0.1,
			k === 1 ? ink.navy : ink.wall,
			0,
			rise * k - 0.05,
			-side * HALF_D * k
		);
	panes.add(beam(w, 0.03, slope), '#e4fbfa', 0, rise / 2, mid, [angle, 0, 0]);
	roof.add(frame.build(m.solid), panes.build(m.glass, false));
	return roof;
}

const beam = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
