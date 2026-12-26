import {
	BufferAttribute,
	BufferGeometry,
	CatmullRomCurve3,
	ExtrudeGeometry,
	Shape,
	Vector3
} from 'three';
import { Batch, ink, seeded, type Point } from './kit';
import { banana, bush, canopy, fern, greatTree, mushrooms, palm, vine } from './plants';
import { FLOOR, HALF_D, HALF_W } from './platform';

/** The middle of each island, and of the outdoor room on it. */
export const WORKSHOP = new Vector3(-11.3, 0, 1);
export const LIBRARY = new Vector3(11.3, 0, -1);

/** Height of the stone just below the grass. */
const LEDGE = -0.4;
const CELL = 1.3;

/** Distance from the middle of an island to its cliff: a square with very round corners. */
export function rim(angle: number) {
	const x = Math.abs(Math.cos(angle)) / 8.3;
	const z = Math.abs(Math.sin(angle)) / 8;
	return (x ** 3 + z ** 3) ** (-1 / 3);
}

/** The stream on the library's island. It ends at the cliff and falls into the clouds. */
export const river = new CatmullRomCurve3(
	[
		[4.1, -6.7],
		[5.9, -5.9],
		[6.8, -4.3],
		[6.9, -2],
		[7.1, 0],
		[6.9, 2.2],
		[6.9, 4],
		[6.1, 5.6],
		[5.7, 6.8]
	].map(([x, z]) => new Vector3(x, 0, z))
);
const riverEnd = river.points[river.points.length - 1];

/** Where the big trees grow, and the end of the bough that a monkey hangs from. */
const lookoutTree = { x: 5.2, z: -6.4 };
export const swingFrom = new Vector3(7.2, 4.1, -5.7);
export const deck = new Vector3(5.2, 2.7, -5.45);
const readingTree = { x: -4.6, z: -6.5 };
export const perch = new Vector3(-6.6, 3.85, -4.6);

/** The dock behind the library: where it leaves the grass, and the end where the pelican lands. */
const dock = { x: -1.2, from: -6.4, to: -11, wide: 2 };
export const dockEnd = new Vector3(dock.x, 0.2, dock.to + 0.9);

/** The two rope bridges, from the workshop's island to the library's. */
export const bridges = [
	{ from: new Vector3(-3.8, 0.2, 1.4), to: new Vector3(3.8, 0.2, -1), sag: 1.1 },
	{ from: new Vector3(-4.3, 0.2, 5.9), to: new Vector3(4.3, 0.2, 3.9), sag: 1.25 }
];

/** Where the walkers on the bridges are now. The planks sink under them. */
export const loads = Array.from({ length: 9 }, () => new Vector3(0, -100, 0));

/** How far a plank sinks. The shader for the bridges does the same sum. */
export const DIP = 0.2;
function dip(x: number, z: number) {
	let d = 0;
	for (const l of loads) d += Math.exp(-((l.x - x) ** 2 + (l.z - z) ** 2) / 1.6);
	return Math.min(d, 1.6) * DIP * Math.max(0, 1 - (x / 4) ** 2);
}

const along = (b: (typeof bridges)[number], t: number) => {
	const p = b.from.clone().lerp(b.to, t);
	p.y -= b.sag * 4 * t * (1 - t);
	return p;
};

/** Height of whatever a monkey would stand on here: grass, step, floor or bridge. */
export function ground(x: number, z: number) {
	for (const b of bridges) {
		const t = (x - b.from.x) / (b.to.x - b.from.x);
		if (t > 0 && t < 1 && Math.abs(b.from.z + (b.to.z - b.from.z) * t - z) < 1)
			return along(b, t).y - dip(x, z);
	}
	const c = x < 0 ? WORKSHOP : LIBRARY;
	const out = Math.max(Math.abs(x - c.x) - HALF_W, Math.abs(z - c.z) - HALF_D);
	return 0.03 + (FLOOR - 0.03) * Math.min(1, Math.max(0, (1.2 - out) / 0.6));
}

