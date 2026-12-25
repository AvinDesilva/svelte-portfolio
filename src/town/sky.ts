import {
	Color,
	InstancedMesh,
	Matrix4,
	Quaternion,
	SphereGeometry,
	Vector3,
	type Material
} from 'three';
import { Batch, ink, seeded } from './kit';

/** Height of the cloud tops below the islands. */
export const CLOUDS = -9;

/** A sea of clouds: groups of soft, flattened balls, all drawn at once. */
export function clouds(material: Material) {
	const rand = seeded(77);
	const puffs: { at: Vector3; size: Vector3; color: Color }[] = [];
	const banks = 86;
	const tints = ['#5fa9cf', '#549fc8', '#6db4d6'];
	const puff = (x: number, y: number, z: number, s: number, flat: number) =>
		puffs.push({
			at: new Vector3(x, y, z),
			size: new Vector3(s * 1.15, s * flat, s),
			color: new Color(tints[Math.floor(rand() * 3)])
		});
	for (let i = 0; i < banks; i++) {
		const a = i * 2.39996 + rand() * 0.5;
		const r = 47 * Math.sqrt((i + 0.4) / banks);
		const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
		const y = CLOUDS - 1.2 - rand() * 3.2;
		const big = 0.8 + rand() * 0.75;
		// A long flat bank with a heap of smaller puffs on it
		const turn = rand() * 6;
		const [cx, cz] = [Math.cos(turn), Math.sin(turn)];
		for (let k = -2; k <= 2; k++) {
			const s = big * (2 - Math.abs(k) * 0.42);
			puff(x + cx * k * big * 1.7, y, z + cz * k * big * 1.7, s, 0.42);
		}
		for (let k = 0; k < 4; k++) {
			const t = (rand() - 0.5) * 4.6 * big;
			const side = (rand() - 0.5) * 1.6 * big;
			const s = big * (0.65 + rand() * 0.55) * (1 - Math.abs(t) / (big * 7));
			puff(x + cx * t - cz * side, y + big * 0.62, z + cz * t + cx * side, s, 0.8);
		}
	}
	const mesh = new InstancedMesh(new SphereGeometry(1, 16, 7), material, puffs.length);
	const m = new Matrix4();
	const q = new Quaternion();
	puffs.forEach((p, i) => {
		mesh.setMatrixAt(i, m.compose(p.at, q, p.size));
		mesh.setColorAt(i, p.color);
	});
	mesh.frustumCulled = false;
	return mesh;
}

/** The balloon that carries the canoe. The canoe hangs at the origin. */
export function balloon(b: Batch) {
	const colors = [ink.red, ink.paper, ink.orange, ink.paper];
	const gores = 16;
	const rows = 9;
	const at = (i: number, k: number): [number, number, number] => {
		const a = (i / gores) * Math.PI * 2;
		const t = (k / rows) * Math.PI * 0.93;
		// Round on top, drawn in towards the mouth
		const r = Math.sin(t) * 1.35 * (1 - Math.max(0, t - 1.6) * 0.18);
		return [Math.sin(a) * r, 3.75 + Math.cos(t) * 1.55, Math.cos(a) * r];
	};
	for (let i = 0; i < gores; i++)
		for (let k = 0; k < rows; k++)
			b.quad(at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), at(i, k), colors[i % 4]);
	for (const [x, z] of [
		[0.3, 0.7],
		[-0.3, 0.7],
		[0.3, -0.7],
		[-0.3, -0.7]
	])
		b.rod([x, 0.2, z], [x * 0.9, 2.45, z * 0.4], 0.016, ink.sandLight, 4);
	for (const s of [-1, 1]) {
		b.ball(0.14, ink.sandLight, s * 0.44, 0.02, 0.45, 1);
		b.ball(0.14, ink.sand, s * 0.44, 0.02, -0.4, 1);
	}
	return b;
}
