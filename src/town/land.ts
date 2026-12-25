import {
	CatmullRomCurve3,
	BufferAttribute,
	BufferGeometry,
	ConeGeometry,
	ExtrudeGeometry,
	Shape,
	Vector3
} from 'three';
import { Batch, ink, seeded } from './kit';

/** Where each building stands. The two halves of the island are centred on them. */
export const WORKSHOP = new Vector3(-8.5, 0, 1.5);
export const LIBRARY = new Vector3(8.5, 0, -1.5);

const LOBE = 11.4;

/** Distance from the middle of the island to its edge: two round lobes with a scalloped rim, like a brain. */
export function edge(angle: number) {
	const dx = Math.cos(angle);
	const dz = Math.sin(angle);
	const reach = [WORKSHOP, LIBRARY].map((c) => {
		const along = dx * c.x + dz * c.z;
		return along + Math.sqrt(along * along - c.lengthSq() + LOBE * LOBE);
	});
	const sharp = 1.2;
	const r = Math.log(Math.exp(reach[0] * sharp) + Math.exp(reach[1] * sharp)) / sharp;
	return r - 0.5 + 0.75 * Math.sqrt(Math.abs(Math.sin(angle * 9 + 0.4)));
}

function island(scale: number) {
	const shape = new Shape();
	const steps = 360;
	for (let i = 0; i < steps; i++) {
		const a = (i / steps) * Math.PI * 2;
		const r = edge(a) * scale;
		// The shape is drawn flat and then laid down, which flips its second axis.
		shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r);
	}
	shape.closePath();
	return shape;
}

const frontAngle = Math.PI / 2;
export const riverEnd = new Vector3(0, 0, edge(frontAngle));

