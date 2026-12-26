import { Vector3 } from 'three';
import {
	around,
	bending,
	between,
	greens,
	Growth,
	mix,
	own,
	shade,
	SIZE,
	type Bend,
	type Greens,
	type Rand
} from './foliage';
import { Batch, ink } from './kit';

const bark = { dark: '#4b3527', mid: '#80603f', light: '#b98f5e', grey: '#a3977a' };

/** Bark with darker furrows running up it, and moss around its foot. */
const furrows =
	(light: string, dark: string, moss = 0.6) =>
	(t: number, a: number) =>
		mix(
			mix(light, dark, 0.35 + 0.35 * Math.sin(a * 3) - t * 0.15),
			'#2c8a4e',
			moss * Math.exp(-t * 11)
		);

/** Radius of a trunk that spreads into `n` roots at its foot. */
const rooted =
	(r: number, thin: number, spread: number, n: number, phase: number, reach = 9) =>
	(t: number, a: number) =>
		r * (1 - thin * t) +
		r * spread * Math.exp(-t * reach) * (0.3 + 0.7 * Math.max(0, Math.cos(n * a + phase)));

/** Puts a finished plant in its place. `more` adds what else moves with it, seen from its foot. */
const plant = (
	b: Batch,
	x: number,
	y: number,
	z: number,
	g: Growth,
	bend: Bend,
	size = 1,
	more?: () => void
) =>
	b.at(
		x,
		y,
		z,
		0,
		() => {
			b.add(g.done(bend), null);
			more?.();
		},
		size * SIZE.plant
	);

/** A coconut palm that leans out and then turns to the light. Every one bends and droops its own way. */
export function palm(b: Batch, x: number, z: number, h: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const lean = r() * Math.PI * 2;
	const out = between(r, 0.15, 0.34) * h;
	const aside = between(r, -0.12, 0.12) * h;
	const spot = (t: number, k: number) =>
		around(lean, k * out, t * h).add(around(lean + 1.57, Math.sin(t * Math.PI) * aside, 0));
	const wide = between(r, 0.13, 0.165) * Math.min(1, 0.6 + h * 0.13);
	const rings = Math.round(6 + h * 2.5);
	g.tube(
		[spot(0, 0).setY(-0.05), spot(0.3, 0.5), spot(0.65, 0.88), spot(1, 1)],
		(t) => wide * (1 - 0.42 * t + 0.75 * Math.exp(-t * h * 4) + (Math.round(t * rings) % 2) * 0.1),
		(t) => mix(bark.mid, Math.round(t * rings) % 2 ? bark.light : bark.dark, 0.55),
		7,
		rings
	);
	const top = spot(1, 1);
	const size = Math.min(1, 0.62 + h * 0.12) * between(r, 0.9, 1.12);
	const colors = [greens.jade, greens.moss, greens.lime][Math.floor(r() * 3)];
	const count = 11 + Math.floor(r() * 4);
	const turn = r() * 6;
	for (let i = 0; i < count; i++) {
		// Young leaves stand up in the middle, old ones hang down around the trunk.
		const age = (i + 0.5) / count;
		const old = age > 0.86 && r() < 0.7;
		g.frond(
			top,
			turn + i * 2.4 + between(r, -0.25, 0.25),
			{
				long: size * between(r, 1.5, 1.95) * (0.72 + 0.4 * Math.sin(age * Math.PI)),
				lift: 1.05 - age * 1.15,
				droop: between(r, 1.15, 1.7),
				wide: size * between(r, 0.5, 0.62),
				fingers: 11,
				curl: between(r, -0.5, 0.5),
				hang: 0.35 + age * 0.7,
				slim: 0.21
			},
			old ? greens.olive : colors,
			r,
			0.14 - age * 0.3
		);
	}
	const nuts = Math.floor(r() * 5);
	const bend = bending(0.16 * h, h);
	plant(b, x, y, z, g, bend, 1, () =>
		b.swaying(bend(h), () => {
			for (let i = 0; i < nuts; i++) {
				const p = around(turn + i * 1.7, 0.15 * size, -0.13 - (i % 2) * 0.07).add(top);
				b.ball(0.1 * size, i % 3 ? '#8a5c33' : ink.fruit, p.x, p.y, p.z, 1);
			}
		})
	);
}

