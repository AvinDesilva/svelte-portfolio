import {
	BufferAttribute,
	BufferGeometry,
	ExtrudeGeometry,
	Shape,
	Vector3,
	type CatmullRomCurve3,
	type Material
} from 'three';
import { Batch, ink, seeded, type Point } from './kit';
import { own } from './foliage';
import { along, give, nearest, onBridge, rounds, type Bridge } from './map';
import {
	bamboo,
	banana,
	bigLeaf,
	bush,
	canopy,
	fern,
	flameTree,
	flowers,
	mushrooms,
	palm,
	treeFern,
	vine
} from './plants';
import { HALF_D, HALF_W } from './platform';
import { keepOn, rootedAt, type Ground } from './roots';

/** Height of the stone just below the grass. */
const LEDGE = -0.4;
const CELL = 1.3;

/** Distance from the middle of an island to its cliff: a square with very round corners. */
export function rim(angle: number) {
	const x = Math.abs(Math.cos(angle)) / 8.3;
	const z = Math.abs(Math.sin(angle)) / 8;
	return (x ** 3 + z ** 3) ** (-1 / 3);
}
export function ribbon(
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

/** Whether a bridge passes over any part of the block with its middle here. */
const underBridge = (x: number, z: number) =>
	[-0.3, 0, 0.3].some((i) => [-0.3, 0, 0.3].some((j) => onBridge(x + i * CELL, z + j * CELL)));

/**
 * The stone an island is made of: square blocks, deepest in the middle, like a mountain upside down.
 * Returns the height of its top at any spot, or null beside it. With `at`, the middle of the island, it leaves out the
 * loose blocks around the rim that a bridge would run into on its way down.
 */
export function rock(b: Batch, seed: number, { gap, at }: { gap?: Vector3; at?: Vector3 } = {}) {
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
			if (at && inside <= 0.55 && underBridge(at.x + x, at.z + z)) continue;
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
			const hangs = !next && rand() < 0.42;
			if (hangs && !(at && underBridge(at.x + x + di * CELL, at.z + z + dj * CELL)))
				vine(
					b,
					(ax + bx) / 2 + di * 0.05,
					top + 0.02,
					(az + bz) / 2 + dj * 0.05,
					0.7 + rand() * 1.6
				);
		}
	}
	return (x: number, z: number) =>
		blocks.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.[0] ?? null;
}

/** Grass over the stone, with patches and blades. `stone` is what `rock` returned. */
export function lawn(b: Batch, seed: number, stone: Ground['stone']) {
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
	const points = corners.map(([a, r]) => [Math.cos(a) * r, Math.sin(a) * r]);
	const edge = (x: number, z: number) => {
		// Between two corners the edge is straight.
		const i = Math.floor(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * 34) % 34;
		const [[ax, az], [bx, bz]] = [points[i], points[(i + 1) % 34]];
		return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / Math.hypot(bx - ax, bz - az);
	};
	return { rand, inside, ground: { edge, stone } satisfies Ground };
}

export type Spot = [x: number, z: number, w: number, d: number];

/** Trees, ferns and mushrooms wherever nothing else stands. */
export function jungle(
	b: Batch,
	glow: Batch,
	{ rand, inside, ground }: ReturnType<typeof lawn>,
	plot: {
		/** The middle of the island, and the rounds that belong to it alone. */
		at: Vector3;
		own: CatmullRomCurve3[];
		/** Spots where something else stands, and points along the water. */
		taken: Spot[];
		water?: Vector3[];
		/** Where trees stay short, so they don't hide the next island's sign. */
		low: (x: number, z: number) => boolean;
	}
) {
	const { taken, water = [] } = plot;
	const paths = crossing(plot.at, plot.own).flatMap(({ round, off }) =>
		round.getPoints(160).map((p) => p.sub(off))
	);
	const clear = (x: number, z: number, room: number) =>
		!taken.some(([tx, tz, w, d]) => Math.abs(x - tx) < w && Math.abs(z - tz) < d) &&
		!water.some((p) => Math.hypot(p.x - x, p.z - z) < room + 0.35) &&
		!paths.some((p) => Math.hypot(p.x - x, p.z - z) < room);
	const placed: [number, number][] = [];
	for (let tries = 0; tries < 900 && placed.length < 19; tries++) {
		const [x, z] = keepOn(ground, ...inside(-0.2), 0.3);
		if (!clear(x, z, 0.95) || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.3)) continue;
		// Tall trees only at the back as first seen, so they never hide the rooms.
		const front = x + z > 1;
		const short = front || plot.low(x, z);
		const mid = plot.low(x, z) ? 0.75 : 0.9 + rand() * 0.45;
		const size = front ? 0.55 : mid;
		// Neighbours are of different kinds, and none of them grows the same way twice.
		const kinds = [
			() => palm(b, x, z, short ? 1.5 + rand() * 0.4 : 3 + rand() * 1.2, rand),
			() => canopy(b, x, z, size, rand, 0, 'round'),
			() => banana(b, x, z, front ? 0.85 : 1.25, rand),
			() => treeFern(b, x, z, short ? 0.8 : 1.5 + rand() * 0.6, rand),
			() => flameTree(b, x, z, size, rand),
			() => palm(b, x, z, short ? 1.2 : 2.2 + rand(), rand),
			() => (short ? bigLeaf(b, x, z, 1, rand) : bamboo(b, x, z, 2.6 + rand() * 0.8, rand)),
			() => canopy(b, x, z, size, rand, 0, 'tiers')
		];
		rootedAt(b, ground, x, z, 1, own(rand), kinds[placed.length % kinds.length]);
		placed.push([x, z]);
	}
	for (let i = 0, n = 0; i < 400 && n < 26; i++) {
		// Low plants have no roots to hold on with, so they stay clear of the edge.
		const [x, z] = keepOn(ground, ...inside(-0.4), 0.6);
		if (!clear(x, z, 0.75)) continue;
		if (n % 4 === 3) mushrooms(glow, b, x, z);
		else if (n % 4 === 1) bush(b, x, z, 0.7 + rand() * 0.35, rand);
		else if (n % 8 === 2) flowers(b, x, z, 1 + rand() * 0.4, rand);
		else if (n % 8 === 4) bigLeaf(b, x, z, 0.6 + rand() * 0.25, rand);
		else if (n % 8 === 0) b.ball(0.2 + rand() * 0.22, '#1b6f97', x, 0.05, z, 0, '#0d4d76');
		else fern(b, x, z, 0.8 + rand() * 0.5, rand);
		n++;
	}
}

