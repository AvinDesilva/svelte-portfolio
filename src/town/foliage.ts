import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Vector3 } from 'three';
import { clamp, seeded, type Point } from './kit';

export type Rand = () => number;

/** From the shade inside a crown to the leaves in the light. */
export type Greens = [deep: string, mid: string, light: string, tip: string];
export const greens: Record<'jade' | 'moss' | 'lime' | 'sea' | 'olive', Greens> = {
	jade: ['#08553f', '#158f58', '#3fb96c', '#90d88b'],
	moss: ['#0f4d38', '#2c8a4e', '#5cb157', '#a6d168'],
	lime: ['#1a5c39', '#4c9d49', '#8cc256', '#cbe07c'],
	sea: ['#06504f', '#0f8270', '#2bab88', '#83dcb0'],
	olive: ['#2b4a2c', '#5b8038', '#93a84a', '#c9cb70']
};

const up = new Vector3(0, 1, 0);
const inks = new Map<string, Color>();
const ink = (color: string) => {
	let c = inks.get(color);
	if (!c) inks.set(color, (c = new Color(color)));
	return c;
};
export const mix = (a: string | Color, b: string | Color, k: number) =>
	(typeof a === 'string' ? ink(a) : a)
		.clone()
		.lerp(typeof b === 'string' ? ink(b) : b, clamp(k, 0, 1));
/** The green at `k`, from 0 in the shade to 1 in the light. */
export const shade = ([deep, mid, light, tip]: Greens, k: number) =>
	k < 0.4
		? mix(deep, mid, k / 0.4)
		: k < 0.8
			? mix(mid, light, (k - 0.4) / 0.4)
			: mix(light, tip, (k - 0.8) / 0.4);

/** The sizes Avin picked, compared with the plants as they were first drawn. */
export const SIZE = { plant: 1.15, leaf: 1.35, leaves: 1.2, wood: 1.15 };

/** How far the wind bends a plant at a height, from 0 to 1. */
export type Bend = (y: number) => number;
/** Stiff up to `from`, and then bending more and more until it reaches `most` at `to`. */
export const bending =
	(most: number, to: number, from = 0): Bend =>
	(y) =>
		clamp(most, 0, 1) * clamp((y - from) / (to - from), 0, 1.15) ** 1.6;

// Used again for every face, because the jungle has tens of thousands
const flat = new Vector3();
const edge = new Vector3();
/** The order of the corners, by the side that a face shows on: each way, and the same backwards. */
const ahead = [0, 1, 2];
const behind = [2, 1, 0];
const astern = [0, 2, 1];
const aback = [1, 2, 0];

/** Random numbers of its own for each plant, so a change to one never moves the others. */
export const own = (rand: Rand) => seeded(Math.floor(rand() * 2 ** 31));
/** A number between `a` and `b`. */
export const between = (rand: Rand, a: number, b: number) => a + rand() * (b - a);
/** The point `out` from the middle, in the direction `a`. */
export const around = (a: number, out: number, y: number) =>
	new Vector3(Math.sin(a) * out, y, Math.cos(a) * out);

interface Puff {
	leaves?: number;
	/** Length of a leaf, and its width for that length. */
	long?: number;
	wide?: number;
	/** Makes all of it lighter. */
	sun?: number;
	/** Colours of the blossom that covers its top. */
	bloom?: Greens;
}

/** The corners and faces of a ball, for the shady inside of a crown. */
const ball = (() => {
	const g = (1 + Math.sqrt(5)) / 2;
	const points = [
		[-1, g, 0],
		[1, g, 0],
		[-1, -g, 0],
		[1, -g, 0],
		[0, -1, g],
		[0, 1, g],
		[0, -1, -g],
		[0, 1, -g],
		[g, 0, -1],
		[g, 0, 1],
		[-g, 0, -1],
		[-g, 0, 1]
	].map((p) => new Vector3(...(p as Point)).normalize());
	const faces = [
		[0, 11, 5],
		[0, 5, 1],
		[0, 1, 7],
		[0, 7, 10],
		[0, 10, 11],
		[1, 5, 9],
		[5, 11, 4],
		[11, 10, 2],
		[10, 7, 6],
		[7, 1, 8],
		[3, 9, 4],
		[3, 4, 2],
		[3, 2, 6],
		[3, 6, 8],
		[3, 8, 9],
		[4, 9, 5],
		[2, 4, 11],
		[6, 2, 10],
		[8, 6, 7],
		[9, 8, 1]
	];
	return { points, faces };
})();

/**
 * One plant, grown as a single skin with a colour and a direction for each corner. That keeps wood
 * smooth where it bends, and lets a leaf be darker at its stem than at its tip.
 */
