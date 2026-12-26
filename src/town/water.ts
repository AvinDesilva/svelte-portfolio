import { BufferAttribute, BufferGeometry, Vector3, type Object3D } from 'three';
import type { Troop } from './crowd';
import { clamp, ink, type Batch } from './kit';

/** One stream of falling water. It leaves the edge at `from` and falls faster and faster, as water does. */
export interface Fall {
	from: Vector3;
	/** Which way it flows over the edge. Unturned, that is towards +z. */
	turn: number;
	/** How far down it falls. */
	drop: number;
	/** How far it is carried out while it falls the first 1. */
	out: number;
	/** Half its width at the edge and at its foot, and half its thickness. */
	wide: [top: number, foot: number];
	thick: number;
	/** How far back over the ground it begins. */
	lead: number;
}

/** The deepest fall there can be is this squared. `looks.ts` needs it to tell how far a drop has come. */
export const LONGEST = 3;
/** How much of the way, measured as in `reach`, water falls in a second. */
const SPEED = 1.7;

/** How long water has fallen when it reaches the foot. It is `reach` squared lower by then. */
const reach = (f: Fall) => Math.sqrt(f.drop);
const half = (f: Fall, k: number) =>
	f.wide[0] + (f.wide[1] - f.wide[0]) * clamp(k / reach(f), 0, 1);

/**
 * Adds a stream to the water of an island. It is round, so it looks like water from every side.
 *
 * The material has no use for normals, so they carry what makes it flow: which strand of the stream a corner
 * is on, and how long water has fallen when it gets there.
 */
export function pour(b: Batch, f: Fall) {
	const sides = 14;
	const rows = 26;
	const starts = 5;
	const corner = (row: number, side: number) => {
		const a = (side / sides) * Math.PI * 2;
		// The first rows lie on the ground and open up into a rounded tongue.
		const lying = Math.min(0, row / starts - 1);
		const k = Math.max(0, ((row - starts) / (rows - starts)) * reach(f));
		const w = half(f, k) * Math.sqrt(1 - 0.9 * lying ** 2);
		const thick = f.thick * Math.min(1, 0.2 + 0.3 * (1 + lying) + k);
		// Straight up where it still lies flat, and outwards where it falls
		const steep = Math.atan2(2 * k, f.out);
		const lift = Math.cos(a) * thick;
		return {
			at: [
				Math.sin(a) * w,
				-(k ** 2) + lift * Math.cos(steep),
				k * f.out + lying * f.lead + lift * Math.sin(steep)
			],
			flow: [Math.sin(a), (k + lying * 0.3) / LONGEST, Math.cos(a)]
		};
	};
	const at: number[] = [];
	const flow: number[] = [];
	for (let row = 0; row < rows; row++)
		for (let side = 0; side < sides; side++)
			for (const [r, s] of [
				[1, 0],
				[1, 1],
				[0, 1],
				[1, 0],
				[0, 1],
				[0, 0]
			]) {
				const c = corner(row + r, side + s);
				at.push(...c.at);
				flow.push(...c.flow);
			}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
	g.setAttribute('normal', new BufferAttribute(new Float32Array(flow), 3));
	b.at(f.from.x, f.from.y, f.from.z, f.turn, () =>
		b.add(g, '#17b2d6', 0, 0, 0, undefined, undefined, '#1779a4')
	);
}

/** Drops that jump off a stream, and foam that boils up at its foot. One that ends in the clouds needs no foam. */
export function spray(crew: Troop, f: Fall, drops: number, puffs: number, size: number) {
	const part = (node: Object3D, i: number) => ({ node, i, by: (i * 0.618) % 1 });
	const flying = Array.from({ length: drops }, (_, i) =>
		part(crew.loose('spark', i % 3 ? ink.white : '#7fe3f5', [0.06, 0.16, 0.06]), i)
	);
	const foam = Array.from({ length: puffs }, (_, i) =>
		part(crew.loose('bead', i % 3 ? '#ffffff' : '#a5ecf8'), i)
	);
	const [sin, cos] = [Math.sin(f.turn), Math.cos(f.turn)];
	/** Puts it `x` aside of the stream, `y` above its edge and `z` out from it. */
	const put = (node: Object3D, x: number, y: number, z: number) =>
		node.position.set(f.from.x + x * cos + z * sin, f.from.y + y, f.from.z + z * cos - x * sin);
	const end = reach(f);
	const foot = f.wide[1];

	return (t: number, lit: number) => {
		for (const { node, i, by } of flying) {
			const k = ((t * SPEED * 0.8) / end + by) % 1;
			const fallen = k * end;
			const side = ((i * 0.755) % 1) * 2 - 1;
			// Off the edge, up a little and out to the sides, then down
			put(
				node,
				side * (half(f, fallen) + fallen * 0.16),
				0.05 + fallen * 0.7 - fallen ** 2 * 1.1,
				f.thick + fallen * (f.out + 0.12 + by * 0.2)
			);
			node.scale.setScalar(lit * size * clamp(Math.min(k * 8, (0.75 - k) * 3), 0, 1) + 0.0001);
		}
		for (const { node, i, by } of foam) {
			const k = (t * 0.75 + by) % 1;
			const a = i * 4.7;
			const far = 0.2 + k * 1.25;
			put(
				node,
				Math.cos(a) * foot * far,
				-f.drop + Math.sin(k * Math.PI * 0.8) * foot * 0.6,
				end * f.out + Math.sin(a) * foot * far
			);
			node.scale.setScalar(
				lit * foot * (0.3 + by * 0.25) * Math.sin(Math.PI * Math.sqrt(k)) + 0.0001
			);
		}
	};
}
