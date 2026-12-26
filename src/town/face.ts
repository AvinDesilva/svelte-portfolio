import { BufferAttribute, BufferGeometry, Euler, Vector3 } from 'three';

type Three = [number, number, number];

/** The furry skull of a monkey: its middle and its size, seen from the neck. */
export const SKULL: { at: Three; size: Three } = { at: [0, 0.27, -0.02], size: [0.33, 0.31, 0.3] };

/** The soft lumps that a face is modelled from. They melt together into one skin. */
const lumps: [Three, Three][] = [
	[SKULL.at, [0.338, 0.318, 0.308]],
	// Around the eyes
	[
		[-0.115, 0.31, 0.15],
		[0.16, 0.18, 0.13]
	],
	[
		[0.115, 0.31, 0.15],
		[0.16, 0.18, 0.13]
	],
	// Cheeks and chin
	[
		[0, 0.17, 0.12],
		[0.27, 0.16, 0.17]
	],
	[
		[0, 0.06, 0.17],
		[0.17, 0.09, 0.12]
	]
];
/** How softly the lumps run into each other. */
const MELT = 0.02;
/** Everything is seen from this point inside the head. */
const MIDDLE = new Vector3(0, 0.2, 0);

/** About how far a point is from the skin, below zero inside it. */
function depth(p: Vector3) {
	let sum = 0;
	for (const [at, size] of lumps) {
		const [x, y, z] = [p.x - at[0], p.y - at[1], p.z - at[2]];
		const a = Math.hypot(x / size[0], y / size[1], z / size[2]);
		const b = Math.hypot(x / size[0] ** 2, y / size[1] ** 2, z / size[2] ** 2);
		sum += Math.exp(-((a * (a - 1)) / Math.max(b, 1e-6)) / MELT);
	}
	return -MELT * Math.log(sum);
}

/** Where a line from `from` along `way` leaves the skin. */
function leave(from: Vector3, way: Vector3) {
	let [low, high] = [0, 0.9];
	const p = new Vector3();
	for (let i = 0; i < 22; i++) {
		const mid = (low + high) / 2;
		if (depth(p.copy(from).addScaledVector(way, mid)) < 0) low = mid;
		else high = mid;
	}
	return from.clone().addScaledVector(way, low);
}

function normal(p: Vector3) {
	const e = 0.004;
	const slope = (x: number, y: number, z: number) =>
		depth(new Vector3(p.x + x, p.y + y, p.z + z)) - depth(new Vector3(p.x - x, p.y - y, p.z - z));
	return new Vector3(slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)).normalize();
}

/** The spot on the skin at `x` and `y`, `out` in front of it, and the turn that lays something flat on it there. */
export function onFace(x: number, y: number, out = 0): { at: Three; turn: Three } {
	const p = leave(new Vector3(x, y, 0), new Vector3(0, 0, 1));
	const n = normal(p);
	p.addScaledVector(n, out);
	return { at: [p.x, p.y, p.z], turn: [Math.atan2(-n.y, n.z), Math.asin(n.x), 0] };
}

/** The whole face as one smooth skin, heart-shaped, with its edge tucked into the fur. */
export function faceShape() {
	const around = 44;
	const rings = 18;
	const pos: number[] = [];
	const norm: number[] = [];
	const index: number[] = [];
	for (let r = 0; r <= rings; r++)
		for (let i = 0; i < around; i++) {
			const a = (i / around) * Math.PI * 2;
			// `a` starts at the top, where the fur dips down between the eyes.
			const top = Math.min(a, Math.PI * 2 - a);
			const widest = 1.24 - 0.4 * Math.exp(-top / 0.3);
			const edge = r === rings;
			const out = widest * Math.min(1, r / (rings - 1));
			const way = new Vector3(
				Math.sin(a) * Math.sin(out),
				Math.cos(a) * Math.sin(out),
				Math.cos(out)
			);
			const p = leave(MIDDLE, way);
			const n = normal(p);
			if (edge) p.addScaledVector(way, -0.05);
			pos.push(p.x, p.y, p.z);
			norm.push(n.x, n.y, n.z);
			if (r) {
				const j = (i + 1) % around;
				const [q, s] = [(r - 1) * around, r * around];
				index.push(q + i, s + j, s + i, q + i, q + j, s + j);
			}
		}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.setAttribute('normal', new BufferAttribute(new Float32Array(norm), 3));
	g.setIndex(index);
	return g;
}

/** Where the mouth hangs from, and how far it leans back to lie along the chin. */
export const MOUTH = (() => {
	const top = onFace(0, 0.15).at;
	const low = onFace(0, 0.03).at;
	return { at: top, tilt: Math.atan2(top[2] - low[2], top[1] - low[1]) };
})();
const WIDE = 0.145;
const HIGH = 0.115;

/**
 * An open smile that bends around the face, seen from `MOUTH`, the tongue in it, or the line that is left
 * when it is shut. It is even from top to
 * bottom, so it can be squeezed shut without sinking into the skin.
 */
export function mouthShape(part: 'mouth' | 'tongue' | 'smile' = 'mouth') {
	const tongue = part === 'tongue';
	const turn = new Euler(MOUTH.tilt, 0, 0);
	const way = new Vector3(0, 0, 1).applyEuler(turn);
	const skin = (x: number, y: number) =>
		leave(new Vector3(x, y, -0.2).applyEuler(turn).add(new Vector3(...MOUTH.at)), way)
			.sub(new Vector3(...MOUTH.at))
			.dot(way);
	const across = 16;
	const out = tongue ? 0.008 : part === 'smile' ? 0.005 : 0.004;
	const wide = tongue ? WIDE * 0.62 : WIDE;
	const pos: number[] = [];
	const index: number[] = [];
	for (let i = 0; i <= across; i++) {
		// Closer together towards the corners, where the outline turns
		const x = -Math.cos((i / across) * Math.PI) * wide;
		const corners = 0.035 * (x / WIDE) ** 2;
		const round = Math.sqrt(Math.max(0, 1 - (x / WIDE) ** 2));
		const low = corners - (part === 'smile' ? 0.004 + 0.008 * round : HIGH * round);
		const top = tongue ? low + 0.045 * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) : corners;
		const z = Math.max(
			...(part === 'smile' ? [corners] : [0, -0.25, -0.5, -0.75, -1].map((k) => HIGH * k)).map(
				(y) => skin(x, y)
			)
		);
		pos.push(x, top, z + out, x, low, z + out);
		if (i) {
			const j = i * 2;
			index.push(j - 2, j - 1, j, j, j - 1, j + 1);
		}
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
}