export class Growth {
	private pos: number[] = [];
	private norm: number[] = [];
	private col: number[] = [];
	private free: number[] = [];
	/** How freely the wind moves what is added next, from 0 to 1. The end of a leaf is a little freer than its stem. */
	private loose = 0;

	private corner(p: Vector3, n: Vector3, c: Color, free: number) {
		this.free.push(free);
		this.pos.push(p.x, p.y, p.z);
		this.norm.push(n.x, n.y, n.z);
		this.col.push(c.r, c.g, c.b);
	}

	/** A three-cornered face that shows on the side its directions point to, or on both sides. `free` is `loose` for each corner. */
	face(
		p: Vector3[],
		n: Vector3[],
		c: Color[],
		both = false,
		free = [this.loose, this.loose, this.loose]
	) {
		flat.subVectors(p[1], p[0]).cross(edge.subVectors(p[2], p[0]));
		const front = flat.dot(n[0]) + flat.dot(n[1]) + flat.dot(n[2]) >= 0;
		for (const i of front ? ahead : astern) this.corner(p[i], n[i], c[i], free[i]);
		if (both) for (const i of front ? behind : aback) this.corner(p[i], n[i], c[i], free[i]);
	}

	/** Wood, or anything else that is round and long. `radius` and `color` get how far along they are and the angle around. */
	tube(
		path: Vector3[],
		radius: (t: number, a: number) => number,
		color: (t: number, a: number) => Color,
		sides = 7,
		rings = 8
	) {
		const curve = new CatmullRomCurve3(path);
		curve.arcLengthDivisions = 40;
		const { normals, binormals } = curve.computeFrenetFrames(rings);
		const rows = Array.from({ length: rings + 1 }, (_, i) => {
			const t = i / rings;
			const mid = curve.getPointAt(t);
			return Array.from({ length: sides }, (_, k) => {
				const a = (k / sides) * Math.PI * 2;
				const n = normals[i]
					.clone()
					.multiplyScalar(Math.cos(a))
					.addScaledVector(binormals[i], Math.sin(a));
				return { p: mid.clone().addScaledVector(n, radius(t, a) * SIZE.wood), n, c: color(t, a) };
			});
		});
		for (let i = 0; i < rings; i++)
			for (let k = 0; k < sides; k++) {
				const q = [
					rows[i][k],
					rows[i][(k + 1) % sides],
					rows[i + 1][(k + 1) % sides],
					rows[i + 1][k]
				];
				for (const f of [
					[q[0], q[1], q[2]],
					[q[0], q[2], q[3]]
				])
					this.face(
						f.map((v) => v.p),
						f.map((v) => v.n),
						f.map((v) => v.c)
					);
			}
		return curve;
	}

	/** One small leaf from `p` along `way`, facing `n`, pointed or `round`. `light` is the direction it is lit as if it faced. */
	leaf(
		p: Vector3,
		way: Vector3,
		n: Vector3,
		long: number,
		wide: number,
		stem: Color,
		tip: Color,
		light = n,
		both = false,
		round = false
	) {
		const side = new Vector3().crossVectors(way, n).normalize();
		const end = p.clone().addScaledVector(way, long);
		// The halves hang a little lower than the rib between them.
		const edge = (s: number, t: number, w: number) =>
			p
				.clone()
				.addScaledVector(way, long * t)
				.addScaledVector(side, (s * wide * w) / 2)
				.addScaledVector(n, -wide * 0.16);
		const mid = stem.clone().lerp(tip, 0.55);
		const [f0, f1, f2, f3] = [0, 0.12, 0.25, 0.35].map((k) => Math.min(1, this.loose + k));
		for (const s of [-1, 1]) {
			const lit = light.clone().addScaledVector(side, s * 0.25);
			const far = edge(s, round ? 0.68 : 0.42, round ? 0.86 : 1);
			this.face([p, far, end], [lit, lit, lit], [stem, mid, tip], both, [f0, f2, f3]);
			if (round)
				this.face([p, edge(s, 0.3, 1), far], [lit, lit, lit], [stem, stem, mid], both, [
					f0,
					f1,
					f2
				]);
		}
	}

