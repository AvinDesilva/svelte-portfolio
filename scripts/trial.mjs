/**
 * Tries out what the monkeys do, without drawing it, and fails when something can't work. Run with `npm run trial`.
 * Every monkey tries every spot, every way is checked for furniture, and then the islands live for two hours.
 * It takes about twenty seconds.
 */
import { createServer } from 'vite';

/** Closest that the middle of a walking monkey may get to anything solid between these heights. Its body is 0.28 wide on each side. */
const CLEAR = { gap: 0.3, low: 0.3, high: 0.95 };
/** Closest that it may get to water, so its feet stay dry. */
const DRY = 0.25;
/** Furthest that a hand or the head may move in one picture while a monkey settles in, at 60 a second. */
const JUMP = 0.12;
const SETTLE = 1;
/** Seconds of island life to play, and how many of them are watched picture by picture, at 30 a second. */
const LIFE = 7200;
const WATCHED = 300;
/** Furthest that a head may get from one picture to the next, and longest that a monkey may be bored, in seconds. */
const LEAP = 0.14;
const BORED = 420;
/** Furthest apart that two may stand to talk, how fast a hand may move meanwhile, and longest without any talk. */
const TALK = { apart: 2.6, hand: 9, quiet: 420 };
/** Furthest apart that two hands may be while something changes hands. */
const GIVE = 0.4;
/** Closest that the middle of a tail may get to anything solid, and to the middle of its own head. */
const TAIL = { gap: 0.055, head: 0.42 };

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

/** Everything that doesn't move in the wind, to see what a tail goes through. */
const firm = (batch, { Box3, Triangle, Vector3 }) =>
	triangles(batch, (_, __, still) => still).map((t) => {
		const corners = [0, 3, 6].map((k) => new Vector3(...t.slice(k, k + 3)));
		return Object.assign(new Triangle(...corners), { box: new Box3().setFromPoints(corners) });
	});

