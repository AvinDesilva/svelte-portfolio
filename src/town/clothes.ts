import {
	BufferAttribute,
	BufferGeometry,
	CatmullRomCurve3,
	LatheGeometry,
	TubeGeometry,
	Vector2,
	Vector3
} from 'three';

/** How wide something round is at each height, listed from the top down. */
type Outline = [wide: number, high: number][];
export const lathe = (sides: number, outline: Outline) =>
	new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)).reverse(), sides);

const collar: Outline = [
	[0.13, 0.33],
	[0.165, 0.35],
	[0.19, 0.325],
	[0.178, 0.3]
];
const chest: Outline = [
	[0.226, 0.262],
	[0.262, 0.12],
	[0.3, -0.03],
	[0.322, -0.085]
];

/** A shirt with a collar and a loose hem. */
export const shirt = () => lathe(22, [...collar, ...chest, [0.3, -0.095], [0.27, -0.05]]);

/** A short sleeve, wide and open at the end, so the arm comes out of it. */
export const sleeve = () =>
	lathe(12, [
		[0, 0.075],
		[0.05, 0.06],
		[0.076, 0.01],
		[0.086, -0.1],
		[0.108, -0.23],
		[0.096, -0.24],
		[0.066, -0.17]
	]);

/** The seat of dungarees, all around and just outside the shirt. */
export const waist = () =>
	lathe(22, [
		[0.25, 0.118],
		[0.268, 0.122],
		[0.28, 0.108],
		[0.297, 0.03],
		[0.32, -0.05],
		[0.334, -0.095],
		[0.322, -0.115],
		[0.27, -0.11]
	]);

/** How far the chest is from the middle at this height. */
function around(y: number) {
	for (let i = 1; i < chest.length; i++) {
		const [[w0, y0], [w1, y1]] = [chest[i - 1], chest[i]];
		if (y >= y1) return w0 + ((w1 - w0) * (y0 - Math.min(y, y0))) / (y0 - y1);
	}
	return chest[chest.length - 1][0];
}
/** A point `out` in front of the shirt, or behind it. */
const onShirt = (x: number, y: number, out: number, back = false) =>
	new Vector3(x, y, Math.sqrt((around(y) + out) ** 2 - x * x) * (back ? -1 : 1));

/** Top and half the width of the front of dungarees. */
const [TOP, HALF] = [0.235, 0.128];

/** The front of dungarees: it lies on the chest, has round corners, and its edges turn in to the shirt. */
function front() {
	const [across, up] = [10, 7];
	const at: number[] = [];
	const index: number[] = [];
	for (let j = 0; j <= up + 1; j++)
		for (let i = -1; i <= across + 1; i++) {
			const v = Math.min(1, j / up);
			const u = Math.max(-1, Math.min(1, (i / across) * 2 - 1));
			// The top bends down towards its corners
			const y = 0.07 + (TOP - 0.07 - 0.045 * Math.abs(u) ** 5) * v;
			const edge = i < 0 || i > across || j > up;
			const p = onShirt(u * HALF * (1 - 0.1 * v), y, edge ? -0.012 : 0.017);
			at.push(p.x, p.y, p.z);
		}
	const row = across + 3;
	for (let j = 0; j <= up; j++)
		for (let i = 0; i < row - 1; i++) {
			const p = j * row + i;
			index.push(p, p + 1, p + row, p + 1, p + row + 1, p + row);
		}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
}

/** Where the straps are buttoned to the front. */
export const BUTTON = onShirt(0.088, TOP - 0.032, 0.02);

/** A soft strap from the front, over the shoulder beside the collar, and down the back. */
const strap = (s: number) =>
	new TubeGeometry(
		new CatmullRomCurve3(
			[
				onShirt(0.088, TOP - 0.045, 0.004),
				onShirt(0.105, 0.258, 0.004),
				new Vector3(0.145, 0.325, 0.09),
				new Vector3(0.16, 0.345, 0),
				new Vector3(0.14, 0.32, -0.1),
				onShirt(0.1, 0.25, 0.004, true),
				onShirt(0.07, 0.17, 0.004, true),
				onShirt(0.05, 0.09, 0.004, true)
			].map((p) => p.setX(p.x * s))
		),
		18,
		0.027,
		6
	);

/** The front and both straps in one shape. */
export function bib() {
	const parts = [front(), strap(-1), strap(1)];
	const join = (name: 'position' | 'normal') =>
		new BufferAttribute(new Float32Array(parts.flatMap((p) => [...p.attributes[name].array])), 3);
	const g = new BufferGeometry();
	g.setAttribute('position', join('position'));
	g.setAttribute('normal', join('normal'));
	let from = 0;
	const index: number[] = [];
	for (const p of parts) {
		for (const i of p.index!.array) index.push(i + from);
		from += p.attributes.position.count;
	}
	g.setIndex(index);
	return g;
}
