import { BufferAttribute, BufferGeometry } from 'three';

export const PEEL = '#f7cf3d';
export const ENDS = '#5c4a1e';

/** How far the middle of a banana is from the point it curves around, and how far each end is turned. */
const [CURVE, TURN] = [1.15, 0.85];
const SIDES = 6;

type Ring = [along: number, thick: number];

/** How thick it is along its length: 0 is where the stalk starts, and 1 the other end. */
const peel: Ring[] = [
	[0, 0.075],
	[0.07, 0.13],
	[0.17, 0.205],
	[0.32, 0.25],
	[0.52, 0.26],
	[0.72, 0.235],
	[0.87, 0.17],
	[0.96, 0.1],
	[1, 0.07]
];
const stalk: Ring[] = [
	[-0.2, 0],
	[-0.2, 0.085],
	[-0.12, 0.062],
	[0.01, 0.08]
];
const tip: Ring[] = [
	[0.985, 0.085],
	[1.035, 0.06],
	[1.035, 0]
];

function loft(parts: Ring[][]) {
	const at: number[] = [];
	const index: number[] = [];
	for (const rings of parts) {
		const first = at.length / 3;
		for (const [along, thick] of rings) {
			// The stalk goes on straighter than the fruit
			const a = (Math.max(along, -0.05) * 2 - 1) * TURN;
			const on = Math.min(0, along + 0.05) * 2 * TURN * CURVE;
			for (let s = 0; s < SIDES; s++) {
				const b = (s / SIDES) * Math.PI * 2;
				const r = CURVE + Math.cos(b) * thick;
				at.push(
					Math.sin(a) * r + Math.cos(a) * on,
					CURVE - Math.cos(a) * r + Math.sin(a) * on,
					Math.sin(b) * thick
				);
			}
		}
		for (let i = 0; i < rings.length - 1; i++)
			for (let s = 0; s < SIDES; s++) {
				const [p, q] = [first + i * SIDES + s, first + i * SIDES + ((s + 1) % SIDES)];
				index.push(p, q, p + SIDES, q, q + SIDES, p + SIDES);
			}
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
}

/**
 * One banana, lying on its back: about 2 long, with its middle at 0, both ends up and the stalk at -x.
 * The peel and the dark ends are two shapes, because each shape has one colour.
 */
export const bananaShape = (part: 'peel' | 'ends') => loft(part === 'peel' ? [peel] : [stalk, tip]);
