/**
 * Tries out what the monkeys do, without drawing it, and fails when something can't work. Run with `npm run trial`.
 * Every monkey tries every spot, and every way is checked for furniture. It takes a few seconds.
 */
import { createServer } from 'vite';

/** Closest that the middle of a walking monkey may get to anything solid between these heights. Its body is 0.28 wide on each side. */
const CLEAR = { gap: 0.3, low: 0.3, high: 0.95 };
/** Closest that it may get to water, so its feet stay dry. */
const DRY = 0.25;
/** Furthest that a hand or the head may move in one picture while a monkey settles in, at 60 a second. */
const JUMP = 0.12;
const SETTLE = 1;

const vite = await createServer({
	server: { middlewareMode: true, hmr: false, ws: false, watch: null },
	appType: 'custom',
	logLevel: 'error'
});
const load = (file) => vite.ssrLoadModule(`/src/town/${file}.ts`);
const problems = [];
const check = (fine, problem) => fine || problems.push(problem);

/** Distance on the ground from a point to a triangle, given as nine numbers. */
function toTriangle(x, z, [ax, , az, bx, , bz, cx, , cz]) {
	const sides = [
		[ax, az, bx, bz],
		[bx, bz, cx, cz],
		[cx, cz, ax, az]
	];
	const turns = sides.map(([x1, z1, x2, z2]) => (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1));
	if (turns.every((t) => t > 0) || turns.every((t) => t < 0)) return 0;
	return Math.min(
		...sides.map(([x1, z1, x2, z2]) => {
			const [dx, dz] = [x2 - x1, z2 - z1];
			const long = dx * dx + dz * dz;
			const k = long ? Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / long)) : 0;
			return Math.hypot(x - x1 - dx * k, z - z1 - dz * k);
		})
	);
}

/** Distance on the ground to the nearest of these triangles, if any is near enough to matter. */
function nearest(x, z, list) {
	let best = Infinity;
	for (const t of list)
		if (Math.abs(t[0] - x) < 5 && Math.abs(t[2] - z) < 5)
			best = Math.min(best, toTriangle(x, z, t));
	return best;
}

/** The triangles that `wanted` picks by their corners, colour and how far the wind bends them. */
function triangles({ pos, col, count }, wanted) {
	const list = [];
	for (let i = 0; i < count; i += 3) {
		const t = pos.slice(i * 3, i * 3 + 9);
		const [r, g, b, still] = [0, 1, 2, 3].map((k) => col[i * 4 + k] / 65535);
		if (wanted(t, [r, g, b], still === 1)) list.push(t);
	}
	return list;
}

/** Everything solid at the height of a monkey's body. Leaves, which move in the wind, give way. */
const solids = (batch) =>
	triangles(
		batch,
		(t, _, still) =>
			still && Math.max(t[1], t[4], t[7]) > CLEAR.low && Math.min(t[1], t[4], t[7]) < CLEAR.high
	);

/** Whether two stances are the same, number by number. */
const like = (a, b) => {
	const flat = (s) => [
		...s.turns.flatMap((q) => q.toArray()),
		...[s.at, s.body, s.clothes].flatMap((v) => v.toArray()),
		...[s.facing, s.tail, s.mouth, s.drowsy]
	];
	const other = flat(b);
	return flat(a).every((n, i) => Math.abs(n - other[i]) < 1e-6);
};