export const river = new CatmullRomCurve3([
	new Vector3(2.4, 0, -7.2),
	new Vector3(0.2, 0, -6.2),
	new Vector3(-0.4, 0, -4.2),
	new Vector3(1.3, 0, -2.2),
	new Vector3(0.2, 0, 0.2),
	new Vector3(-1, 0, 2.2),
	new Vector3(0, 0, 4.4),
	new Vector3(0.9, 0, 6.6),
	riverEnd.clone().setZ(riverEnd.z + 0.03)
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

function ribbon(curve: CatmullRomCurve3, width: (t: number) => number, y: number, steps = 90) {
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
		for (const v of [a, b, c, b, d, c]) pos.push(v.x, y, v.z);
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.computeVertexNormals();
	return g;
}

function mountain(b: Batch, x: number, z: number, r: number, h: number, seed: number) {
	const rand = seeded(seed);
	const peak = (px: number, pz: number, pr: number, ph: number, color: string) => {
		const g = new ConeGeometry(pr, ph, 7, 3);
		const p = g.attributes.position;
		const nudged = new Map<string, [number, number]>();
		for (let i = 0; i < p.count; i++) {
			const y = p.getY(i);
			if (y > ph / 2 - 0.01) continue;
			const key = [p.getX(i), y, p.getZ(i)].map((v) => Math.round(v * 100)).join();
			let n = nudged.get(key);
			if (!n) nudged.set(key, (n = [0.78 + rand() * 0.44, (rand() - 0.5) * ph * 0.16]));
			p.setXYZ(i, p.getX(i) * n[0], y > -ph / 2 + 0.01 ? y + n[1] : y, p.getZ(i) * n[0]);
		}
		const flat = g.toNonIndexed();
		flat.computeVertexNormals();
		b.add(flat, color, px, ph / 2, pz);
	};
	peak(x, z, r, h, ink.rock);
	peak(x + r * 0.55, z + r * 0.5, r * 0.6, h * 0.55, ink.rockLight);
	peak(x - r * 0.6, z + r * 0.35, r * 0.5, h * 0.42, ink.rockLight);
}

function tree(b: Batch, x: number, z: number, s: number, light: boolean) {
	b.cyl(0.07 * s, 0.1 * s, 1.1 * s, ink.woodDark, x, 0, z, 8);
	b.ball(0.58 * s, light ? ink.leafLight : ink.leaf, x, 1.45 * s, z);
}

function letterA() {
	const s = new Shape();
	s.moveTo(-2.1, 0);
	s.lineTo(-0.75, 5.4);
	s.lineTo(0.75, 5.4);
	s.lineTo(2.1, 0);
	s.lineTo(0.85, 0);
	s.lineTo(0.56, 1.25);
	s.lineTo(-0.56, 1.25);
	s.lineTo(-0.85, 0);
	s.closePath();
	const hole = new Shape();
	hole.moveTo(-0.32, 2.3);
	hole.lineTo(0.32, 2.3);
	hole.lineTo(0, 3.9);
	hole.closePath();
	s.holes.push(hole);
	return new ExtrudeGeometry(s, { depth: 1.25, bevelEnabled: false });
}

function truck(b: Batch, x: number, z: number) {
	b.box(1.1, 0.16, 2.9, ink.dark, x, 0.3, z);
	b.box(1.1, 0.95, 0.95, ink.red, x, 0.42, z + 0.95);
	b.box(1.12, 0.4, 0.5, '#d5eff0', x, 0.87, z + 1.02);
	b.box(1.16, 0.12, 1, ink.red, x, 1.32, z + 0.93);
	b.box(1.1, 0.1, 1.9, ink.woodLight, x, 0.46, z - 0.5);
	for (const s of [-1, 1]) b.box(0.07, 0.35, 1.9, ink.red, x + s * 0.53, 0.46, z - 0.5);
	for (let i = 0; i < 3; i++) b.box(0.24, 0.24, 2.1, ink.wood, x - 0.3 + i * 0.3, 0.56, z - 0.55);
	for (const dx of [-0.52, 0.52])
		for (const dz of [-0.9, 0.95])
			b.cyl(0.27, 0.27, 0.2, ink.dark, x + dx, 0.17, z + dz, 14, [0, 0, Math.PI / 2]);
}

export function land(b: Batch) {
	const grass = new ExtrudeGeometry(island(1), { depth: 0.35, bevelEnabled: false });
	const soil = new ExtrudeGeometry(island(0.985), { depth: 1.5, bevelEnabled: false });
	const under = new ExtrudeGeometry(island(0.93), { depth: 0.8, bevelEnabled: false });
	const lay = [-Math.PI / 2, 0, 0] as [number, number, number];
	b.add(grass, ink.grass, 0, -0.35, 0, lay);
	b.add(soil, ink.soil, 0, -1.85, 0, lay);
	b.add(under, ink.soilDark, 0, -2.65, 0, lay);

	// The river, and where it falls off the front.
	const wide = (t: number) => 1 + 0.35 * Math.sin(t * 17);
	b.add(
		ribbon(river, (t) => wide(t) + 0.35, 0.012),
		ink.soil
	);
	b.add(ribbon(river, wide, 0.024), ink.water);
	const fall = wide(1);
	b.box(fall, 2.9, 0.1, ink.water, riverEnd.x, -2.87, riverEnd.z + 0.04);

	b.add(
		ribbon(walk, () => 1.1, 0.02),
		ink.path
	);
	for (const [w, x, z] of [
		[11.4, WORKSHOP.x, WORKSHOP.z],
		[11.4, LIBRARY.x, LIBRARY.z]
	])
		b.box(w, 0.06, 9.4, ink.path, x, 0, z);

	// Bridge
	for (let i = 0; i < 15; i++) {
		const x = -2.1 + i * 0.3;
		b.box(0.26, 0.09, 1.3, i % 2 ? ink.woodLight : ink.wood, x, walkHeight(x) - 0.08, 4.4);
	}
	for (const z of [3.8, 5])
		for (const x of [-2.1, -1.05, 0, 1.05, 2.1]) {
			b.box(0.09, 0.62, 0.09, ink.woodDark, x, walkHeight(x) - 0.05, z);
			if (x < 2) {
				const h = walkHeight(x + 1.05) - walkHeight(x);
				b.box(
					Math.hypot(1.05, h),
					0.07,
					0.07,
					ink.woodDark,
					x + 0.525,
					walkHeight(x) + 0.5 + h / 2,
					z,
					[0, 0, Math.atan2(h, 1.05)]
				);
			}
		}

	mountain(b, 3.9, -8.6, 2.5, 5.6, 3);
	mountain(b, -11.5, -6.2, 2.4, 5, 8);
	mountain(b, 12.4, -9, 1.9, 3.6, 21);
	b.box(4.8, 0.12, 1.9, ink.soil, -5, 0, -5.9);
	b.add(letterA(), ink.orange, -5, 0.12, -6.5);

	truck(b, -6.5, 8.8);
	for (let i = 0; i < 9; i++) {
		const row = i < 4 ? 0 : i < 7 ? 1 : 2;
		const col = i - [0, 4, 7][row];
		b.cyl(
			0.17,
			0.17,
			2.3,
			i % 2 ? ink.wood : ink.woodLight,
			-11,
			0.17 + row * 0.3 - 1.15,
			7.3 + col * 0.36 + row * 0.18,
			10,
			[0, 0, Math.PI / 2]
		);
	}

	// Ideas planted outside the library
	for (let i = 0; i < 6; i++) {
		const x = 8.6 + (i % 3) * 1.75;
		const z = 4.9 + Math.floor(i / 3) * 1.6;
		b.box(1.45, 0.12, 1.3, ink.soil, x, 0, z);
		for (let k = 0; k < 9; k++) {
			const h = 0.12 + i * 0.055;
			b.cyl(
				0,
				0.09 + i * 0.012,
				h,
				ink.leafLight,
				x - 0.45 + (k % 3) * 0.45,
				0.12,
				z - 0.38 + Math.floor(k / 3) * 0.38,
				6
			);
		}
	}

	const rand = seeded(11);
	const placed: [number, number][] = [];
	const near = (x: number, z: number, c: Vector3, w: number, d: number) =>
		Math.abs(x - c.x) < w && Math.abs(z - c.z) < d;
	const riverPoints = river.getPoints(40);
	const walkPoints = walk.getPoints(30);
	for (let tries = 0; tries < 900 && placed.length < 38; tries++) {
		const a = rand() * Math.PI * 2;
		const r = edge(a) * Math.sqrt(rand()) - 0.9;
		const x = Math.cos(a) * r;
		const z = Math.sin(a) * r;
		if (
			near(x, z, WORKSHOP, 6.4, 5.3) ||
			near(x, z, LIBRARY, 6.4, 5.3) ||
			(x > 7 && x < 13.8 && z > 3.5 && z < 7.8) ||
			(x < -5 && x > -13 && z > 6 && z < 10.8) ||
			near(x, z, new Vector3(-5, 0, -5), 3.2, 2.4) ||
			near(x, z, new Vector3(3.4, 0, 7), 1.7, 1.9) ||
			near(x, z, new Vector3(3.9, 0, -8.6), 3.2, 3) ||
			near(x, z, new Vector3(-11.5, 0, -6.2), 3, 3) ||
			riverPoints.some((p) => Math.hypot(p.x - x, p.z - z) < 1.4) ||
			walkPoints.some((p) => Math.hypot(p.x - x, p.z - z) < 1.2) ||
			placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.3)
		)
			continue;
		placed.push([x, z]);
		tree(b, x, z, 0.75 + rand() * 0.6, rand() > 0.6);
	}
	for (let i = 0; i < 26; i++) {
		const a = rand() * Math.PI * 2;
		const r = edge(a) * (0.55 + rand() * 0.38);
		b.cyl(0.5 + rand(), 0.5 + rand(), 0.012, ink.grassLight, Math.cos(a) * r, 0, Math.sin(a) * r);
	}
}