const loop = (points: ([number, number] | [Vector3, number, number])[]) => {
	const c = new CatmullRomCurve3(
		points.map((p) =>
			p.length === 3 ? new Vector3(p[0].x + p[1], 0, p[0].z + p[2]) : new Vector3(p[0], 0, p[1])
		),
		true,
		'centripetal'
	);
	c.arcLengthDivisions = 500;
	return c;
};
const [w, l] = [WORKSHOP, LIBRARY];
const cross = (i: number, back = false) => {
	const list = [0, 0.33, 0.67, 1].map((t): [number, number] => {
		const p = along(bridges[i], t);
		return [p.x, p.z];
	});
	return back ? list.reverse() : list;
};

/** The rounds the walkers make: through both rooms, in and out of each one, and around everything. */
export const rounds = {
	both: loop([
		[w, -0.2, 0.5],
		[w, 2.6, 0.4],
		[w, 5, 0.4],
		...cross(0),
		[l, -5, 0],
		[l, -3.1, 0.3],
		[l, -2.8, 1.9],
		[l, -3, 4],
		[l, -3.9, 5],
		...cross(1, true),
		[w, 3.4, 5],
		[w, 0.6, 5.1],
		[w, -0.5, 4.2],
		[w, -0.5, 2.4]
	]),
	workshop: loop([
		[w, 0.45, -4.8],
		[w, 0.45, -3.4],
		[w, -0.6, -2.35],
		[w, -3.3, -2.25],
		[w, -5, -2],
		[w, -6, -2.7],
		[w, -5.9, -4.5],
		[w, -4.4, -4.9],
		[w, -1.8, -4.9]
	]),
	library: loop([
		[l, 3.3, 0.1],
		[l, 5, -0.5],
		[l, 5.65, 0.6],
		[l, 5.7, 3.4],
		[l, 4.4, 5],
		[l, 1, 5.1],
		[l, -2.2, 5.1],
		[l, -3, 4],
		[l, -2.6, 1.9],
		[l, -1.4, 1.3],
		[l, 0.6, 1.4],
		[l, 1.9, 0.95]
	]),
	// All the way around the outside of both rooms, and over both bridges
	around: loop([
		...cross(1, true),
		[w, 3.4, 5.05],
		[w, -2, 5.1],
		[w, -5.3, 4.95],
		[w, -6.05, 3.4],
		[w, -6.1, 0],
		[w, -6.05, -3.6],
		[w, -5.1, -4.85],
		[w, -1, -4.95],
		[w, 3, -4.95],
		[w, 5.6, -4.75],
		[w, 6.4, -3],
		[w, 6.6, -0.8],
		...cross(0),
		[l, -6.3, -0.9],
		[l, -6.1, -3.2],
		[l, -5.3, -4.8],
		[l, -2, -4.95],
		[l, 2, -4.95],
		[l, 4.9, -4.9],
		[l, 5.8, -3.9],
		[l, 5.75, 0],
		[l, 5.75, 3.4],
		[l, 4.6, 5],
		[l, 0, 5.1],
		[l, -4, 5.05]
	])
};