const crowns = ['round', 'umbrella', 'tiers'] as const;

/** A broad tree. Its trunk forks into boughs, and each of them carries a cloud of leaves. */
export function canopy(
	b: Batch,
	x: number,
	z: number,
	s: number,
	rand: Rand,
	y = 0,
	shape: (typeof crowns)[number] = crowns[Math.floor(rand() * 3)],
	blossom?: Greens
) {
	const r = own(rand);
	const g = new Growth();
	const lean = r() * 6;
	const colors = [greens.jade, greens.moss, greens.lime, greens.jade][Math.floor(r() * 4)];
	const turn = r() * 6;
	const puffs: [at: Vector3, size: Vector3][] = [];
	const add = (a: number, out: number, high: number, wide: number, tall: number) =>
		puffs.push([around(a, out, high), new Vector3(wide, tall, wide * between(r, 0.85, 1.1))]);
	if (shape === 'round') {
		const n = 4 + Math.floor(r() * 2);
		for (let i = 0; i < n; i++)
			add(
				turn + (i / n) * 6.28 + between(r, -0.3, 0.3),
				between(r, 0.5, 0.82),
				between(r, 1.4, 1.95),
				between(r, 0.46, 0.66),
				between(r, 0.4, 0.52)
			);
		add(turn + r() * 6, between(r, 0.1, 0.3), between(r, 2.2, 2.4), between(r, 0.5, 0.64), 0.46);
		add(turn + r() * 6, between(r, 0.4, 0.6), between(r, 2.0, 2.2), between(r, 0.36, 0.46), 0.36);
	} else if (shape === 'umbrella') {
		const n = 5 + Math.floor(r() * 2);
		for (let i = 0; i < n; i++)
			add(
				turn + (i / n) * 6.28 + between(r, -0.25, 0.25),
				between(r, 0.68, 1.02),
				between(r, 1.9, 2.2),
				between(r, 0.46, 0.62),
				between(r, 0.24, 0.32)
			);
		add(turn, 0.18, 2.42, 0.66, 0.32);
	} else {
		for (const [high, n, out, wide] of [
			[1.25, 3, 0.72, 0.46],
			[1.8, 3, 0.52, 0.45],
			[2.28, 2, 0.24, 0.4]
		])
			for (let i = 0; i < n; i++)
				add(
					turn + high * 2 + (i / n) * 6.28 + between(r, -0.35, 0.35),
					out * between(r, 0.8, 1.25),
					high + between(r, -0.12, 0.12),
					wide * between(r, 0.85, 1.2),
					0.25
				);
		add(0, 0, 2.62, 0.3, 0.27);
	}
	const fork = around(
		lean,
		between(r, 0.08, 0.24),
		shape === 'tiers' ? 1.7 : between(r, 0.95, 1.25)
	);
	const skin = furrows(r() < 0.5 ? bark.light : bark.grey, bark.dark);
	g.tube(
		[new Vector3(0, -0.06, 0), around(lean + 2.4, between(r, 0.05, 0.14), fork.y * 0.5), fork],
		rooted(0.17, 0.4, 1.5, 4 + Math.floor(r() * 2), r() * 6),
		skin,
		10,
		6
	);
	for (const [at, size] of puffs) {
		const start = fork
			.clone()
			.multiplyScalar(shape === 'tiers' ? Math.min(1, (at.y - 0.25) / fork.y) : 0.97);
		const mid = start
			.clone()
			.lerp(at, 0.5)
			.setY(start.y + (at.y - start.y) * between(r, 0.3, 0.5));
		g.tube(
			[start, mid, at],
			(t) => 0.085 * (1 - 0.6 * t),
			(t, a) => skin(0.5 + t / 2, a),
			5,
			3
		);
		g.puff(at, size, colors, r, {
			bloom: blossom,
			leaves: Math.round(38 + size.x * size.y * 105),
			long: between(r, 0.29, 0.34),
			sun: (at.y - 1.9) * 0.14
		});
	}
	plant(b, x, y, z, g, bending(0.32 * s, 2.7), s);
}

