import { Vector3 } from 'three';
import { between, Growth, mix, type Rand } from './foliage';
import type { Batch } from './kit';

/** What a plant stands on, seen from the middle of its island. */
export interface Ground {
	/** How far this spot is from the edge of the grass. Below zero it is over the edge. */
	edge(x: number, z: number): number;
	/** Height of the stone here, or null where there is only air. */
	stone(x: number, z: number): number | null;
}

const LONG = 0.1;

/** The nearest spot to this one, going towards the middle, that is at least `room` away from the edge. */
export function keepOn(ground: Ground, x: number, z: number, room: number): [number, number] {
	for (let i = 0; i < 40 && ground.edge(x, z) < room; i++) {
		const k = 1 - 0.06 / Math.hypot(x, z);
		x *= k;
		z *= k;
	}
	return [x, z];
}

/**
 * The line of one root from the foot of a tree in the direction `a`: over the grass, down its edge,
 * over the stone and down the cliff, always touching what is under it.
 */
function creep(ground: Ground, x: number, z: number, a: number, long: number, rand: Rand) {
	const height = (px: number, pz: number) => (ground.edge(px, pz) > 0 ? 0 : ground.stone(px, pz));
	const line = [new Vector3(x, 0.14, z)];
	let left = long;
	let y = 0;
	let [px, pz] = [x, z];
	const wind = rand() * 6;
	for (let i = 0; left > 0 && i < 60; i++) {
		const way = a + 0.35 * Math.sin(wind + i * 0.5);
		const [nx, nz] = [px + Math.sin(way) * LONG, pz + Math.cos(way) * LONG];
		const next = height(nx, nz);
		if (next !== null && next >= y - 0.02) {
			[px, pz] = [nx, nz];
			left -= LONG;
			if (i % 2) line.push(new Vector3(px, y + 0.015, pz));
			continue;
		}
		// Over an edge: down along it, to the next step or until the root ends
		let [on, off] = [0, LONG];
		for (let k = 0; k < 5; k++) {
			const mid = (on + off) / 2;
			const h = height(px + Math.sin(way) * mid, pz + Math.cos(way) * mid);
			if (h !== null && h >= y - 0.02) on = mid;
			else off = mid;
		}
		const drop = Math.min(next === null ? left : y - next, left);
		const out = off + 0.025;
		const [ox, oz] = [px + Math.sin(way) * out, pz + Math.cos(way) * out];
		line.push(new Vector3(px + Math.sin(way) * on, y + 0.02, pz + Math.cos(way) * on));
		let under = false;
		const steps = Math.max(1, Math.round(drop / 0.22));
		for (let k = next === null ? 0 : 1; k <= steps; k++) {
			const sway = next === null ? Math.sin(wind + k * 0.9) * 0.05 * Math.min(1, k / 2) : 0;
			const deep = y - 0.05 - (drop - 0.05) * (k / steps);
			// Below the grass the stone may stand further back, and the root follows it.
			let back = 0;
			const inStone = (by: number) =>
				(ground.stone(ox - Math.sin(way) * by, oz - Math.cos(way) * by) ?? -Infinity) > deep;
			if (deep < -0.45) while (back < 0.8 && !inStone(back + 0.05)) back += 0.05;
			if (back >= 0.8) back = 0;
			under ||= back > 0;
			line.push(
				new Vector3(
					ox + Math.cos(way) * sway - Math.sin(way) * back,
					deep,
					oz - Math.sin(way) * sway - Math.cos(way) * back
				)
			);
		}
		left -= drop;
		// Once under the grass it ends there, or its tip would come out again further on.
		if (next === null || under) break;
		y = next;
		[px, pz] = [ox, oz];
	}
	return line;
}

/**
 * Plants a tree. Near the edge, its foot bends down over it and roots reach on down the cliff,
 * so it holds on to the island instead of standing on air. `size` is 1 for a tree of common size.
 */
export function rootedAt(
	b: Batch,
	ground: Ground,
	x: number,
	z: number,
	size: number,
	rand: Rand,
	make: () => void
) {
	const near = ground.edge(x, z);
	const reach = 0.75 * size;
	if (near > reach) return make();
	b.shaping((p) => {
		const [dx, dz] = [p.x - x, p.z - z];
		const far = Math.hypot(dx, dz);
		if (p.y > 0.6 || far > 2.2 * reach || ground.edge(p.x, p.z) >= 0) return;
		// No wider than the stone below the grass
		let k = 1;
		while (k > 0.1 && ground.edge(x + dx * k, z + dz * k) < -0.16) k -= 0.04;
		const over = Math.min(1, -ground.edge(x + dx * k, z + dz * k) / 0.1);
		const low = Math.max(0, 1 - Math.max(0, p.y) / 0.6);
		p.x = x + dx * (1 + (k - 1) * low);
		p.z = z + dz * (1 + (k - 1) * low);
		p.y -= 0.42 * over * low;
	}, make);

	// The way to the edge is where the ground ends soonest.
	let out = 0;
	let least = Infinity;
	for (let i = 0; i < 24; i++) {
		const a = (i / 24) * Math.PI * 2;
		const e = ground.edge(x + Math.sin(a) * 0.5, z + Math.cos(a) * 0.5);
		if (e < least) [least, out] = [e, a];
	}
	const g = new Growth();
	const n = size > 1.5 ? 8 : 5;
	const thick = 0.075 * size ** 0.7;
	for (let i = 0; i < n; i++) {
		const a = out + ((i + 0.5) / n - 0.5) * 2.5 + between(rand, -0.12, 0.12);
		const long = Math.max(0.3, near) + between(rand, 0.9, 1.7) * size ** 0.6;
		const line = creep(ground, x, z, a, long, rand);
		g.tube(
			line,
			(t) => thick * (1.25 - 1.05 * t),
			(t, c) => mix(mix('#94714f', '#4d382b', 0.3 + 0.3 * Math.sin(c * 2)), '#2c8a4e', t * 0.25),
			5,
			Math.max(6, Math.round(long / 0.13))
		);
	}
	b.add(g.done(), null);
}