try {
	const { islands, trails } = await load('islands/index');
	const { Batch, ink } = await load('kit');
	const { Troop } = await load('crowd');
	const { Monkey } = await load('monkey');
	const { Color, Vector3 } = await vite.ssrLoadModule('three');
	const network = trails();
	const doors = [];
	const rows = [];

	for (const island of islands) {
		const parts = {
			land: new Batch(),
			room: new Batch(),
			glow: new Batch(),
			water: new Batch()
		};
		const crew = new Troop(island.at, 10);
		island.land(parts);
		island.furnish(parts, crew);

		// The ways
		const river = new Color(ink.river);
		const water = triangles(
			parts.land,
			(t, [r, g, b]) =>
				Math.abs(r - river.r) + Math.abs(g - river.g) + Math.abs(b - river.b) < 0.001
		);
		const solid = [...solids(parts.room), ...solids(parts.land)];
		const { points, ways } = island.trail;
		let tightest = Infinity;
		for (const way of ways)
			for (let i = 1; i < way.length; i++) {
				const [a, b] = [points[way[i - 1]], points[way[i]]];
				const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
				let gap = Infinity;
				let dry = Infinity;
				for (let d = 0; d <= long; d += 0.1) {
					const x = a[0] + ((b[0] - a[0]) * d) / long;
					const z = a[1] + ((b[1] - a[1]) * d) / long;
					gap = Math.min(gap, nearest(x, z, solid));
					dry = Math.min(dry, nearest(x, z, water));
				}
				tightest = Math.min(tightest, gap);
				check(
					dry >= DRY,
					`${island.name}, ${way[i - 1]} to ${way[i]}: ${dry.toFixed(2)} from the water`
				);
				check(
					gap >= CLEAR.gap,
					`${island.name}, ${way[i - 1]} to ${way[i]}: only ${gap.toFixed(2)} from something solid`
				);
			}

		// The spots
		const monkeys = crew.spots.map((spot) => spot.who).filter(Boolean);
		const everything = () => {
			crew.node.updateMatrixWorld(true);
			return crew.hung.map(([, { on, at }]) => on.matrixWorld.clone().multiply(at));
		};
		for (const spot of crew.spots) spot.leave();
		const plain = new Monkey(new Troop(), { fur: '#fff' }).stance();
		for (const spot of crew.spots) {
			const { name, door, tool } = spot.job;
			doors.push(`${island.id}:${door}`);
			const lies = tool?.node.parent;
			for (const who of monkeys) {
				// Whatever it did before must not show in what it does here.
				who.stand().place(0, 0, 0);
				spot.take(who);
				spot.move(20);
				const fresh = everything();
				spot.leave();
				for (const before of crew.spots) {
					if (before === spot) continue;
					before.take(who);
					before.move(7);
					before.leave();
					const stood = who.stand().place(0, 0, 0).stance();
					check(like(stood, plain), `${island.name}: stands oddly after ${before.job.name}`);
					spot.take(who, SETTLE);
					let last = null;
					let from = null;
					for (let i = 0; i <= SETTLE * 60 + 1; i++) {
						spot.move(20 - SETTLE + (i - 1) / 60);
						who.root.updateMatrixWorld(true);
						// Seen from its own feet, because the walk between two spots isn't tried here
						const now = [...who.hands, who.head].map((o) =>
							who.root.worldToLocal(o.getWorldPosition(new Vector3()))
						);
						from ??= now;
						if (last)
							check(
								now.every((p, k) => p.distanceTo(last[k]) < JUMP),
								`${island.name}, ${name}: jumps after ${before.job.name}`
							);
						last = now;
					}
					spot.move(20);
					const same = everything().every((m, i) =>
						m.elements.every((n, k) => Math.abs(n - fresh[i].elements[k]) < 1e-3)
					);
					check(same, `${island.name}, ${name}: still shows some of ${before.job.name}`);
					spot.leave();
					check(tool?.node.parent === lies, `${island.name}, ${name}: the tool went along`);
				}
			}
		}
		rows.push({
			name: island.name,
			spots: crew.spots.length,
			points: Object.keys(points).length,
			'tightest way': +tightest.toFixed(2)
		});
	}

	// From each spot to each other one, over the bridges too
	for (const from of doors)
		for (const to of doors) check(network.route(from, to), `No way from ${from} to ${to}`);
	console.table(rows);
} finally {
	await vite.close();
}

if (problems.length) {
	const once = [...new Set(problems)];
	console.error(`Doesn't work yet:\n- ${once.join('\n- ')}`);
	process.exit(1);
}
console.log('Every spot and way works.');
