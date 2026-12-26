import { CatmullRomCurve3, Vector3 } from 'three';
import { FLOOR, HALF_D, HALF_W } from './platform';

/** The middle of each island, and of the outdoor room on it. */
export const places = {
	workshop: new Vector3(-11.3, 0, 1),
	library: new Vector3(11.3, 0, -1)
};
/** How much of the difference in height each island takes. Together they stay in the middle. */
const share = { workshop: 0.5, library: -0.5 };

/** The island whose middle is nearest. */
export function nearest(x: number, z: number) {
	let best = places.workshop;
	for (const at of Object.values(places))
		if (Math.hypot(at.x - x, at.z - z) < Math.hypot(best.x - x, best.z - z)) best = at;
	return best;
}

export interface Bridge {
	from: Vector3;
	to: Vector3;
	/** How far the middle hangs below the ends while they are level. */
	sag: number;
}
/** Height of the ends of a bridge above the middle of their island. */
const END = 0.2;
/** The rope bridges, from one island to another. */
export const bridges: Bridge[] = [
	{ from: new Vector3(-3.8, END, 1.4), to: new Vector3(3.8, END, -1), sag: 1.1 },
	{ from: new Vector3(-4.3, END, 5.9), to: new Vector3(4.3, END, 3.9), sag: 1.25 }
];

/**
 * Puts one island higher than the other by this much, and hangs the bridges to match. Everything is built while they
 * are level, and `stagger` in index.ts moves it along.
 */
export function raise(by: number) {
	for (const id of Object.keys(places) as (keyof typeof places)[]) places[id].y = by * share[id];
	for (const { from, to } of bridges)
		for (const end of [from, to]) end.y = END + nearest(end.x, end.z).y;
}

/** How much higher one end is when a bridge hangs all the way down from the edge of its cliff. */
const STEEP = 7;
/** The part of a bridge that lies on the edge of the upper cliff, and how far it goes down there. */
const EDGE = { long: 0.12, down: 0.46 };
/** How deep a steep bridge hangs below a straight line. */
const BELLY = 2;
/**
 * Height `t` of the way over a bridge, before anyone steps on it. A level one hangs between its ends. One that climbs
 * lies on the edge of the upper cliff, hangs from there, and comes in nearly flat at its lower end.
 */
function hangs({ from, to, sag }: Bridge, t: number) {
	const fall = Math.abs(to.y - from.y);
	const steep = Math.min(1, fall / STEEP);
	/** The way from the upper end. */
	const u = from.y >= to.y ? t : 1 - t;
	const v = Math.max(0, (u - EDGE.long) / (1 - EDGE.long));
	const level = fall * u + sag * 4 * u * (1 - u);
	const hung =
		EDGE.down * Math.min(1, u / EDGE.long) + (fall - EDGE.down) * v + BELLY * 4 * v * (1 - v);
	return Math.max(from.y, to.y) - level * (1 - steep) - hung * steep;
}

/** The point `t` of the way over a bridge, before anyone steps on it. */
export const along = (b: Bridge, t: number) => b.from.clone().lerp(b.to, t).setY(hangs(b, t));

/** The bridge at this spot and how far along it that is. `spare` also counts the ground just before its ends. */
export function onBridge(x: number, z: number, spare = 0) {
	for (const b of bridges) {
		const [dx, dz] = [b.to.x - b.from.x, b.to.z - b.from.z];
		const long = Math.hypot(dx, dz);
		const t = ((x - b.from.x) * dx + (z - b.from.z) * dz) / long ** 2;
		const aside = Math.abs((x - b.from.x) * dz - (z - b.from.z) * dx) / long;
		if (t > -spare / long && t < 1 + spare / long && aside < 1) return { b, t };
	}
	return null;
}

/** Where unused ones wait: too far from any plank to weigh on it. */
const FAR = -1000;
/**
 * The walkers who are on a bridge right now. The planks sink under them. There is a fixed number
 * of these, so more walkers don't make the planks dearer to draw. Any further ones weigh nothing.
 */
export const loads = {
	spots: Array.from({ length: 8 }, () => new Vector3(FAR, 0, FAR)),
	count: 0,
	clear() {
		this.count = 0;
		for (const s of this.spots) s.set(FAR, 0, FAR);
	},
	add(p: Vector3) {
		if (this.count < this.spots.length && onBridge(p.x, p.z)) this.spots[this.count++].copy(p);
	}
};

/** How far a plank sinks, and how freely it does at `t`: not at all at the ends. The shader does the same sum. */
export const DIP = 0.2;
export const give = (t: number) => Math.max(0, 1 - (2 * t - 1) ** 2);
function dip(x: number, z: number, t: number) {
	let d = 0;
	for (let i = 0; i < loads.count; i++) {
		const s = loads.spots[i];
		d += Math.exp(-((s.x - x) ** 2 + (s.z - z) ** 2) / 1.6);
	}
	return Math.min(d, 1.6) * DIP * give(t);
}

/** Height of the grass, step or floor, seen from the middle of any island. */
export function floorAt(x: number, z: number) {
	const out = Math.max(Math.abs(x) - HALF_W, Math.abs(z) - HALF_D);
	return 0.03 + (FLOOR - 0.03) * Math.min(1, Math.max(0, (1.2 - out) / 0.6));
}

/** Height of whatever a monkey would stand on here: grass, step, floor or bridge. */
export function ground(x: number, z: number) {
	const over = onBridge(x, z);
	if (over) return hangs(over.b, over.t) - dip(x, z, over.t);
	const at = nearest(x, z);
	return at.y + floorAt(x - at.x, z - at.z);
}

/** A closed path through these points: x and z, seen from the middle of `at` if that is given. */
export const loop = (points: ([number, number] | [Vector3, number, number])[]) => {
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
const [w, l] = [places.workshop, places.library];
const cross = (i: number, back = false) => {
	const list = [0, 0.33, 0.67, 1].map((t): [number, number] => {
		const p = along(bridges[i], t);
		return [p.x, p.z];
	});
	return back ? list.reverse() : list;
};

/**
 * The rounds that lead over the bridges: through both rooms, and around everything.
 * An island keeps the rounds that stay on it to itself.
 */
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
	around: loop([
		...cross(1, true),
		[w, 3.4, 5.05],
		[w, -2, 4.95],
		[w, -3.6, 4.8],
		[w, -5.3, 5],
		[w, -5.95, 4.5],
		[w, -6.05, 3.4],
		[w, -6.1, 0],
		[w, -6.05, -3.6],
		[w, -5.7, -4.8],
		[w, -4.6, -4.95],
		[w, -1, -4.95],
		[w, 3, -4.95],
		[w, 4.4, -4.85],
		[w, 5.6, -4.72],
		[w, 6.4, -3],
		[w, 6.6, -0.8],
		...cross(0),
		[l, -6.3, -0.9],
		[l, -6.25, -3],
		[l, -6, -4.75],
		[l, -4.9, -4.8],
		[l, -4.4, -4.65],
		[l, -3.8, -4.75],
		[l, -1.2, -4.95],
		[l, 2, -4.95],
		[l, 4.7, -4.9],
		[l, 5.5, -4.35],
		[l, 5.8, -3.2],
		[l, 5.75, 0],
		[l, 5.72, 3.3],
		[l, 5.38, 4.5],
		[l, 4.5, 5],
		[l, 0, 5.1],
		[l, -4, 5.05]
	])
};
