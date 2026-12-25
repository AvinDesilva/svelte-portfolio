import {
	BufferAttribute,
	BufferGeometry,
	CatmullRomCurve3,
	ExtrudeGeometry,
	Shape,
	Vector3
} from 'three';
import { Batch, ink, seeded } from './kit';
import { banana, bush, canopy, fern, mushrooms, palm, vine } from './plants';

/** Where each building stands. The two halves of the island are centred on them. */
export const WORKSHOP = new Vector3(-8.5, 0, 1.5);
export const LIBRARY = new Vector3(8.5, 0, -1.5);

/** Heights of the stone ledge around the island and of the sea. */
const LEDGE = -0.4;
export const SEA = -2.5;
const CELL = 1.45;
const LOBE = 11.9;

/** Distance from the middle of the island to the sea: two round halves, like a brain. */
export function edge(angle: number) {
	const dx = Math.cos(angle);
	const dz = Math.sin(angle);
	const reach = [WORKSHOP, LIBRARY].map((c) => {
		const along = dx * c.x + dz * c.z;
		return along + Math.sqrt(along * along - c.lengthSq() + LOBE * LOBE);
	});
	const sharp = 1.2;
	return Math.log(Math.exp(reach[0] * sharp) + Math.exp(reach[1] * sharp)) / sharp;
}

/** The grassy top is a jagged shape a little inside the ledge. */
const corners = (() => {
	const rand = seeded(4);
	return Array.from({ length: 46 }, (_, i) => {
		const a = (i / 46) * Math.PI * 2;
		return [a, edge(a) - 1.15 - rand() * 0.95];
	});
})();

function lawn(shrink = 0) {
	const s = new Shape();
	corners.forEach(([a, r], i) =>
		// The shape is drawn flat and then laid down, which flips its second axis.
		s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (r - shrink), -Math.sin(a) * (r - shrink))
	);
	s.closePath();
	return s;
}

export const riverEnd = new Vector3(0.4, 0, edge(Math.PI / 2) - 0.55);

export const river = new CatmullRomCurve3([
	new Vector3(2.6, 0, -6.6),
	new Vector3(0.4, 0, -5.8),
	new Vector3(-0.4, 0, -4.2),
	new Vector3(1.3, 0, -2.2),
	new Vector3(0.2, 0, 0.2),
	new Vector3(-1, 0, 2.2),
	new Vector3(0, 0, 4.4),
	new Vector3(0.9, 0, 6.2),
	riverEnd
]);

/** The walk from the library's door, over the bridge, to the workshop's door. */
export const walk = new CatmullRomCurve3([
	new Vector3(5.5, 0, 0.6),
	new Vector3(5.5, 0, 3),
	new Vector3(4.2, 0, 4.3),
	new Vector3(2, 0, 4.4),
	new Vector3(-1.8, 0, 4.4),
	new Vector3(-2.9, 0, 3.8),
	new Vector3(-3.6, 0, 3),
	new Vector3(-5, 0, 3)
]);

/** Height of the ground along the walk: the bridge arches over the river. */
export function walkHeight(x: number) {
	const hump = Math.abs(x) < 2.1 ? Math.cos((x / 2.1) * (Math.PI / 2)) * 0.6 : 0;
	const indoors = x > 5.4 || x < -3.5 ? 0.12 : 0;
	return hump + indoors + 0.06;
}

function ribbon(curve: CatmullRomCurve3, width: (t: number) => number, y: number, steps = 60) {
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
		const [a, b] = side(i / steps);
		const [c, d] = side((i + 1) / steps);
		for (const p of [a, b, c, b, d, c]) pos.push(p.x, y, p.z);
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.computeVertexNormals();
	return g;
}