/** A flame tree: a wide, flat crown covered in coral blossom. */
export const flameTree = (b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) =>
	canopy(b, x, z, s, rand, y, 'umbrella', ['#7c2340', '#d1493f', '#ff7a5c', '#ffbd7a']);

/** A tree fern: a dark shaggy trunk under a wheel of lacy leaves, with new ones still rolled up. */
export function treeFern(b: Batch, x: number, z: number, h: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const lean = r() * 6;
	const top = around(lean, h * between(r, 0.08, 0.22), h);
	g.tube(
		[new Vector3(0, -0.05, 0), around(lean, top.x * 0.1, h * 0.5), top],
		(t, a) => 0.11 + 0.05 * Math.exp(-t * 6) + 0.025 * Math.sin(a * 3 + t * 20) + t * 0.02,
		(t, a) => mix('#3b2a22', '#7d5b38', 0.5 + 0.5 * Math.sin(a * 3 + t * 20)),
		7,
		8
	);
	const n = 9 + Math.floor(r() * 3);
	const turn = r() * 6;
	const size = Math.min(1, 0.55 + h * 0.25);
	for (let i = 0; i < n; i++)
		g.frond(
			top,
			turn + (i / n) * 6.28 + between(r, -0.2, 0.2),
			{
				long: size * between(r, 1.05, 1.35),
				lift: between(r, 0.5, 0.85),
				droop: between(r, 1.1, 1.5),
				wide: size * 0.36,
				fingers: 10,
				curl: between(r, -0.3, 0.3),
				hang: 0.15,
				slim: 0.34
			},
			greens.lime,
			r,
			i % 2 ? 0.04 : -0.1
		);
	for (let i = 0; i < 3; i++) {
		const a = turn + i * 2.1 + 0.4;
		const up = (out: number, high: number) => around(a, out * size, high * size).add(top);
		g.tube(
			[up(0, 0), up(0.1, 0.32), up(0.2, 0.46), up(0.29, 0.38), up(0.22, 0.31)],
			(t) => 0.028 - t * 0.012,
			() => shade(greens.lime, 0.95),
			4,
			7
		);
	}
	plant(b, x, y, z, g, bending(0.18 * h, h));
}