function ribbon(
	curve: CatmullRomCurve3,
	width: (t: number) => number,
	y: number,
	steps = 60,
	skip = (_: Vector3) => false
) {
	const pos: number[] = [];
	const up = new Vector3(0, 1, 0);
	const side = (t: number) => {
		const p = curve.getPoint(t);
		const s = curve.getTangent(t).cross(up).setY(0).normalize();
		return [
			p.clone().addScaledVector(s, -width(t) / 2),
			p.clone().addScaledVector(s, width(t) / 2)
		];
	};
	for (let i = 0; i < steps; i++) {
		if (skip(curve.getPoint(i / steps)) || skip(curve.getPoint((i + 1) / steps))) continue;
		const [a, b] = side(i / steps);
		const [c, d] = side((i + 1) / steps);
		for (const p of [a, b, c, b, d, c]) pos.push(p.x, y, p.z);
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.computeVertexNormals();
	return g;
}

/** The stone an island is made of: square blocks, deepest in the middle, like a mountain upside down. */
function rock(b: Batch, seed: number, gap?: Vector3) {
	const rand = seeded(seed);
	const n = 7;
	const blocks = new Map<string, [number, number]>();
	for (let i = -n; i < n; i++)
		for (let j = -n; j < n; j++) {
			const x = (i + 0.5) * CELL;
			const z = (j + 0.5) * CELL;
			const inside = rim(Math.atan2(z, x)) - Math.hypot(x, z);
			const chance = rand();
			const more = rand();
			// Leave the waterfall a clear drop.
			if (gap && Math.abs(x - gap.x) < 1.3 && z > gap.z) continue;
			const top = inside > 0.55 ? LEDGE : LEDGE - 0.25 - more * 0.8;
			if (inside > 0.55 || (inside > -0.45 && chance < 0.62))
				blocks.set(`${i},${j}`, [top, -1.7 - Math.max(0, inside) ** 0.85 * 1.05 - chance * 1.3]);
		}
	const h = CELL / 2;
	for (const [key, [top, foot]] of blocks) {
		const [i, j] = key.split(',').map(Number);
		const x = (i + 0.5) * CELL;
		const z = (j + 0.5) * CELL;
		b.quad(
			[x - h, top, z + h],
			[x + h, top, z + h],
			[x + h, top, z - h],
			[x - h, top, z - h],
			ink.rim
		);
		for (const [di, dj] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1]
		]) {
			const next = blocks.get(`${i + di},${j + dj}`);
			// The two ends of this side, so that the face looks outwards.
			const ax = x + di * h - dj * h;
			const az = z + dj * h + di * h;
			const bx = x + di * h + dj * h;
			const bz = z + dj * h - di * h;
			const face = (y1: number, y0: number, color: string, low?: string) =>
				b.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], color, low);
			if (!next) {
				face(top, Math.max(foot, top - 1.1), '#11628a', '#0c4568');
				face(Math.max(foot, top - 1.1), foot, '#0c4568', ink.rockDeep);
			} else {
				if (next[0] < top) face(top, next[0], '#11628a');
				if (next[1] > foot) face(next[1], foot, '#0c4568', ink.rockDeep);
			}
			if (next && next[0] >= top) continue;
			const e = 0.16;
			b.quad(
				[ax, top + 0.006, az],
				[bx, top + 0.006, bz],
				[bx - di * e, top + 0.006, bz - dj * e],
				[ax - di * e, top + 0.006, az - dj * e],
				ink.rimEdge
			);
			if (!next && rand() < 0.42)
				vine(
					b,
					(ax + bx) / 2 + di * 0.05,
					top + 0.02,
					(az + bz) / 2 + dj * 0.05,
					0.7 + rand() * 1.6
				);
		}
	}
}

/** Grass over the stone, with patches and blades. */
function lawn(b: Batch, seed: number) {
	const rand = seeded(seed);
	const lay = [-Math.PI / 2, 0, 0] as Point;
	const corners = Array.from({ length: 34 }, (_, i) => {
		const a = (i / 34) * Math.PI * 2;
		return [a, rim(a) - 0.5 - rand() * 0.4];
	});
	const outline = (shrink: number) => {
		const s = new Shape();
		// The shape is drawn flat and then laid down, which flips its second axis.
		corners.forEach(([a, r], i) =>
			s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (r - shrink), -Math.sin(a) * (r - shrink))
		);
		s.closePath();
		return s;
	};
	const flat = (shrink: number, depth: number, color: string, y: number) =>
		b.add(
			new ExtrudeGeometry(outline(shrink), { depth, bevelEnabled: false }),
			color,
			0,
			y,
			0,
			lay
		);
	flat(0, 0.42, ink.earth, -0.43);
	flat(0.02, 0.06, ink.grass, -0.055);
	const inside = (inset: number): [number, number] => {
		const a = rand() * Math.PI * 2;
		const r = (rim(a) - 1.2 - inset) * Math.sqrt(rand());
		return [Math.cos(a) * r, Math.sin(a) * r];
	};
	for (let i = 0; i < 34; i++) {
		const [x, z] = inside(0.9);
		const r = 0.4 + rand();
		b.cyl(r, r, 0.004, i % 3 ? ink.grassLight : ink.grassDark, x, 0.006 + i * 0.0003, z, 7);
	}
	for (let i = 0; i < 260; i++) {
		const [x, z] = inside(-0.1);
		if (Math.abs(x) < HALF_W && Math.abs(z) < HALF_D) continue;
		b.cyl(0, 0.03, 0.12 + rand() * 0.16, i % 3 ? ink.grassDark : '#58d5e6', x, 0, z, 3, [
			rand() * 0.5 - 0.25,
			0,
			rand() * 0.5 - 0.25
		]);
	}
	return { rand, inside };
}