/** Square stone pillars that make the ledge, step down at the rim and stand alone in the sea. */
function pillars(b: Batch, deep: Batch, foam: Batch) {
	const rand = seeded(9);
	const n = 17;
	const tops = new Map<string, number>();
	const loose: { x: number; z: number; y: number }[] = [];
	for (let i = -n; i < n; i++)
		for (let j = -n; j < n; j++) {
			const x = (i + 0.5) * CELL;
			const z = (j + 0.5) * CELL;
			const gap = edge(Math.atan2(z, x)) - Math.hypot(x, z);
			const chance = rand();
			// Leave the waterfall a clear drop.
			if (Math.abs(x - 0.4) < 1.7 && z > riverEnd.z + 0.7) continue;
			if (gap > 0.75) tops.set(`${i},${j}`, LEDGE);
			else if (gap > -0.35 && chance < 0.72)
				tops.set(`${i},${j}`, chance < 0.3 ? LEDGE : LEDGE - 0.3 - rand() * 1.1);
			else if (gap > -2.6 && gap < -0.9 && chance < 0.13) {
				const y = -0.8 - rand() * 0.9;
				tops.set(`${i},${j}`, y);
				loose.push({ x, z, y });
			}
		}
	const h = CELL / 2;
	for (const [key, top] of tops) {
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
			const next = tops.get(`${i + di},${j + dj}`);
			if (next !== undefined && next >= top) continue;
			// The two ends of this side, so that the face looks outwards.
			const ax = x + di * h - dj * h;
			const az = z + dj * h + di * h;
			const bx = x + di * h + dj * h;
			const bz = z + dj * h - di * h;
			const face = (into: Batch, y1: number, y0: number, color: string, low?: string, out = 0) => {
				const ox = di * out;
				const oz = dj * out;
				into.quad(
					[ax + ox, y0, az + oz],
					[bx + ox, y0, bz + oz],
					[bx + ox, y1, bz + oz],
					[ax + ox, y1, az + oz],
					color,
					low
				);
			};
			face(b, top, next ?? SEA, ink.rock, next === undefined ? ink.rockDeep : undefined);
			const e = 0.17;
			b.quad(
				[ax, top + 0.006, az],
				[bx, top + 0.006, bz],
				[bx - di * e, top + 0.006, bz - dj * e],
				[ax - di * e, top + 0.006, az - dj * e],
				ink.rimEdge
			);
			if (next !== undefined) continue;
			face(deep, SEA, SEA - 1.5 - (top - LEDGE) * 0.4, '#ffffff');
			// Bright water where the sea meets the stone
			const cuts = 3;
			let last = 0.18 + rand() * 0.2;
			for (let k = 0; k < cuts; k++) {
				const now = 0.12 + rand() * 0.34;
				const at = (t: number, y: number, o: number): [number, number, number] => [
					ax + (bx - ax) * t + di * o,
					y,
					az + (bz - az) * t + dj * o
				];
				const [t0, t1] = [k / cuts, (k + 1) / cuts];
				foam.quad(
					at(t0, SEA - 0.1, 0.02),
					at(t1, SEA - 0.1, 0.02),
					at(t1, SEA + now, 0.02),
					at(t0, SEA + last, 0.02),
					'#12a9d0',
					'#0b6f9e'
				);
				foam.quad(
					at(t0, SEA + last - 0.01, 0.04),
					at(t1, SEA + now - 0.01, 0.04),
					at(t1, SEA + now + 0.045, 0.04),
					at(t0, SEA + last + 0.045, 0.04),
					ink.white
				);
				last = now;
			}
			if (rand() < 0.6) {
				const o = 0.25 + rand() * 0.3;
				const m = (t: number, w: number): [number, number, number] => [
					ax + (bx - ax) * t + di * (o + w),
					SEA,
					az + (bz - az) * t + dj * (o + w)
				];
				foam.quad(
					m(0.1, 0.07),
					m(0.9, 0.05),
					m(0.9, 0),
					m(0.1, 0),
					rand() < 0.4 ? ink.white : '#1f8fb8'
				);
			}
		}
	}
	return loose;
}