/** A clump of bamboo that leans apart, with leaves in sprays along the upper half. */
export function bamboo(b: Batch, x: number, z: number, h: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const n = 8 + Math.floor(r() * 4);
	const turn = r() * 6;
	for (let i = 0; i < n; i++) {
		const a = turn + i * 2.4;
		const out = 0.07 + 0.035 * i;
		const tall = h * between(r, 0.68, 1.04);
		const tip = tall * between(r, 0.12, 0.3);
		const old = r() < 0.35;
		const rings = 7;
		const curve = g.tube(
			[around(a, out, -0.05), around(a, out + tip * 0.2, tall * 0.5), around(a, out + tip, tall)],
			(t) => 0.05 * (1 - 0.6 * t) + (Math.round(t * rings) % 2) * 0.007,
			(t) =>
				Math.round(t * rings) % 2
					? mix('#d9d58a', '#8cb04c', 0.2)
					: mix(old ? '#c9a95c' : '#6fa845', '#3c7d3c', 0.25 - t * 0.2),
			5,
			rings
		);
		for (let k = 0; k < 18; k++) {
			const t = 0.42 + (k / 17) * 0.58;
			const p = curve.getPointAt(Math.min(1, t));
			const dir = around(k * 2.4 + i, 1, between(r, -0.75, 0.15)).normalize();
			const long = between(r, 0.3, 0.52);
			const c = between(r, 0.45, 0.8);
			g.leaf(
				p,
				dir,
				new Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize(),
				long,
				long * 0.24,
				shade(greens.lime, c - 0.25),
				shade(greens.lime, c + 0.2),
				new Vector3(dir.x * 0.4, 1, dir.z * 0.4),
				true
			);
		}
	}
	plant(b, x, y, z, g, bending(0.24 * h, h));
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
	const r = own(rand);
	const g = new Growth();
	const lean = r() * 6;
	const top = around(lean, 0.45, 5.1);
	const skin = furrows(bark.light, bark.dark, 0.75);
	// The deck and the long bough hold still, because monkeys sit and hang on them.
	const bend = bending(0.42, 7, 4.3);
	const trunk = g.tube(
		[
			new Vector3(0, -0.1, 0),
			around(lean + 2.6, 0.12, 1.5),
			around(lean + 2.2, 0.1, 2.8),
			around(lean, 0.2, 4.1),
			top
		],
		rooted(0.46 * SIZE.plant, 0.45, 1.6, 6, r() * 6, 10),
		skin,
		18,
		14
	);
	const limb = (from: Vector3, to: Vector3, thick: number, sag: number, rings = 5) =>
		g.tube(
			[
				from,
				from
					.clone()
					.lerp(to, 0.35)
					.add(new Vector3(0, -sag, 0)),
				from
					.clone()
					.lerp(to, 0.72)
					.add(new Vector3(0, sag * 0.4, 0)),
				to
			],
			(t) => thick * (1 - 0.6 * t),
			(t, a) => skin(0.4 + t * 0.6, a),
			6,
			rings
		);
	const end = new Vector3(bough[0] - x, bough[1], bough[2] - z);
	const start = trunk.getPointAt(Math.min(0.9, (bough[1] - 0.6) / 5.1));
	const arm = limb(start, end, 0.19, -0.12, 8);
	const colors = r() < 0.5 ? greens.jade : greens.moss;
	const lush = { leaves: 36, long: 0.28 };
	g.puff(end.clone().add(new Vector3(0, 0.3, 0)), new Vector3(0.4, 0.27, 0.4), colors, r, lush);
	const twig = arm.getPointAt(0.6);
	g.puff(
		twig.clone().add(new Vector3(0.1, 0.32, 0.05)),
		new Vector3(0.36, 0.24, 0.34),
		colors,
		r,
		lush
	);
	const hang = (p: Vector3, long: number) => vine(b, x + p.x, p.y, z + p.z, long, bend(p.y));
	for (const t of [0.45, 0.8]) hang(arm.getPointAt(t), 0.8 + r() * 0.7);

	// Boughs of different lengths leave the trunk at different heights, so the crown is no ball.
	// Only the crown and the trunk grow. The deck and the bough stay where the monkeys are.
	const grown = SIZE.plant;
	const n = 9;
	const turn = r() * 6;
	for (let i = 0; i < n; i++) {
		const a = turn + (i / n) * 6.28 + between(r, -0.2, 0.2);
		const from = trunk.getPointAt(between(r, 0.8, 0.97));
		const at = top
			.clone()
			.add(around(a, grown * between(r, 1.05, 1.72), grown * between(r, -0.15, 0.75)));
		limb(from, at, 0.13, 0.12, 4);
		const wide = grown * between(r, 0.62, 0.9);
		g.puff(
			at,
			new Vector3(wide, wide * between(r, 0.62, 0.8), wide),
			i % 4 === 1 ? greens.lime : colors,
			r,
			{
				leaves: Math.round((100 * wide) / grown),
				long: 0.39 * grown
			}
		);
		if (i % 2) hang(at.clone().add(around(a, wide * 0.5, -wide * 0.5)), 0.7 + r());
	}
	for (let i = 0; i < 4; i++) {
		const a = turn + i * 1.57 + between(r, -0.3, 0.3);
		const at = top
			.clone()
			.add(around(a, grown * between(r, 0.4, 0.85), grown * between(r, 0.95, 1.35)));
		const wide = grown * between(r, 0.6, 0.82);
		g.puff(at, new Vector3(wide, wide * 0.72, wide), colors, r, {
			leaves: 78,
			long: 0.38 * grown,
			sun: 0.1
		});
	}
	b.add(g.done(bend), null, x, 0, z);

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

/**
 * A vine that hangs from `y` in a loose wave, with leaves that get smaller towards its end.
 * `held` is how far the wind bends what it hangs from.
 */
export function vine(b: Batch, x: number, y: number, z: number, length: number, held = 0) {
	const g = new Growth();
	length *= SIZE.plant;
	// The same spot always gives the same vine, so this needs no random numbers.
	const seed = x * 3.1 + z * 5.7;
	const wave = (d: number) =>
		new Vector3(
			Math.sin(d * 3.2 + seed) - Math.sin(seed),
			0,
			Math.cos(d * 2.7 + seed) - Math.cos(seed)
		)
			.multiplyScalar(0.045)
			.setY(-d);
	const steps = Math.max(2, Math.round(length / 0.35));
	g.tube(
		Array.from({ length: steps + 1 }, (_, i) => wave((i / steps) * length)),
		(t) => 0.017 * (1.1 - 0.6 * t),
		() => mix('#2c8a4e', '#4b3527', 0.4),
		3,
		steps
	);
	const n = Math.round(length / 0.1);
	for (let i = 0; i < n; i++) {
		const t = (i + 0.3) / n;
		const dir = around(i * 2.4 + seed, 1, -0.75).normalize();
		const long = 0.25 * (1.15 - 0.5 * t) * (0.85 + 0.3 * Math.abs(Math.sin(i * 7.1 + seed)));
		const k = 0.45 + 0.3 * Math.sin(i * 3.7 + seed);
		const colors = i % 5 === 2 ? greens.lime : greens.moss;
		g.leaf(
			wave(t * length),
			dir,
			around(i * 2.4 + seed, 0.75, 1).normalize(),
			long,
			long * 0.72,
			shade(colors, k - 0.1),
			shade(colors, k + 0.25),
			around(i * 2.4 + seed, 0.7, 0.8),
			true
		);
	}
	b.add(
		g.done((d) => held + Math.min(0.5, length * 0.25) * (-d / length) ** 1.5),
		null,
		x,
		y,
		z
	);
}

/** A fern: arching leaves of small fingers, longer on one side than on the other. */
export function fern(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const turn = r() * 6;
	const n = 7 + Math.floor(r() * 3);
	const colors = r() < 0.5 ? greens.lime : greens.moss;
	for (let i = 0; i < n; i++)
		g.frond(
			new Vector3(),
			turn + i * 2.4,
			{
				long: s * between(r, 0.6, 0.95),
				lift: between(r, 0.75, 1.25),
				droop: between(r, 1.3, 1.9),
				wide: s * 0.24,
				fingers: 7,
				curl: between(r, -0.5, 0.5),
				hang: 0.1,
				slim: 0.42
			},
			colors,
			r,
			i % 3 ? 0.05 : -0.12
		);
	plant(b, x, y, z, g, bending(0.1 * s, 0.7 * s));
}

/** Banana plant: long paddles that the wind has torn, and a few bananas over a purple bud. */
export function banana(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const lean = r() * 6;
	const sprout = s < 0.6;
	const top = around(lean, 0.12, 0.92);
	g.tube(
		[new Vector3(0, -0.04, 0), around(lean, 0.03, 0.5), top],
		(t) => 0.125 - 0.055 * t,
		(t, a) =>
			mix(shade(greens.lime, 0.55 + t * 0.4), '#8a6a3e', 0.3 + 0.3 * Math.sin(a * 2 + 1) - t * 0.3),
		sprout ? 5 : 7,
		sprout ? 2 : 4
	);
	const turn = r() * 6;
	const n = sprout ? 5 : 7 + Math.floor(r() * 2);
	// The bananas hang on the side first seen, and the leaves part around them.
	const a = Math.PI / 4 + between(r, -0.5, 0.5);
	const part = (to: number) => {
		const off = Math.atan2(Math.sin(to - a), Math.cos(to - a));
		return sprout ? to : a + Math.sign(off) * (0.75 + Math.abs(off) * (1 - 0.75 / Math.PI));
	};
	for (let i = 0; i < n; i++) {
		const age = (i + 0.5) / n;
		g.blade(
			top,
			part(turn + i * 2.4 + between(r, -0.2, 0.2)),
			{
				long: between(r, 1.05, 1.4),
				lift: 1.2 - age * 0.8,
				droop: between(r, 1.2, 1.7),
				wide: between(r, 0.4, 0.5),
				parts: sprout ? 4 : 8,
				torn: sprout ? 0 : 0.15 + age * 0.6,
				curl: between(r, -0.35, 0.35),
				stalk: sprout ? 0 : 0.12
			},
			i % 3 === 2 ? greens.moss : greens.lime,
			r,
			0.1 - age * 0.22
		);
	}
	b.at(
		x,
		y,
		z,
		0,
		() => {
			const bend = bending(0.3 * s, 1);
			b.add(g.done(bend), null);
			if (sprout) return;
			b.swaying(bend(0.9), () => {
				const p = (out: number, high: number) => around(a, out, high).add(top).toArray();
				b.rod(p(0, 0), p(0.34, 0.02), 0.022, '#7a9a45', 4);
				b.rod(p(0.34, 0.02), p(0.4, -0.5), 0.02, '#7a9a45', 4);
				// Hanging by their stalks, each clear of the next
				for (let i = 0; i < 3; i++) {
					const way = a + (i - 1) * 1.9;
					const spot = around(way, 0.09, -0.24)
						.add(around(a, 0.37, 0))
						.add(top);
					b.banana(0.19, spot.x, spot.y, spot.z, [0, way - 1.57, -1.35]);
				}
				b.cyl(0.055, 0.005, 0.17, '#7b2b57', ...(p(0.41, -0.66) as [number, number, number]), 6);
			});
		},
		s * SIZE.plant
	);
}

/** A low bush of small leaves, with fruit or flowers. */
export function bush(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const colors = [greens.jade, greens.moss, greens.sea, greens.lime][Math.floor(r() * 4)];
	const dots = [ink.fruit, ink.flower, '#f6e7f0', ink.fruit][Math.floor(r() * 4)];
	const fruit: Vector3[] = [];
	const turn = r() * 6;
	const n = 3 + Math.floor(r() * 2);
	for (let i = 0; i <= n; i++) {
		const mid = i === n;
		const wide = s * between(r, 0.24, 0.36);
		const at = around(
			turn + (i / n) * 6.28,
			mid ? 0 : s * between(r, 0.22, 0.34),
			s * (mid ? 0.4 : between(r, 0.18, 0.24))
		);
		g.puff(at, new Vector3(wide, wide * 0.85, wide), colors, r, {
			leaves: 30,
			long: s * 0.21,
			sun: mid ? 0.12 : 0
		});
		for (let k = 0; k < 3; k++) {
			const p = around(r() * 6, wide * 0.72, wide * 0.72).add(at);
			fruit.push(p);
		}
	}
	const bend = bending(0.08 * s, 0.7 * s);
	plant(b, x, y, z, g, bend, 1, () => {
		for (const p of fruit) b.swaying(bend(p.y), () => b.ball(0.05 * s, dots, p.x, p.y, p.z, 0));
	});
}

/** Elephant ears: big heart-shaped leaves on long stalks. */
export function bigLeaf(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const turn = r() * 6;
	const n = 8 + Math.floor(r() * 4);
	const colors = r() < 0.5 ? greens.sea : greens.jade;
	for (let i = 0; i < n; i++)
		g.blade(
			new Vector3(),
			turn + i * 2.4,
			{
				long: s * between(r, 0.85, 1.3),
				lift: between(r, 1.05, 1.45),
				droop: between(r, 1.7, 2.3),
				wide: s * between(r, 0.42, 0.6),
				parts: 7,
				stalk: 0.44,
				heart: true,
				curl: between(r, -0.3, 0.3)
			},
			colors,
			r,
			between(r, -0.1, 0.2)
		);
	plant(b, x, y, z, g, bending(0.18 * s, s));
}

/** Tall grass with a few flowers in it. */
export function flowers(b: Batch, x: number, z: number, s: number, rand: Rand, y = 0) {
	const r = own(rand);
	const g = new Growth();
	const heads: Vector3[] = [];
	const petal = ['#ff7a5c', '#ffd15c', '#f7b4d2', '#f7efd9'][Math.floor(r() * 4)];
	for (let i = 0; i < 11; i++)
		g.leaf(
			around(r() * 6, 0.09 * s, 0),
			around(i * 2.4, between(r, 0.25, 0.6), 1).normalize(),
			around(i * 2.4, -1, 0.5).normalize(),
			s * between(r, 0.26, 0.46),
			0.05 * s,
			shade(greens.moss, 0.3),
			shade(greens.lime, 0.8),
			new Vector3(0, 1, 0),
			true
		);
	for (let i = 0; i < 4; i++) {
		const head = around(i * 1.7 + r(), s * between(r, 0.08, 0.26), s * between(r, 0.32, 0.55));
		g.tube(
			[
				new Vector3(),
				head
					.clone()
					.multiplyScalar(0.5)
					.setY(head.y * 0.6),
				head
			],
			() => 0.011 * s,
			() => shade(greens.moss, 0.6),
			3,
			2
		);
		for (let k = 0; k < 5; k++) {
			const way = around(k * 1.257 + i, 1, 0.3).normalize();
			g.leaf(
				head,
				way,
				around(k * 1.257 + i, -0.3, 1).normalize(),
				0.12 * s,
				0.1 * s,
				mix(petal, '#ffffff', 0),
				mix(petal, '#ffffff', 0.25),
				new Vector3(0, 1, 0),
				true
			);
		}
		heads.push(head);
	}
	const bend = bending(0.2 * s, 0.55 * s);
	plant(b, x, y, z, g, bend, 1, () => {
		for (const p of heads)
			b.swaying(bend(p.y), () => b.ball(0.032 * s, ink.gold, p.x, p.y + 0.015, p.z, 0));
	});
}

/** Broad-leaved plant in a pot, for indoors. */
export function potted(b: Batch, x: number, y: number, z: number, s: number, pot = ink.woodTop) {
	s *= SIZE.plant;
	b.cyl(0.2 * s, 0.14 * s, 0.32 * s, pot, x, y, z, 10);
	b.cyl(0.22 * s, 0.22 * s, 0.05 * s, ink.woodDark, x, y + 0.29 * s, z, 10);
	const g = new Growth();
	const r = own(() => Math.abs(Math.sin(x * 12.9 + z * 78.2)));
	for (let i = 0; i < 9; i++)
		g.blade(
			new Vector3(0, 0.3 * s, 0),
			i * 2.4 + r(),
			{
				long: s * between(r, 0.5, 0.85),
				lift: between(r, 0.9, 1.45),
				droop: between(r, 0.9, 1.6),
				wide: s * between(r, 0.17, 0.25),
				parts: 5,
				stalk: 0.2
			},
			i % 3 ? greens.moss : greens.lime,
			r,
			between(r, -0.05, 0.2)
		);
	b.add(g.done(), null, x, y, z);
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