type Spot = [x: number, z: number, w: number, d: number];

/** Trees, ferns and mushrooms wherever nothing else stands. */
function jungle(
	b: Batch,
	glow: Batch,
	middle: Vector3,
	{ rand, inside }: ReturnType<typeof lawn>,
	taken: Spot[],
	water: Vector3[]
) {
	const paths = Object.values(rounds)
		.flatMap((r) => r.getPoints(160))
		.map((p) => p.sub(middle));
	const clear = (x: number, z: number, room: number) =>
		!taken.some(([tx, tz, w, d]) => Math.abs(x - tx) < w && Math.abs(z - tz) < d) &&
		!water.some((p) => Math.hypot(p.x - x, p.z - z) < room + 0.35) &&
		!paths.some((p) => Math.hypot(p.x - x, p.z - z) < room);
	const placed: [number, number][] = [];
	for (let tries = 0; tries < 900 && placed.length < 19; tries++) {
		const [x, z] = inside(-0.2);
		if (!clear(x, z, 0.95) || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.3)) continue;
		// Tall trees only at the back as first seen, so they never hide the rooms.
		const front = x + z > 1;
		const kind = placed.length % 4;
		if (kind === 0) palm(b, x, z, front ? 1.5 + rand() * 0.4 : 3 + rand() * 1.2, rand);
		else if (kind === 1) canopy(b, x, z, front ? 0.55 : 0.9 + rand() * 0.5, rand);
		else if (kind === 2) banana(b, x, z, front ? 0.85 : 1.3, rand);
		else palm(b, x, z, front ? 1.2 : 2.2 + rand(), rand);
		placed.push([x, z]);
	}
	for (let i = 0, n = 0; i < 400 && n < 26; i++) {
		const [x, z] = inside(-0.4);
		if (!clear(x, z, 0.75)) continue;
		if (n % 4 === 3) mushrooms(glow, b, x, z);
		else if (n % 4 === 1) bush(b, x, z, 0.7 + rand() * 0.35, rand);
		else if (n % 8 === 0) b.ball(0.2 + rand() * 0.22, '#1b6f97', x, 0.05, z, 0, '#0d4d76');
		else fern(b, x, z, 0.8 + rand() * 0.5, rand);
		n++;
	}
}

const offBridges = (p: Vector3) => Math.abs(p.x) < 4.1;

/** Sand where monkeys walk: around the platform and along the rounds. */
function sand(b: Batch, middle: Vector3, rand: () => number) {
	const mine = (p: Vector3) => offBridges(p) || p.x * middle.x < 0;
	b.at(-middle.x, 0, -middle.z, 0, () => {
		for (const [i, r] of Object.values(rounds).entries())
			b.add(
				ribbon(r, () => 1.05, 0.018 + i * 0.002, 200, mine),
				ink.sand
			);
	});
	b.box(HALF_W * 2 + 1.3, 0.05, HALF_D * 2 + 1.3, ink.sand, 0, 0, 0);
	for (let i = 0; i < 22; i++) {
		const s = rand() > 0.5 ? 1 : -1;
		b.cyl(0.24, 0.26, 0.03, ink.sandLight, (rand() - 0.5) * 11, 0.045, s * 4.5, 6);
	}
}

const room: Spot = [0, 0, HALF_W + 0.9, HALF_D + 0.9];