/** Long brushstrokes that circle the island on the water. */
export function swirls(b: Batch) {
	const rand = seeded(31);
	for (let i = 0; i < 74; i++) {
		const from = rand() * Math.PI * 2;
		const span = 0.05 + rand() * 0.17;
		const out = 1 + rand() ** 1.4 * 5;
		const thick = 0.05 + rand() * 0.12;
		const color = ['#1a7ba6', '#125a84', '#0f4a72', '#2aa3c8'][Math.floor(rand() * 4)];
		const steps = 7;
		const at = (k: number, s: number): [number, number, number] => {
			const t = k / steps;
			const a = from + span * t;
			const r =
				edge(a) + out + Math.sin(t * Math.PI) * 0.25 + (s * thick * Math.sin(Math.PI * t)) / 2;
			return [Math.cos(a) * r, SEA - 0.02, Math.sin(a) * r];
		};
		for (let k = 0; k < steps; k++) b.quad(at(k, 1), at(k, -1), at(k + 1, -1), at(k + 1, 1), color);
	}
}

function letterA() {
	const s = new Shape();
	for (const [i, [x, y]] of [
		[-2.1, 0],
		[-0.75, 5.4],
		[0.75, 5.4],
		[2.1, 0],
		[0.85, 0],
		[0.56, 1.25],
		[-0.56, 1.25],
		[-0.85, 0]
	].entries())
		s[i ? 'lineTo' : 'moveTo'](x, y);
	s.closePath();
	const hole = new Shape();
	hole.moveTo(-0.32, 2.3);
	hole.lineTo(0.32, 2.3);
	hole.lineTo(0, 3.9);
	hole.closePath();
	s.holes.push(hole);
	return new ExtrudeGeometry(s, { depth: 1.25, bevelEnabled: false });
}

/** An overgrown step temple. The river starts at its foot. */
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