	/** A cloud of leaves: a shady lump inside, and leaves lying over each other like shingles on the outside. */
	puff(
		at: Vector3,
		size: Vector3,
		colors: Greens,
		rand: Rand,
		{ leaves = 56, long = 0.3, wide = 0.8, sun = 0, bloom }: Puff = {}
	) {
		leaves = Math.round(leaves * SIZE.leaves);
		long *= SIZE.leaf;
		this.loose = 0.25;
		const lumps = ball.points.map(() => between(rand, 0.52, 0.68));
		for (const f of ball.faces)
			this.face(
				f.map((i) => ball.points[i].clone().multiply(size).multiplyScalar(lumps[i]).add(at)),
				f.map((i) => ball.points[i]),
				f.map((i) =>
					shade(bloom && ball.points[i].y > 0.2 ? bloom : colors, 0.36 + ball.points[i].y * 0.2)
				)
			);
		const turn = rand() * 6;
		for (let i = 0; i < leaves; i++) {
			// Evenly spread from the top to well under the middle, because the rest is never seen
			const y = clamp(1 - ((i + 0.5) / leaves) * 1.62 + between(rand, -0.07, 0.07), -1, 0.97);
			const a = turn + i * 2.39996 + between(rand, -0.25, 0.25);
			const flat = Math.sqrt(1 - y * y);
			const out = new Vector3(Math.sin(a) * flat, y, Math.cos(a) * flat);
			const n = out.clone().divide(size).normalize();

			const fall = up.clone().multiplyScalar(-1).addScaledVector(n, n.y);
			fall.normalize();
			const aside = new Vector3().crossVectors(n, up).normalize();
			const way = fall
				.addScaledVector(n, between(rand, 0.08, 0.45))
				.addScaledVector(aside, between(rand, -0.7, 0.7))
				.normalize();
			const face = n.clone().addScaledVector(way, -n.dot(way)).normalize();
			const grown = long * between(rand, 0.75, 1.25);
			const hue = bloom && y + between(rand, -0.3, 0.3) > 0 ? bloom : colors;
			const k = 0.46 + y * 0.3 + between(rand, -0.17, 0.17) + sun;
			this.leaf(
				out
					.multiply(size)
					.multiplyScalar(between(rand, 0.78, 0.94))
					.add(at),
				way,
				face,
				grown,
				grown * wide,
				shade(hue, k - 0.24),
				shade(hue, k + 0.14),
				n.clone().multiplyScalar(0.8).addScaledVector(face, 0.3).addScaledVector(up, 0.25),
				false,
				true
			);
		}
	}

	/** The line of a leaf that rises from `from` at `lift` and then bends over by `droop`, both in radians. */
	private arch(
		from: Vector3,
		a: number,
		long: number,
		lift: number,
		droop: number,
		curl: number,
		n: number
	) {
		const line = [from.clone()];
		for (let i = 0; i < n; i++) {
			const t = (i + 0.5) / n;
			const rise = lift - droop * t ** 1.25;
			line.push(
				line[i]
					.clone()
					.add(around(a + curl * t, (Math.cos(rise) * long) / n, (Math.sin(rise) * long) / n))
			);
		}
		return line;
	}