/** Everything on the workshop's island except the platform. */
export function workshopIsland(b: Batch, glow: Batch) {
	const rand = seeded(6);
	rock(b, 9);
	const grass = lawn(b, 4);
	sand(b, WORKSHOP, rand);
	greatTree(b, lookoutTree.x, lookoutTree.z, swingFrom.toArray(), rand);
	cart(b, 3.1, 6.5, 1.75);
	b.at(-4.4, 0, 6, 0.25, () => {
		for (let i = 0; i < 6; i++) {
			const row = i < 3 ? 0 : i < 5 ? 1 : 2;
			const col = i - [0, 3, 5][row];
			const y = 0.2 + row * 0.34;
			const z = col * 0.42 + row * 0.21;
			b.rod([-1.2, y, z], [1.2, y, z], 0.2, i % 2 ? ink.wood : ink.bark, 9);
			b.rod([-1.21, y, z], [1.21, y, z], 0.15, ink.woodLight, 9);
		}
		// Chopping block
		b.cyl(0.3, 0.34, 0.42, ink.bark, 2, 0, 0.4, 9);
		b.cyl(0.26, 0.26, 0.02, ink.woodLight, 2, 0.42, 0.4, 9);
		b.rod([2, 0.44, 0.4], [2.32, 0.95, 0.4], 0.025, ink.woodTop);
		b.box(0.2, 0.12, 0.04, ink.steelLight, 1.98, 0.4, 0.4, [0, 0, -0.5]);
	});
	jungle(
		b,
		glow,
		WORKSHOP,
		grass,
		[
			room,
			[5.2, -6.2, 1.7, 1.8],
			[3.1, 6.5, 2.2, 1.1],
			[-3.8, 6.3, 2.4, 1],
			[-0.6, 6.7, 1.7, 1.4],
			[-2.9, -6.1, 1.2, 1]
		],
		[]
	);
}

/** A wooden dock that reaches out over the cliff, held up by beams, with crates of books on it. */
function pier(b: Batch, glow: Batch, rand: () => number) {
	const { x, from, to, wide } = dock;
	const top = 0.2;
	const n = Math.round((from - to) / 0.3);
	for (let i = 0; i < n; i++)
		b.box(
			wide + rand() * 0.16,
			0.08,
			0.26,
			[ink.woodLight, ink.woodTop, '#d79a5e', ink.wood][Math.floor(rand() * 4)],
			x + (rand() - 0.5) * 0.06,
			top - 0.08,
			from - (i + 0.5) * 0.3,
			[0, (rand() - 0.5) * 0.05, 0]
		);
	b.box(wide - 0.3, 0.1, 0.5, ink.stone, x, 0, from + 0.3);
	for (const s of [-1, 1]) {
		const side = x + s * (wide / 2 - 0.15);
		b.box(0.14, 0.14, from - to, ink.woodDark, side, top - 0.22, (from + to) / 2);
		for (const z of [to + 0.25, to + 1.9]) {
			b.rod([side, top - 0.12, z], [side, -2.8, -7.2], 0.08, ink.wood, 6);
			b.cyl(0.09, 0.1, 0.95, ink.bark, side, top - 0.3, z, 8);
			b.cyl(0.115, 0.115, 0.1, ink.sandLight, side, top + 0.42, z, 8);
		}
		b.rod([side, top + 0.5, to + 0.25], [side, top + 0.38, to + 1.08], 0.03, ink.sandLight);
		b.rod([side, top + 0.38, to + 1.08], [side, top + 0.5, to + 1.9], 0.03, ink.sandLight);
		// Lanterns at the end show the pelican the way.
		b.cyl(0.03, 0.17, 0.12, ink.bamboo, side, top + 1.0, to + 0.25, 8);
		glow.cyl(0.11, 0.09, 0.26, '#ffd27a', side, top + 0.74, to + 0.25, 8);
	}
	const covers = [ink.red, '#27597c', ink.gold, '#3f8a5c', ink.orange, '#7d4a6b'];
	const pile = (px: number, y: number, pz: number, count: number) => {
		for (let i = 0; i < count; i++) {
			const turn = rand() * 0.8 - 0.4;
			b.box(0.36, 0.075, 0.27, covers[Math.floor(rand() * 6)], px, y + i * 0.08, pz, [0, turn, 0]);
			b.box(0.34, 0.05, 0.275, ink.paper, px + 0.012, y + 0.012 + i * 0.08, pz, [0, turn, 0]);
		}
	};
	const crateOfBooks = (px: number, pz: number) => {
		b.box(0.62, 0.42, 0.5, ink.woodTop, px, top, pz);
		b.box(0.66, 0.06, 0.54, ink.woodDark, px, top, pz);
		b.box(0.66, 0.06, 0.54, ink.woodDark, px, top + 0.36, pz);
		for (let i = 0; i < 5; i++)
			b.box(0.09, 0.2, 0.36, covers[(i * 5 + 1) % 6], px - 0.22 + i * 0.11, top + 0.36, pz);
	};
	crateOfBooks(x + 0.6, from - 0.9);
	pile(x + 0.62, top, from - 1.65, 5);
	pile(x - 0.66, top, from - 0.75, 7);
}