/** Makes everyone as big as they are drawn. */
const grow = ({ animals }) => animals.forEach((one) => one.root.scale.setScalar(one.size));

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
	const { tailLine, Troop } = await load('crowd');
	const { Monkey } = await load('monkey');
	const { placeOf, touch } = await load('life');
	const { travellers } = await load('walkers');
	const { onBridge } = await load('map');
	const THREE = await vite.ssrLoadModule('three');
	const { Color, Vector3 } = THREE;
	const network = trails();
	const walk = travellers(new Troop());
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
		grow(crew);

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

		// The rounds of those who come through
		const seen = new Set();
		for (let t = 0; t < 300; t += 0.25)
			walk.foresee(t).forEach((p, i) => {
				const [x, z] = [p.x - island.at.x, p.z - island.at.z];
				const key = `${x.toFixed(1)}, ${z.toFixed(1)}`;
				if (Math.abs(x) > 7 || seen.has(key) || onBridge(p.x, p.z, 0.5)) return;
				seen.add(key);
				const fine = nearest(x, z, solid) >= CLEAR.gap && nearest(x, z, water) >= DRY;
				check(fine, `${island.name}: walker ${i + 1} touches something at ${key}`);
			});

		// The spots
		const firmly = [...firm(parts.room, THREE), ...firm(parts.land, THREE)];
		const feet = new Vector3(island.at.x, 0, island.at.z);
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
			// Every kind of tail, over all that it can swing here
			const [, low, high] = spot.job.tail ?? [];
			for (const kind of ['tailHook', 'tailCoil', 'tailWave']) {
				const who = monkeys[0];
				spot.take(who);
				spot.move(20);
				let gap = Infinity;
				let head = Infinity;
				const at = new Vector3(...spot.job.at);
				const near = firmly.filter((t) => t.box.distanceToPoint(at) < 2.5);
				for (let k = 0; k <= 6; k++) {
					const [from, to] = [low ?? -1.2, high ?? 1.2];
					who.tail.rotation.y = from + ((to - from) * k) / 6;
					who.root.updateWorldMatrix(true, true);
					const skull = who.head.localToWorld(new Vector3(0, 0.25, 0)).sub(feet);
					// The first bit is inside the body
					for (const p of tailLine(kind).getSpacedPoints(24).slice(5)) {
						p.multiply(new Vector3(1, 1.25, 1.1))
							.applyMatrix4(who.tail.matrixWorld)
							.sub(feet);
						head = Math.min(head, p.distanceTo(skull));
						const close = new Vector3();
						for (const t of near)
							if (t.box.distanceToPoint(p) < gap)
								gap = Math.min(gap, t.closestPointToPoint(p, close).distanceTo(p));
					}
				}
				spot.leave();
				check(
					gap > TAIL.gap,
					`${island.name}, ${name}: ${kind} goes ${gap.toFixed(2)} from something`
				);
				check(
					head > TAIL.head,
					`${island.name}, ${name}: ${kind} is ${head.toFixed(2)} from the head`
				);
			}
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
					spot.take(who, SETTLE, 18 - SETTLE);
					let last = null;
					let from = null;
					for (let i = 0; i <= SETTLE * 60 + 1; i++) {
						spot.move(18 - SETTLE + (i - 1) / 60);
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

	// The life on each island, with the walkers coming through
	const days = [];
	let meet = Infinity;
	// The longest of their rounds takes 300 seconds, and by 900 everything has come round again
	for (let t = 0; t < 900; t += 0.5) {
		const all = walk.foresee(t);
		all.forEach((a, i) => {
			for (const b of all.slice(0, i)) meet = Math.min(meet, Math.hypot(a.x - b.x, a.z - b.z));
		});
	}
	check(meet > 1.6, `Two walkers get as close as ${meet.toFixed(2)}`);
	for (const island of islands) {
		const parts = { land: new Batch(), room: new Batch(), glow: new Batch(), water: new Batch() };
		const crew = new Troop(island.at, 10);
		const live = island.furnish(parts, crew);
		grow(crew);
		const { life } = crew;
		if (!life) continue;
		life.meet(walk.foresee);
		for (const spot of crew.spots) {
			const p = placeOf(spot);
			for (const other of crew.spots)
				check(
					other === spot || !touch(p, placeOf(other)),
					`${island.name}: ${spot.job.name} is too close to ${other.job.name}`
				);
		}
		const { residents, items } = life;
		const places = residents.map(() => ({ x: 0, z: 0, facing: 0 }));
		const used = new Set();
		const trips = new Set();
		const talks = new Set();
		const gifts = new Set();
		let talked = 0;
		let quiet = 0;
		let swaps = 0;
		let bored = 0;
		let closest = Infinity;
		const names = residents.map((_, i) => `monkey ${i + 1}`);
		const watch = (t) => {
			life.think(t);
			residents.forEach((one, i) => {
				one.where(t, places[i]);
				if (one.spot && !one.trip) used.add(one.spot.job.name);
				if (one.trip && !trips.has(one.trip)) {
					trips.add(one.trip);
					if (one.wants ?? one.next?.wants) swaps++;
				}
				if (one.talk) {
					const { talk, with: other } = one.talk;
					(talk.item ? gifts : talks).add(talk);
					quiet = Math.max(quiet, t - talked);
					talked = t;
					const together = other.talk?.talk === talk;
					check(together, `${island.name}: ${names[i]} talks to no one at ${t.toFixed(1)}`);
					const { x, z } = one.stays;
					const apart = Math.hypot(x - other.stays.x, z - other.stays.z);
					check(
						apart < TALK.apart,
						`${island.name}: two talk ${apart.toFixed(2)} apart at ${t.toFixed(1)}`
					);
				}
				if (!one.trip) bored = Math.max(bored, t - one.until);
				for (let j = 0; j < i; j++) {
					const far = Math.hypot(places[i].x - places[j].x, places[i].z - places[j].z);
					closest = Math.min(closest, far);
					check(far > 0.9, `${island.name}: ${names[j]} walks into ${names[i]} at ${t.toFixed(1)}`);
				}
			});
			for (const { x, z } of walk.foresee(t))
				places.forEach((p, i) =>
					check(
						Math.hypot(p.x + island.at.x - x, p.z + island.at.z - z) > 1.1,
						`${island.name}: ${names[i]} is in the way of a walker at ${t.toFixed(1)}`
					)
				);
			for (const item of items) {
				const having = residents.filter((one) => one.holds === item);
				const fine = item.holder
					? having.length === 1 && having[0].who === item.holder
					: !having.length;
				check(fine, `${island.name}: a ${item.kind} is lost at ${t.toFixed(1)}`);
			}
			const taken = residents.map((one) => one.spot).filter(Boolean);
			check(new Set(taken).size === taken.length, `${island.name}: two at one spot`);
		};
		let last = null;
		const held = [];
		let t = 2;
		for (; t < WATCHED; t += 1 / 30) {
			watch(t);
			live(t, 1);
			for (const spot of crew.spots) spot.move(t);
			life.move(t);
			const heads = residents.map(({ who }) => {
				who.root.updateMatrixWorld(true);
				return who.head.getWorldPosition(new Vector3());
			});
			heads.forEach((p, i) => {
				const far = last ? p.distanceTo(last[i]) : 0;
				check(
					far < LEAP,
					`${island.name}: ${names[i]} jumps by ${far.toFixed(2)} at ${t.toFixed(1)}`
				);
			});
			last = heads;
			residents.forEach(({ who, talk }, i) => {
				const now = who.hands.map((hand) => hand.getWorldPosition(new Vector3()));
				const given = talk?.talk.item && t - talk.talk.from;
				if (given > 3.4 && given < 4) {
					const other = talk.with.who.hands[0].getWorldPosition(new Vector3());
					const apart = now[0].distanceTo(other);
					check(
						apart < GIVE,
						`${island.name}: hands stay ${apart.toFixed(2)} apart to give something at ${t.toFixed(1)}`
					);
				}
				const fast = held[i] && Math.max(...now.map((p, k) => p.distanceTo(held[i][k]))) * 30;
				check(
					!talk || !fast || fast < TALK.hand,
					`${island.name}: ${names[i]} swings a hand at ${fast?.toFixed(1)} a second at ${t.toFixed(1)}`
				);
				held[i] = now;
			});
		}
		for (; t < LIFE; t += 0.25) watch(t);
		check(gifts.size, `${island.name}: nobody gives anything away`);
		check(quiet < TALK.quiet, `${island.name}: nobody talks for ${quiet.toFixed(0)} seconds`);
		check(bored < BORED, `${island.name}: someone waits ${bored.toFixed(0)} seconds to get away`);
		for (const { job } of crew.spots)
			check(used.has(job.name), `${island.name}: nobody ever goes to ${job.name}`);
		// While someone looks at a project, a monkey comes to it and stays
		for (const [bench, { spots }] of Object.entries(island.benches)) {
			life.watch(spots);
			for (const from = t; t < from + 200; t += 0.25) {
				watch(t);
				const there = spots.every((name) =>
					residents.some((one) => one.spot?.job.name === name && !one.trip)
				);
				check(there || t < from + 60, `${island.name}: nobody is at ${bench} at ${t.toFixed(1)}`);
			}
			life.watch([]);
		}
		days.push({
			name: island.name,
			monkeys: residents.length,
			trips: trips.size,
			'to a taken spot': swaps,
			talks: talks.size,
			gifts: gifts.size,
			'longest quiet': Math.round(quiet),
			closest: +closest.toFixed(2),
			'longest bored': Math.round(bored)
		});
	}
	console.table(days);
} finally {
	await vite.close();
}

if (problems.length) {
	const once = [...new Set(problems)];
	console.error(`Doesn't work yet:\n- ${once.join('\n- ')}`);
	process.exit(1);
}
console.log('Every spot and way works, and nobody bumps into anyone.');