	/** A leaf of many narrow fingers, as on a palm or a fern. */
	frond(
		from: Vector3,
		a: number,
		how: {
			long: number;
			lift: number;
			droop: number;
			wide: number;
			fingers: number;
			curl?: number;
			hang?: number;
			slim?: number;
		},
		colors: Greens,
		rand: Rand,
		sun = 0
	) {
		const { lift, droop, fingers, curl = 0, hang = 0.4, slim = 0.2 } = how;
		const [long, wide] = [how.long, how.wide].map((k) => k * SIZE.leaf);
		const line = this.arch(from, a, long, lift, droop, curl, fingers);
		const rib = shade(colors, 0.75 + sun);
		for (let i = 1; i <= fingers; i++) {
			const t = i / fingers;
			const p = line[i];
			const way = p
				.clone()
				.sub(line[i - 1])
				.normalize();
			const side = new Vector3().crossVectors(way, up).normalize();
			const top = new Vector3().crossVectors(side, way).normalize();
			const lit = top.clone().multiplyScalar(0.6).addScaledVector(up, 0.7);
			// The rib, thinner towards its end
			const thick = 0.022 * long * (1.15 - t);
			this.face(
				[
					line[i - 1].clone().addScaledVector(side, thick),
					line[i - 1].clone().addScaledVector(side, -thick),
					p
				],
				[lit, lit, lit],
				[rib, rib, rib],
				true,
				[(t - 1 / fingers) * 0.65, (t - 1 / fingers) * 0.65, t * 0.65]
			);
			this.loose = t * 0.65;
			if (t < 0.12) continue;
			const reach = wide * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)) ** 0.7;
			for (const s of [-1, 1]) {
				const long = reach * between(rand, 0.82, 1.12);
				const out = side
					.clone()
					.multiplyScalar(s)
					.addScaledVector(way, 0.45 + t * 0.6)
					.addScaledVector(top, -hang * between(rand, 0.6, 1.3))
					.normalize();
				const n = new Vector3().crossVectors(out, way).multiplyScalar(-s).normalize();
				if (n.dot(top) < 0) n.negate();
				const k = 0.34 + t * 0.3 + between(rand, -0.1, 0.1) + sun;
				this.leaf(
					p,
					out,
					n,
					long,
					long * slim,
					shade(colors, k),
					shade(colors, k + 0.26),
					lit,
					true
				);
			}
		}
		this.leaf(
			line[fingers],
			line[fingers]
				.clone()
				.sub(line[fingers - 1])
				.normalize(),
			up,
			wide * 0.5,
			wide * 0.16,
			rib,
			rib,
			up,
			true
		);
	}

	/** One broad leaf with a pale rib. `torn` is how deep the wind has split its edges, from 0 to 1. */
	blade(
		from: Vector3,
		a: number,
		how: {
			long: number;
			lift: number;
			droop: number;
			wide: number;
			parts?: number;
			torn?: number;
			curl?: number;
			heart?: boolean;
			stalk?: number;
		},
		colors: Greens,
		rand: Rand,
		sun = 0
	) {
		const [long, wide] = [how.long, how.wide].map((k) => k * SIZE.leaf);
		const { lift, droop, parts = 6, torn = 0, curl = 0, heart = false, stalk = 0 } = how;
		const line = this.arch(from, a, long, lift, droop, curl, parts);
		const first = Math.round(stalk * parts);
		const rib = shade(colors, 0.95 + sun);
		for (let i = 0; i < parts; i++) {
			const way = line[i + 1].clone().sub(line[i]).normalize();
			const side = new Vector3().crossVectors(way, up).normalize();
			const top = new Vector3().crossVectors(side, way).normalize();
			const lit = top.clone().multiplyScalar(0.7).addScaledVector(up, 0.55);
			if (i < first) {
				const [g0, g1] = [i / parts, (i + 1) / parts].map((k) => k * 0.8);
				const w = 0.018 + 0.02 * long;
				const [p, q] = [line[i], line[i + 1]];
				const c = [
					p.clone().addScaledVector(side, w),
					p.clone().addScaledVector(side, -w),
					q.clone().addScaledVector(side, -w),
					q.clone().addScaledVector(side, w)
				];
				this.face([c[0], c[1], c[2]], [lit, lit, lit], [rib, rib, rib], true, [g0, g0, g1]);
				this.face([c[0], c[2], c[3]], [lit, lit, lit], [rib, rib, rib], true, [g0, g1, g1]);
				continue;
			}
			// The end of the leaf moves most, and its edges a little more than its rib.
			const [f0, f1] = [i / parts, (i + 1) / parts].map((k) => k * 0.8);
			const [c0, c1] = [i, i + 1].map((k) => shade(colors, 0.36 + (k / parts) * 0.3 + sun));
			const [t0, t1] = [i, i + 1].map((k) => (k - first) / (parts - first));
			const span = (t: number) =>
				(wide / 2) *
				(heart
					? Math.sqrt(1 - t) * (0.72 + 0.5 * Math.sin(Math.min(1, t * 2.4) * Math.PI)) +
						(t < 0.01 ? 0.1 : 0)
					: Math.sin(Math.PI * (0.1 + t * 0.9)) ** 0.6);
			for (const s of [-1, 1]) {
				const edge = (t: number, k: number, back: number) =>
					line[k]
						.clone()
						.addScaledVector(side, s * span(t))
						.addScaledVector(top, span(t) * (heart ? -0.12 : 0.22))
						.addScaledVector(way, back);
				const slit = torn && rand() < torn ? (long / parts) * between(rand, 0.2, 0.5) : 0;
				const e0 = edge(t0, i, heart && t0 < 0.01 ? -wide * 0.24 : 0);
				const e1 = edge(t1, i + 1, -slit).addScaledVector(up, -slit * 0.6);

				const l = lit.clone().addScaledVector(side, -s * 0.22);
				this.face([line[i], e0, e1], [lit, l, l], [rib, c0, c1], true, [f0, f0 + 0.1, f1 + 0.2]);
				this.face([line[i], e1, line[i + 1]], [lit, l, lit], [rib, c1, rib], true, [
					f0,
					f1 + 0.2,
					f1
				]);
			}
		}
	}

	get faces() {
		return this.pos.length / 9;
	}

	/** The finished shape. Its colours are its own, so give `Batch.add` none. `bend` tells how far the wind bends it at each height. */
	done(bend: Bend = () => 0) {
		const g = new BufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
		g.setAttribute('normal', new BufferAttribute(new Float32Array(this.norm), 3));
		g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
		const sway = new Float32Array(this.free.length * 2);
		for (let i = 0; i < this.free.length; i++) {
			sway[i * 2] = bend(this.pos[i * 3 + 1]);
			sway[i * 2 + 1] = this.free[i];
		}
		g.setAttribute('sway', new BufferAttribute(sway, 2));
		return g;
	}
}