/** Everything on the library's island except the platform. */
export function libraryIsland(b: Batch, glow: Batch, fall: Batch) {
	const rand = seeded(8);
	rock(b, 21, riverEnd);
	const grass = lawn(b, 15);
	sand(b, LIBRARY, rand);
	greatTree(b, readingTree.x, readingTree.z, perch.toArray(), rand);
	b.at(2.3, 0, -6.6, 0, () => temple(b, new Batch(), 0, 0), 0.5);
	glow.at(2.3, 0, -6.6, 0, () => temple(new Batch(), glow, 0, 0), 0.5);

	pier(b, glow, seeded(51));
	const wide = (t: number) => 0.85 + 0.2 * Math.sin(t * 17);
	for (const [more, y, color] of [
		[0.4, 0.026, ink.earth],
		[0.12, 0.032, ink.foam],
		[0, 0.038, ink.river]
	] as const)
		b.add(
			ribbon(river, (t) => wide(t) + more, y),
			color
		);
	// The waterfall thins out as it drops into the clouds
	const { x, z } = riverEnd;
	const out = z + 1;
	const long = 9;
	const half = wide(1) / 2;
	fall.box(half * 2, 0.06, 1, '#17b2d6', x, -0.01, z + 0.48);
	for (let i = 0; i < 6; i++) {
		const y = -(i / 6) * long + 0.05;
		const thin = (k: number) => half * (1 - (k / 6) * 0.45);
		fall.quad(
			[x - thin(i + 1), y - long / 6, out],
			[x + thin(i + 1), y - long / 6, out],
			[x + thin(i), y, out],
			[x - thin(i), y, out],
			['#17b2d6', '#17a6cb', '#1797bd', '#1787ad', '#17769c', '#17668b'][i],
			['#17a6cb', '#1797bd', '#1787ad', '#17769c', '#17668b', '#17557a'][i]
		);
	}
	for (let i = 0; i < 12; i++)
		fall.box(
			0.045,
			0.7 + rand() * 1.3,
			0.02,
			i < 7 ? ink.white : '#7fd8ea',
			x + (rand() - 0.5) * half * 1.3,
			-1.6 - rand() * long * 0.62,
			out + 0.02
		);

	// The banana garden, from sprout to plant
	for (let i = 0; i < 4; i++) {
		const bx = -1.3 + i * 1.6;
		b.box(1.4, 0.12, 1.25, ink.woodDark, bx, 0, 6.45);
		b.box(1.28, 0.13, 1.13, ink.earth, bx, 0, 6.45);
		for (let k = 0; k < 4; k++)
			banana(
				b,
				bx - 0.32 + (k % 2) * 0.64,
				6.15 + Math.floor(k / 2) * 0.6,
				0.26 + i * 0.1,
				rand,
				0.1
			);
	}
	jungle(
		b,
		glow,
		LIBRARY,
		grass,
		[
			room,
			[-4.6, -6.4, 1.7, 1.7],
			[2.3, -6.5, 1.8, 1.4],
			[dock.x, -7, 1.7, 2],
			[1.1, 6.4, 3.4, 1.1],
			[-3, 6.4, 0.7, 0.7]
		],
		river.getPoints(40)
	);
}