export function land(b: Batch, deep: Batch, foam: Batch, glow: Batch) {
	const lay = [-Math.PI / 2, 0, 0] as [number, number, number];
	const rand = seeded(11);
	const loose = pillars(b, deep, foam);
	b.add(
		new ExtrudeGeometry(lawn(), { depth: 0.42, bevelEnabled: false }),
		ink.earth,
		0,
		-0.43,
		0,
		lay
	);
	b.add(
		new ExtrudeGeometry(lawn(0.02), { depth: 0.06, bevelEnabled: false }),
		ink.grass,
		0,
		-0.055,
		0,
		lay
	);

	// Lighter and darker patches, then blades of grass
	const inLawn = (inset: number): [number, number] => {
		const a = rand() * Math.PI * 2;
		const r = (edge(a) - 2.1 - inset) * Math.sqrt(rand());
		return [Math.cos(a) * r, Math.sin(a) * r];
	};
	for (let i = 0; i < 60; i++) {
		const [x, z] = inLawn(0.9);
		b.cyl(
			0.4 + rand(),
			0.4 + rand(),
			0.004,
			i % 3 ? ink.grassLight : ink.grassDark,
			x,
			0.006 + i * 0.0002,
			z,
			7,
			[0, rand() * 6, 0]
		);
	}
	for (let i = 0; i < 420; i++) {
		const [x, z] = inLawn(0.1);
		b.cyl(0, 0.03, 0.12 + rand() * 0.16, i % 3 ? ink.grassDark : '#58d5e6', x, 0, z, 3, [
			rand() * 0.5 - 0.25,
			0,
			rand() * 0.5 - 0.25
		]);
	}

	// The river, and where it falls into the sea
	const wide = (t: number) => 1.05 + 0.3 * Math.sin(t * 17);
	b.add(
		ribbon(river, (t) => wide(t) + 0.42, 0.022),
		ink.earth
	);
	b.add(
		ribbon(river, (t) => wide(t) + 0.12, 0.03),
		ink.foam
	);
	b.add(ribbon(river, wide, 0.036), ink.river);
	const fall = wide(1);
	foam.box(fall, -SEA + 0.06, 0.1, '#17b2d6', riverEnd.x, SEA, riverEnd.z + 0.95);
	foam.box(fall, 0.05, 1.05, '#17b2d6', riverEnd.x, 0, riverEnd.z + 0.45);
	for (let i = 0; i < 5; i++)
		foam.box(
			0.05,
			1 + rand(),
			0.02,
			ink.white,
			riverEnd.x - 0.4 + i * 0.2,
			SEA + rand() * 0.9,
			riverEnd.z + 1.02
		);
	for (let i = 0; i < 9; i++)
		foam.ball(
			0.12 + rand() * 0.14,
			ink.white,
			riverEnd.x - 0.6 + i * 0.15,
			SEA,
			riverEnd.z + 1.1 + rand() * 0.2,
			1
		);

	b.add(
		ribbon(walk, () => 1.15, 0.02),
		ink.sand
	);
	for (const c of [WORKSHOP, LIBRARY]) {
		b.box(11.5, 0.05, 9.5, ink.sand, c.x, 0, c.z);
		for (let i = 0; i < 22; i++) {
			const s = rand() > 0.5 ? 1 : -1;
			b.cyl(0.24, 0.26, 0.03, ink.sandLight, c.x + (rand() - 0.5) * 11, 0.045, c.z + s * 4.42, 6);
		}
	}

	// Rope bridge
	for (let i = 0; i < 15; i++) {
		const x = -2.1 + i * 0.3;
		b.box(
			0.25,
			0.08,
			1.3 + (i % 3) * 0.08,
			i % 2 ? ink.woodLight : ink.woodTop,
			x,
			walkHeight(x) - 0.08,
			4.4
		);
	}
	for (const z of [3.76, 5.04])
		for (const x of [-2.1, -1.05, 0, 1.05, 2.1]) {
			b.cyl(0.06, 0.07, 0.7, ink.bamboo, x, walkHeight(x) - 0.08, z, 7);
			if (x > 2) continue;
			const rise = walkHeight(x + 1.05) - walkHeight(x);
			for (const y of [0.3, 0.56])
				b.box(
					Math.hypot(1.05, rise),
					0.045,
					0.045,
					ink.sandLight,
					x + 0.525,
					walkHeight(x) + y + rise / 2 - 0.03,
					z,
					[0, 0, Math.atan2(rise, 1.05)]
				);
		}

	temple(b, glow, 4, -8.7);
	b.box(4.8, 0.14, 1.9, ink.stoneDark, -5, 0, -5.9);
	b.add(letterA(), ink.orange, -5, 0.14, -6.5);
	for (const [x, y, l] of [
		[-5.6, 5.5, 1.7],
		[-5.35, 5.5, 0.9],
		[-4.4, 5.5, 2.3],
		[-4.6, 5.5, 1.1]
	])
		vine(b, x, y, -5.2, l);
	for (const [x, l] of [
		[-5.3, 1],
		[-4.8, 1.4]
	])
		vine(b, x, 1.4, -5.2, l * 0.7);

	cart(b, -6.6, 8.5, 0.5);
	for (let i = 0; i < 6; i++) {
		const row = i < 3 ? 0 : i < 5 ? 1 : 2;
		const col = i - [0, 3, 5][row];
		b.cyl(
			0.2,
			0.2,
			2.4,
			i % 2 ? ink.wood : ink.bark,
			-11.1,
			0.2 + row * 0.34 - 1.2,
			7.4 + col * 0.42 + row * 0.21,
			9,
			[0, 0, Math.PI / 2]
		);
		b.cyl(
			0.15,
			0.15,
			2.42,
			ink.woodLight,
			-11.1,
			0.2 + row * 0.34 - 1.21,
			7.4 + col * 0.42 + row * 0.21,
			9,
			[0, 0, Math.PI / 2]
		);
	}

	// The banana garden, from sprout to plant
	for (let i = 0; i < 6; i++) {
		const x = 8.6 + (i % 3) * 1.75;
		const z = 5 + Math.floor(i / 3) * 1.6;
		b.box(1.45, 0.1, 1.3, ink.earth, x, 0, z);
		for (let k = 0; k < 4; k++)
			banana(
				b,
				x - 0.36 + (k % 2) * 0.72,
				z - 0.32 + Math.floor(k / 2) * 0.64,
				0.24 + i * 0.075,
				rand,
				0.1
			);
	}

	// Jungle
	const box = (x: number, z: number, cx: number, cz: number, w: number, d: number) =>
		Math.abs(x - cx) < w && Math.abs(z - cz) < d;
	const taken = (x: number, z: number) =>
		box(x, z, WORKSHOP.x, WORKSHOP.z, 6.3, 5.3) ||
		box(x, z, LIBRARY.x, LIBRARY.z, 6.3, 5.3) ||
		box(x, z, 10.3, 5.8, 3.2, 1.9) ||
		box(x, z, -5, -5.6, 2.9, 1.6) ||
		box(x, z, 3.4, 6.9, 1.7, 1.7) ||
		box(x, z, 4, -8.7, 3.1, 3.2) ||
		box(x, z, -6.6, 8.5, 1.6, 1.8) ||
		box(x, z, -11.1, 7.9, 1.7, 1.1) ||
		box(x, z, -2.6, 7.3, 0.9, 0.9);
	const water = river.getPoints(40);
	const path = walk.getPoints(30);
	const clear = (x: number, z: number, gap: number) =>
		!taken(x, z) && ![...water, ...path].some((p) => Math.hypot(p.x - x, p.z - z) < gap);
	const placed: [number, number][] = [];
	for (let tries = 0; tries < 900 && placed.length < 40; tries++) {
		const [x, z] = inLawn(0);
		if (!clear(x, z, 1.25) || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.35))
			continue;
		// Tall trees only behind the buildings as first seen, so they never hide the rooms.
		const front = x + z > 3.5;
		const beforeA = Math.abs(x - z - 0.5) < 3.2 && x + z > -11 && x + z < -1;
		const kind = placed.length % 4;
		if (kind === 0)
			palm(b, x, z, front ? 1.7 + rand() * 0.5 : beforeA ? 1.5 : 3 + rand() * 1.3, rand);
		else if (kind === 1) canopy(b, x, z, front || beforeA ? 0.6 : 1 + rand() * 0.55, rand);
		else if (kind === 2) banana(b, x, z, front ? 0.95 : 1.35, rand);
		else palm(b, x, z, front || beforeA ? 1.3 : 2.2 + rand(), rand);
		placed.push([x, z]);
	}
	for (let i = 0, n = 0; i < 400 && n < 46; i++) {
		const [x, z] = inLawn(-0.2);
		if (!clear(x, z, 0.95)) continue;
		if (n % 4 === 3) mushrooms(glow, b, x, z);
		else if (n % 4 === 1) bush(b, x, z, 0.8 + rand() * 0.4, rand);
		else fern(b, x, z, 0.8 + rand() * 0.5, rand);
		n++;
	}
	// Trees and rocks on the pillars out in the sea
	loose.forEach((p, i) => {
		if (i % 3 === 0) palm(b, p.x, p.z, 1.6 + rand(), rand, p.y);
		else if (i % 3 === 1) canopy(b, p.x, p.z, 0.62, rand, p.y);
		else fern(b, p.x, p.z, 0.9, rand, p.y);
	});
	for (let i = 0; i < 16; i++) {
		const [x, z] = inLawn(-0.4);
		if (clear(x, z, 0.9)) b.ball(0.2 + rand() * 0.25, '#1b6f97', x, 0.05, z, 0, '#0d4d76');
	}
}
