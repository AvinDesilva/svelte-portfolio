import { BufferAttribute, BufferGeometry } from 'three';
import { Batch, ink } from './kit';

const leaves = new Map<string, BufferGeometry>();

/**
 * One arching leaf that starts at the origin and grows along +z.
 * `cuts` splits the edge into separate fingers, as on a palm or a fern.
 */
function leaf(length: number, width: number, rise: number, droop: number, cuts: boolean) {
	const key = [length, width, rise, droop, cuts].join();
	const known = leaves.get(key);
	if (known) return known;
	const n = cuts ? 7 : 6;
	const pos: number[] = [];
	const spine = (t: number) => [0, rise * t - droop * t * t, length * t * (1 - 0.18 * t)];
	const wide = (t: number) => width * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.8;
	const both = (a: number[], b: number[], c: number[]) =>
		pos.push(...a, ...b, ...c, ...a, ...c, ...b);
	for (let i = 0; i < n; i++) {
		const t0 = i / n;
		const t1 = (i + 1) / n;
		const a = spine(t0);
		const b = spine(t1);
		for (const s of [-1, 1]) {
			if (cuts) {
				const tip = spine(Math.min(1, t1 + 0.1));
				const w = wide((t0 + t1) / 2);
				both(a, b, [s * w, tip[1] - w * 0.45, tip[2]]);
			} else {
				const out = (p: number[], t: number) => [s * wide(t), p[1] - wide(t) * 0.35, p[2]];
				both(a, b, out(b, t1));
				both(a, out(b, t1), out(a, t0));
			}
		}
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.computeVertexNormals();
	// Leaves are lit as if they faced the sky, which keeps both sides bright.
	const nrm = g.attributes.normal;
	for (let i = 0; i < nrm.count; i++)
		nrm.setXYZ(i, nrm.getX(i) * 0.5, Math.abs(nrm.getY(i)) + 0.25, nrm.getZ(i) * 0.5);
	leaves.set(key, g);
	return g;
}

type Rand = () => number;

/** A coconut palm with a leaning trunk. Returns where its crown is. */
export function palm(b: Batch, x: number, z: number, h: number, rand: Rand, y = 0) {
	const lean = rand() * Math.PI * 2;
	const bend = 0.35 + rand() * 0.5;
	const at = (t: number) => [x + Math.sin(lean) * bend * t * t, z + Math.cos(lean) * bend * t * t];
	const parts = 7;
	for (let i = 0; i < parts; i++) {
		const [px, pz] = at((i + 0.5) / parts);
		const r = 0.17 - i * 0.012;
		b.cyl(
			r * 0.82,
			r,
			h / parts + 0.03,
			i % 2 ? ink.bark : '#6b553c',
			px,
			y + (h * i) / parts,
			pz,
			7
		);
	}
	const [cx, cz] = at(1);
	for (let i = 0; i < 9; i++) {
		const color = i % 3 === 0 ? ink.leafLight : i % 3 === 1 ? ink.leaf : ink.leafDark;
		b.add(leaf(1.9, 0.42, 0.75, 1.5, true), color, cx, y + h, cz, [
			0,
			(i / 9) * Math.PI * 2 + rand() * 0.3,
			0
		]);
	}
	for (let i = 0; i < 3; i++)
		b.ball(
			0.12,
			i ? '#7a5230' : ink.fruit,
			cx + Math.sin(i * 2.1) * 0.17,
			y + h - 0.12,
			cz + Math.cos(i * 2.1) * 0.17,
			1
		);
	return [cx, y + h, cz];
}

/** A broad tree whose crown is a pile of rounded clumps. */
export function canopy(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	b.cyl(0.13 * s, 0.24 * s, 1.5 * s, ink.bark, x, y, z, 8, undefined, ink.barkDark);
	for (let i = 0; i < 4; i++) {
		const a = i * 1.57 + 0.4;
		b.box(
			0.09 * s,
			0.4 * s,
			0.34 * s,
			ink.barkDark,
			x + Math.sin(a) * 0.24 * s,
			y,
			z + Math.cos(a) * 0.24 * s,
			[0, a, 0]
		);
	}
	const clump = (dx: number, dy: number, dz: number, r: number, c: string) =>
		b.ball(r * s, c, x + dx * s, y + dy * s, z + dz * s, 2, ink.leafDark);
	const turn = rand() * 6;
	for (let i = 0; i < 6; i++) {
		const a = turn + (i / 6) * Math.PI * 2;
		clump(
			Math.sin(a) * 0.68,
			1.6 + (i % 2) * 0.2,
			Math.cos(a) * 0.68,
			0.5 + rand() * 0.12,
			i % 2 ? ink.leaf : '#0b8f74'
		);
	}
	for (let i = 0; i < 3; i++) {
		const a = turn + i * 2.1 + 0.5;
		clump(Math.sin(a) * 0.34, 2.15, Math.cos(a) * 0.34, 0.48, ink.leafLight);
	}
	clump(0, 2.6, 0, 0.36, ink.leafLight);
}

/**
 * The biggest tree on an island, with a deck and a ladder in its trunk and one long bough
 * that reaches from the trunk to `bough`, for monkeys to hang from.
 */
export function greatTree(
	b: Batch,
	x: number,
	z: number,
	bough: [number, number, number],
	rand: Rand
) {
	let [px, pz] = [x, z];
	let r = 0.5;
	for (let i = 0; i < 5; i++) {
		const nx = px + (rand() - 0.5) * 0.3;
		const nz = pz + (rand() - 0.5) * 0.3;
		b.rod(
			[px, i * 1.05 - 0.05, pz],
			[nx, i * 1.05 + 1.08, nz],
			r,
			i % 2 ? '#6b553c' : ink.bark,
			9,
			r * 0.86
		);
		[px, pz, r] = [nx, nz, r * 0.86];
	}
	for (let i = 0; i < 6; i++) {
		const a = i * 1.05 + 0.3;
		b.rod(
			[x + Math.sin(a) * 0.3, 0.75, z + Math.cos(a) * 0.3],
			[x + Math.sin(a) * 1.05, -0.05, z + Math.cos(a) * 1.05],
			0.16,
			ink.barkDark,
			5,
			0.09
		);
	}
	const mid: [number, number, number] = [(x + bough[0]) / 2, bough[1] + 0.15, (z + bough[2]) / 2];
	b.rod([x, bough[1] - 0.7, z], mid, 0.2, ink.bark, 7, 0.14);
	b.rod(mid, bough, 0.14, ink.bark, 7, 0.09);
	b.ball(0.42, ink.leaf, bough[0], bough[1] + 0.32, bough[2], 1, ink.leafDark);
	for (const t of [0.45, 0.8])
		vine(b, x + (bough[0] - x) * t, bough[1], z + (bough[2] - z) * t, 0.8 + rand() * 0.7);
	const crown = (dx: number, y: number, dz: number, size: number, c: string) =>
		b.ball(size, c, px + dx, y, pz + dz, 2, ink.leafDark);
	for (let i = 0; i < 8; i++) {
		const a = i * 0.785;
		const out = 1.35 + rand() * 0.25;
		const y = 5.3 + (i % 2) * 0.35;
		b.rod(
			[px, 4.7, pz],
			[px + Math.sin(a) * out, y, pz + Math.cos(a) * out],
			0.12,
			ink.bark,
			5,
			0.06
		);
		crown(
			Math.sin(a) * out,
			y,
			Math.cos(a) * out,
			0.78 + rand() * 0.16,
			i % 2 ? ink.leaf : '#0b8f74'
		);
		if (i % 2)
			vine(
				b,
				px + Math.sin(a) * (out + 0.4),
				y - 0.4,
				pz + Math.cos(a) * (out + 0.4),
				0.7 + rand()
			);
	}
	for (let i = 0; i < 4; i++) {
		const a = i * 1.57 + 0.4;
		crown(Math.sin(a) * 0.7, 6.15, Math.cos(a) * 0.7, 0.74, ink.leafLight);
	}
	crown(0, 6.6, 0, 0.7, ink.leafLight);
	// Deck, railing and ladder
	b.cyl(1.15, 1.15, 0.1, ink.woodTop, x, 2.6, z, 10);
	b.cyl(1.2, 1.2, 0.05, ink.woodDark, x, 2.56, z, 10);
	for (let i = 0; i < 8; i++) {
		const a = i * 0.785 + 0.39;
		b.cyl(0.035, 0.035, 0.5, ink.bamboo, x + Math.sin(a) * 1.08, 2.7, z + Math.cos(a) * 1.08, 6);
	}
	for (const s of [-0.17, 0.17]) b.box(0.05, 2.7, 0.05, ink.bamboo, x + s, 0, z + 1.2);
	for (let i = 0; i < 8; i++) b.box(0.36, 0.045, 0.05, ink.sandLight, x, 0.25 + i * 0.31, z + 1.2);
}

/** Vines hanging straight down, with a leaf every so often. */
export function vine(b: Batch, x: number, y: number, z: number, length: number) {
	b.box(0.025, length, 0.025, ink.leafDark, x, y - length, z);
	for (let i = 0; i * 0.17 < length; i++) {
		const a = i * 2.4 + x * 3;
		b.add(leaf(0.2, 0.08, 0.02, 0.1, false), i % 3 ? ink.leaf : ink.lime, x, y - i * 0.17, z, [
			0,
			a,
			0
		]);
	}
}

export function fern(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	const turn = rand() * 6;
	for (let i = 0; i < 7; i++)
		b.add(
			leaf(0.62 * s, 0.15 * s, 0.6 * s, 0.75 * s, true),
			i % 2 ? ink.leafLight : ink.leaf,
			x,
			y,
			z,
			[0, turn + i * 0.9, 0]
		);
}

/** Banana plant, with a few bananas under the leaves. */
export function banana(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	b.cyl(0.08 * s, 0.13 * s, 0.95 * s, ink.lime, x, y, z, 7, undefined, ink.leafDark);
	const turn = rand() * 6;
	for (let i = 0; i < 6; i++)
		b.add(
			leaf(1.15 * s, 0.24 * s, 1.05 * s, 1.1 * s, false),
			i % 2 ? ink.leafLight : ink.lime,
			x,
			y + 0.85 * s,
			z,
			[0, turn + i * 1.05, 0]
		);
	// Hanging by their stalks, each clear of the next
	for (let i = 0; i < 3; i++) {
		const a = turn + i * 1.05 - 1.05;
		b.banana(0.13 * s, x + Math.sin(a) * 0.2 * s, y + 0.62 * s, z + Math.cos(a) * 0.2 * s, [
			0,
			a - 1.57,
			-1.35
		]);
	}
}

/** A low bush dotted with orange fruit. */
export function bush(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	for (let i = 0; i < 5; i++) {
		const a = i * 1.26;
		const r = (0.27 + rand() * 0.08) * s;
		const px = x + Math.sin(a) * 0.32 * s;
		const pz = z + Math.cos(a) * 0.32 * s;
		b.ball(r, i % 2 ? ink.leaf : '#0b8f74', px, y + 0.22 * s, pz, 1, ink.leafDark);
		for (let k = 0; k < 3; k++) {
			const t = rand() * 6;
			b.ball(
				0.045 * s,
				ink.fruit,
				px + Math.sin(t) * r * 0.75,
				y + 0.22 * s + r * 0.72,
				pz + Math.cos(t) * r * 0.75,
				0
			);
		}
	}
	b.ball(0.3 * s, ink.leafLight, x, y + 0.42 * s, z, 1, ink.leaf);
}

/** Broad-leaved plant in a pot, for indoors. */
export function potted(b: Batch, x: number, y: number, z: number, s: number, pot = ink.woodTop) {
	b.cyl(0.2 * s, 0.14 * s, 0.32 * s, pot, x, y, z, 10);
	b.cyl(0.22 * s, 0.22 * s, 0.05 * s, ink.woodDark, x, y + 0.29 * s, z, 10);
	for (let i = 0; i < 8; i++)
		b.add(
			leaf(0.55 * s, 0.15 * s, (i % 2 ? 1 : 0.55) * s, 0.6 * s, false),
			i % 3 ? ink.leafLight : ink.lime,
			x,
			y + 0.3 * s,
			z,
			[0, i * 0.8, 0]
		);
}

export function mushrooms(glow: Batch, b: Batch, x: number, z: number) {
	for (const [dx, dz, s] of [
		[0, 0, 1],
		[0.2, 0.1, 0.65],
		[-0.12, 0.2, 0.5]
	]) {
		b.cyl(0.03 * s, 0.045 * s, 0.2 * s, ink.paper, x + dx, 0, z + dz, 6);
		glow.cyl(0.02 * s, 0.13 * s, 0.1 * s, '#7ff5e0', x + dx, 0.18 * s, z + dz, 8);
	}
}