/** Small rocks that float around the islands, each with something growing on it. */
export function strays(b: Batch) {
	const rand = seeded(13);
	for (const [i, [x, y, z, s]] of [
		[17.5, 1, -13.5, 1.05],
		[-5.5, -3.4, 12.6, 1.15]
	].entries())
		b.at(
			x,
			y,
			z,
			i * 0.7,
			() => {
				b.cyl(0.95, 0.85, 0.14, ink.grass, 0, -0.14, 0, 7);
				b.cyl(1.02, 0.8, 0.5, '#11628a', 0, -0.62, 0, 7, undefined, '#0c4568');
				b.cyl(0.8, 0.45, 0.8, '#0c4568', 0.05, -1.4, 0, 6, undefined, '#08304c');
				b.cyl(0.42, 0.05, 0.9, '#08304c', 0.1, -2.25, 0.05, 5, undefined, ink.rockDeep);
				vine(b, 0.6, -0.05, 0.8, 0.9 + rand());
				vine(b, 1, -0.05, 0.1, 0.6 + rand());
				if (i % 3 === 0) canopy(b, 0, 0, 0.6, rand);
				else if (i % 3 === 1) palm(b, 0, 0, 1.6 + rand() * 0.6, rand);
				else banana(b, 0.1, 0, 0.85, rand);
				fern(b, 0.5, 0.45, 0.6, rand);
			},
			s
		);
}

/** Planks on two ropes, hanging in a curve, with ropes to hold on to. */
export function ropeBridge(b: Batch, bridge: (typeof bridges)[number]) {
	const rand = seeded(bridge.sag * 100);
	const flat = Math.hypot(bridge.to.x - bridge.from.x, bridge.to.z - bridge.from.z);
	const yaw = Math.atan2(-(bridge.to.z - bridge.from.z), bridge.to.x - bridge.from.x);
	b.at(bridge.from.x, 0, bridge.from.z, yaw, () => {
		const y = (t: number) => along(bridge, t).y;
		const slope = (t: number) => (-bridge.sag * 4 * (1 - 2 * t)) / flat;
		const planks = Math.round(flat / 0.31);
		for (let i = 0; i < planks; i++) {
			const t = (i + 0.5) / planks;
			b.box(
				0.25,
				0.07,
				1.2 + rand() * 0.18,
				[ink.woodLight, ink.woodTop, '#d79a5e', ink.wood][Math.floor(rand() * 4)],
				t * flat,
				y(t) - 0.07,
				(rand() - 0.5) * 0.06,
				[0, (rand() - 0.5) * 0.09, Math.atan(slope(t))]
			);
		}
		const parts = 14;
		for (const s of [-0.66, 0.66]) {
			for (const end of [0, 1]) {
				const x = end * flat + (end ? 0.12 : -0.12);
				b.cyl(0.09, 0.11, 1.5, ink.bark, x, -0.3, s, 8);
				b.cyl(0.115, 0.115, 0.1, ink.sandLight, x, 0.85, s, 8);
				b.ball(0.12, ink.woodTop, x, 1.24, s, 1);
			}
			// The hand rope hangs a little lower in the middle than at the posts.
			const hand = (t: number) => y(t) + 0.72 - Math.sin(Math.PI * t) * 0.12;
			for (let i = 0; i < parts; i++) {
				const [t0, t1] = [i / parts, (i + 1) / parts];
				b.rod([t0 * flat, hand(t0), s], [t1 * flat, hand(t1), s], 0.034, ink.sandLight, 5);
				b.rod(
					[t0 * flat, y(t0) - 0.08, s * 0.9],
					[t1 * flat, y(t1) - 0.08, s * 0.9],
					0.03,
					ink.sand,
					4
				);
				if (i)
					b.rod(
						[t0 * flat, y(t0) - 0.08, s * 0.95],
						[t0 * flat, hand(t0), s],
						0.018,
						ink.sandLight,
						4
					);
			}
			for (const t of [0.22, 0.5, 0.74]) vine(b, t * flat, y(t) - 0.08, s, 0.4 + rand() * 0.5);
		}
	});
}