const shared = Object.values(rounds);

/** Every round that crosses the island at `at`, seen from its middle: the shared ones and its own. */
const crossing = (at: Vector3, own: CatmullRomCurve3[]) => [
	...shared.map((round) => ({ round, off: at })),
	...own.map((round) => ({ round, off: new Vector3() }))
];

/** Sand where monkeys walk: around the platform and along the rounds. */
export function sand(b: Batch, at: Vector3, own: CatmullRomCurve3[], rand: () => number) {
	for (const [i, { round, off }] of crossing(at, own).entries())
		b.at(-off.x, 0, -off.z, 0, () =>
			b.add(
				ribbon(
					round,
					() => 1.05,
					0.018 + i * 0.002,
					200,
					(p) => off === at && (nearest(p.x, p.z) !== at || !!onBridge(p.x, p.z, 0.3))
				),
				ink.sand
			)
		);
	b.box(HALF_W * 2 + 1.3, 0.05, HALF_D * 2 + 1.3, ink.sand, 0, 0, 0);
	for (let i = 0; i < 22; i++) {
		const s = rand() > 0.5 ? 1 : -1;
		b.cyl(0.24, 0.26, 0.03, ink.sandLight, (rand() - 0.5) * 11, 0.045, s * 4.5, 6);
	}
}

/** The space the platform takes, for `jungle`. */
export const room: Spot = [0, 0, HALF_W + 0.9, HALF_D + 0.9];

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

/** Planks on two ropes, hanging in a curve, with ropes to hold on to. Its planks sink under the walkers. */
export function ropeBridge(bridge: Bridge, planks: Material) {
	const b = new Batch();
	const rand = seeded(bridge.sag * 100);
	const flat = Math.hypot(bridge.to.x - bridge.from.x, bridge.to.z - bridge.from.z);
	const yaw = Math.atan2(-(bridge.to.z - bridge.from.z), bridge.to.x - bridge.from.x);
	{
		const y = (t: number) => along(bridge, t).y;
		const slope = (t: number) => (-bridge.sag * 4 * (1 - 2 * t)) / flat;
		const count = Math.round(flat / 0.31);
		for (let i = 0; i < count; i++) {
			const t = (i + 0.5) / count;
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
	}
	const mesh = b.build(planks);
	mesh.position.set(bridge.from.x, 0, bridge.from.z);
	mesh.rotation.y = yaw;
	const { position } = mesh.geometry.attributes;
	const free = Float32Array.from({ length: position.count }, (_, i) =>
		give(Math.min(1, Math.max(0, position.getX(i) / flat)))
	);
	mesh.geometry.setAttribute('give', new BufferAttribute(free, 1));

	const points = Array.from({ length: position.count }, (_, i) => {
		const t = Math.min(1, Math.max(0, position.getX(i) / flat));
		return { t, over: position.getY(i) - along(bridge, t).y };
	});
	/** Hangs it between its ends again, after one of them has moved up or down. */
	const hang = () => {
		points.forEach(({ t, over }, i) => position.setY(i, along(bridge, t).y + over));
		position.needsUpdate = true;
		mesh.geometry.computeBoundingSphere();
	};
	return { mesh, hang };
}