/** An overgrown step temple. The stream starts behind it. */
function temple(b: Batch, glow: Batch, x: number, z: number) {
	const rand = seeded(17);
	const steps = [
		[4.6, 0.9],
		[3.6, 0.85],
		[2.6, 0.85],
		[1.7, 1.15]
	];
	let y = 0;
	for (const [w, h] of steps) {
		b.box(w, h, w, ink.stone, x, y, z);
		b.box(w + 0.16, 0.14, w + 0.16, ink.stoneDark, x, y + h - 0.14, z);
		for (let i = 0; i < w * 3; i++) {
			const along = (rand() - 0.5) * (w - 0.5);
			const up = y + 0.1 + rand() * (h - 0.45);
			const c = rand() > 0.5 ? '#4d92a0' : ink.stoneDark;
			b.box(0.42, 0.2, 0.03, c, x + along, up, z + w / 2);
			b.box(0.03, 0.2, 0.42, c, x + w / 2, up, z + along);
			b.box(0.42, 0.2, 0.03, c, x - along, up, z - w / 2);
			b.box(0.03, 0.2, 0.42, c, x - w / 2, up, z - along);
		}
		for (let i = 0; i < 3; i++)
			b.cyl(
				0.4,
				0.45,
				0.05,
				ink.leaf,
				x + (rand() - 0.5) * w * 0.8,
				y + h,
				z + (rand() > 0.5 ? 1 : -1) * w * 0.42,
				7
			);
		for (const s of [-0.38, 0.1, 0.42]) {
			vine(b, x + w * s, y + h, z + w / 2 + 0.05, h * (0.5 + rand() * 0.45));
			vine(b, x + w / 2 + 0.05, y + h, z - w * s, h * (0.5 + rand() * 0.45));
		}
		y += h;
	}
	for (let i = 0; i < 9; i++)
		b.box(0.95, 0.29 * (i + 1), 0.24, '#5695a1', x, 0, z + 2.52 - i * 0.2);
	b.box(0.62, 0.8, 0.04, ink.dark, x, 2.62, z + 0.86);
	glow.box(0.44, 0.62, 0.05, '#ffb74a', x, 2.62, z + 0.87);
	b.box(2, 0.16, 2, ink.stoneDark, x, y, z);
	// A stone monkey face over the door
	b.ball(0.34, '#5695a1', x, 3.75, z + 0.9, 1);
	for (const s of [-1, 1]) {
		b.ball(0.13, '#5695a1', x + s * 0.36, 3.82, z + 0.86, 1);
		glow.ball(0.055, '#ffd98a', x + s * 0.12, 3.84, z + 1.22, 0);
	}
	b.ball(0.17, '#6ba7b1', x, 3.64, z + 1.14, 1);
}

/** A handcart full of bananas. */
function cart(b: Batch, x: number, z: number, ry: number) {
	b.at(x, 0, z, ry, () => {
		b.box(1.2, 0.09, 2.1, ink.wood, 0, 0.46, 0);
		for (const s of [-1, 1]) {
			for (const y of [0.55, 0.75]) b.box(0.06, 0.14, 2.1, ink.woodTop, s * 0.6, y, 0);
			for (const y of [0.55, 0.75]) b.box(1.2, 0.14, 0.06, ink.woodTop, 0, y, s * 1.05);
			b.ring(0.42, 0.055, ink.woodDark, s * 0.74, 0.44, 0.1, [0, Math.PI / 2, 0]);
			for (let i = 0; i < 4; i++)
				b.box(0.05, 0.78, 0.05, ink.woodTop, s * 0.74, 0.05, 0.1, [(i * Math.PI) / 4, 0, 0]);
			b.cyl(0.04, 0.04, 1.3, ink.bamboo, s * 0.42, -0.12, 1.65, 6, [1.35, 0, 0]);
		}
		const rand = seeded(2);
		for (let i = 0; i < 26; i++)
			b.ring(
				0.19,
				0.055,
				i % 5 ? ink.gold : ink.lime,
				(rand() - 0.5) * 0.85,
				0.66 + rand() * 0.34,
				(rand() - 0.5) * 1.6,
				[rand() * 1.2, rand() * 6, rand() * 2],
				2.1
			);
	});
}
