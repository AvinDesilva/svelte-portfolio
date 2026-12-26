import { Vector3, type CatmullRomCurve3 } from 'three';
import type { Troop } from './crowd';
import { smooth, spell } from './ease';
import { lasts, shuffled, turning, walked, wrap } from './gait';
import { ink } from './kit';
import type { Foresee, Place } from './life';
import { ground, loads, places, rounds } from './map';
import { Monkey, PACE, type Stance } from './monkey';

/** Even steps along a curve, worked out once. Finding a place on it then costs the same however long it is. */
export class Track {
	private spots: Vector3[];
	constructor(curve: CatmullRomCurve3) {
		this.spots = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.12));
	}

	/** How far along the way the point is that comes closest to this one, from 0 to 1. */
	nearest(x: number, z: number) {
		const far = this.spots.map((p) => Math.hypot(p.x - x, p.z - z));
		return far.indexOf(Math.min(...far)) / (far.length - 1);
	}

	/** Puts `to` at `u` of the way, from 0 to 1, and returns which way that faces. */
	at(u: number, to: Vector3) {
		const k = u * (this.spots.length - 1);
		const i = Math.min(this.spots.length - 2, Math.floor(k));
		const [a, b] = [this.spots[i], this.spots[i + 1]];
		// Turns little by little from one step to the next
		const c = this.spots[Math.min(this.spots.length - 1, i + 2)];
		const f = k - i;
		to.lerpVectors(a, b, f);
		return Math.atan2(
			(b.x - a.x) * (1 - f) + (c.x - b.x) * f,
			(b.z - a.z) * (1 - f) + (c.z - b.z) * f
		);
	}
}

/** Something on its round that a walker stops for. All places are seen from the middle of the world. */
export interface Stop {
	at: [x: number, z: number];
	/** What it turns to. */
	face: [x: number, z: number];
	/** Seconds until it walks on. */
	stay: number;
	/** What it does there with its hands, if they are free. */
	act: (who: Monkey, t: number) => void;
}

export interface Walker {
	who: Monkey;
	round: CatmullRomCurve3;
	/** Seconds for one round with all stops, and how many of them it is ahead of the others. */
	lap: number;
	ahead: number;
	stops?: Stop[];
	/** Shows and hides what is carried. `t` is the time, `x` the place. */
	carry?: (t: number, x: number) => void;
	/** Left out, the arms are free. */
	arms?: (who: Monkey, step: number, x: number, even: number) => void;
	/** Changes even steps into uneven ones, which must keep the same pace over time. */
	uneven?: (step: number) => number;
	/** How far the ears are up. */
	ears?: number;
}

/** One moment of a round. */
interface Moment extends Place {
	/** What the feet do, before they are made uneven and after, and how much they do it, from 0 to 1. */
	even: number;
	step: number;
	effort: number;
	/** The stop it stands at, and how much of that it does, from 0 to 1. */
	stop: Stop | null;
	much: number;
}

/**
 * Sends a monkey around a round, over and over. Where it is at any time follows from the time alone, so everyone
 * else can look out for it.
 */
function stroll(w: Walker) {
	const { who, round, lap, stops = [], uneven } = w;
	const long = round.getLength();
	const track = new Track(round);
	const p = new Vector3();
	const now: Moment = { x: 0, z: 0, facing: 0, even: 0, step: 0, effort: 1, stop: null, much: 0 };

	/** Its stops in the order they come, each with the turn towards what is there and the walk after it. */
	const legs = stops
		.map((stop) => ({ stop, u: track.nearest(...stop.at) }))
		.sort((a, b) => a.u - b.u)
		.map(({ stop, u }, i, all) => {
			const next = all[i + 1]?.u ?? all[0].u + 1;
			const facing = track.at(u, p);
			const turn = wrap(Math.atan2(stop.face[0] - p.x, stop.face[1] - p.z) - facing);
			return { stop, u, x: p.x, z: p.z, facing, turn, far: (next - u) * long };
		});
	// As fast as it takes to be back in time
	const stays = legs.reduce((sum, { stop }) => sum + stop.stay, 0);
	let speed = long / lap;
	for (let i = 0; i < 20 && legs.length; i++)
		speed *= legs.reduce((sum, { far }) => sum + lasts(far, speed), 0) / (lap - stays);

	/** Without a stop: as many steps as the way needs, so the feet don't slide, and a whole number of them. */
	const steps = Math.round(long / PACE / HOBBLE) * HOBBLE;

	const find = (t: number): Moment => {
		const time = (((t + w.ahead) % lap) + lap) % lap;
		now.stop = null;
		now.much = 0;
		if (!legs.length) {
			now.even = (time / lap) * steps;
			now.step = uneven?.(now.even) ?? now.even;
			now.effort = 1;
			now.facing = track.at((time / lap + (now.step - now.even) / steps + 1) % 1, p);
			now.x = p.x;
			now.z = p.z;
			return now;
		}
		let from = 0;
		let leg = legs[0];
		for (const one of legs) {
			leg = one;
			const whole = one.stop.stay + lasts(one.far, speed);
			if (time < from + whole) break;
			from += whole;
		}
		const { stop, turn } = leg;
		const since = time - from;
		if (since < stop.stay) {
			// Turns to it, and at the end back to the way
			const spin = turning(turn);
			const back = since > stop.stay / 2;
			const s = Math.min(spin.long, back ? stop.stay - since : since);
			const k = smooth(s / spin.long);
			now.x = leg.x;
			now.z = leg.z;
			now.facing = leg.facing + turn * k;
			now.even = now.step = spin.steps * (back ? 1 - k : k);
			now.effort = shuffled(s, spin.long);
			now.stop = stop;
			now.much = smooth(((back ? stop.stay - since : since) - spin.long) / 0.8);
			return now;
		}
		const { gone, effort } = walked(since - stop.stay, leg.far, speed);
		now.facing = track.at((leg.u + gone / long) % 1, p);
		now.x = p.x;
		now.z = p.z;
		now.even = now.step = gone / PACE;
		now.effort = effort;
		return now;
	};

	const arms = (step: number, x: number, even: number) => {
		if (w.arms) return w.arms(who, step, x, even);
		who.swing(0, step);
		who.swing(1, step);
	};
	const act = (t: number) => {
		const { x, z, facing, step, even, effort, stop, much } = find(t);
		/** How it stands with whatever it carries. */
		let still: Stance | null = null;
		if (effort < 1) {
			who.stand();
			if (w.arms) arms(0, x, 0);
			who.look(0, 0, w.ears);
			still = who.stance();
		}
		who.place(x, ground(x, z), z, facing);
		who.stride(step);
		who.head.rotation.set(-0.08, 0, 0);
		arms(step, x, even);
		if (still) {
			still.at.copy(who.root.position);
			still.facing = facing;
			who.ease(still, effort);
		}
		if (stop && much && !w.arms) {
			const before = who.stance();
			stop.act(who, t);
			who.ease(before, much);
		} else if (stop) who.head.rotation.x += 0.16 * much;
		w.carry?.(t, x);
	};
	/** Where it is at any time. */
	const where = (t: number): Place => {
		const { x, z, facing } = find(t);
		return { x, z, facing };
	};
	return Object.assign(act, { where });
}

/** Length of the walking stick below the hand. */
const STICK = 0.52;
/** Steps, in `stride` units, from one time the stick is put down to the next. */
const HOBBLE = Math.PI * 4;
/** The part of that time in which the stick is in the air. */
const AIR = 0.36;
/** How much the walk slows down while the stick is in the air, and speeds up on the pull. */
const SURGE = 0.6;
/** Where the tip is put down and where the hand is then, and how far the hand comes back on the pull. */
const [FRONT, REACH, PULL] = [0.52, 0.42, 0.4];

/** The part of the way covered at `k` of the time: slow while the stick goes forward, fast on the pull. */
const covered = (k: number) => k - (SURGE * Math.sin((k - AIR / 2) * Math.PI * 2)) / (Math.PI * 2);
/** Lets both feet stand while the stick is put forward. */
const BOTH_DOWN = Math.PI / 2 - covered(AIR / 2) * HOBBLE;
const hobble = (even: number) => covered(even / HOBBLE) * HOBBLE + BOTH_DOWN;

/** The stick goes out in front, the monkey pulls itself up to it and past, and then picks it up behind. */
function leanOnStick(who: Monkey, step: number, _x: number, even: number) {
	const k = (even / HOBBLE) % 1;
	/** Ground covered while the stick stands, as the monkey measures it. */
	const way = ((covered(1) - covered(AIR)) * HOBBLE * PACE) / who.size;
	who.swing(0, step);
	if (k < AIR) {
		const q = k / AIR;
		const on = q * q * (3 - 2 * q);
		who.stick(
			1,
			FRONT - way * (1 - on),
			Math.sin(q * Math.PI) ** 2 * 0.14,
			REACH - PULL * (1 - on),
			STICK,
			0.03
		);
	} else {
		const gone = (covered(k) - covered(AIR)) / (covered(1) - covered(AIR));
		const pull = Math.sin(gone * Math.PI) ** 2;
		who.stick(1, FRONT - way * gone, 0, REACH - PULL * gone, STICK, 0.03 + pull * 0.09);
	}
}

const [w, l] = [places.workshop, places.library];
/** A place on an island, seen from the middle of the world. */
const on = (at: Vector3, x: number, z: number): [number, number] => [at.x + x, at.z + z];
/** What there is to see and do on the way around both islands. */
const outside: Stop[] = [
	{
		// Warms its hands at the forge
		at: on(w, -2.9, -4.95),
		face: on(w, -2.9, -6.1),
		stay: 23,
		act(who, t) {
			const rub = Math.sin(t * 5) * 0.03 * spell(t, 6, 2);
			who.grab(0, -0.13, 0.17 + rub, 0.5);
			who.grab(1, 0.13, 0.17 - rub, 0.5);
			who.head.rotation.set(0.12, Math.sin(t * 0.5) * 0.12, 0);
			who.look(0, spell(t, 9, 2) * 0.7, 0.2);
		}
	},
	{
		// Shades its eyes and looks out for the pelican
		at: on(l, -1.2, -4.95),
		face: on(l, -1.2, -11),
		stay: 23,
		act(who, t) {
			who.grab(1, 0.2, 0.6, 0.38, [1, -0.4, 0]);
			who.head.rotation.set(-0.16, Math.sin(t * 0.45) * 0.45, 0);
			who.look(0, 0, 0.8);
		}
	},
	{
		// Watches the river go by
		at: on(l, 5.75, 0.4),
		face: on(l, 7.4, 0.7),
		stay: 22,
		act(who, t) {
			who.head.rotation.set(0.28, Math.sin(t * 0.6) * 0.4, 0);
			who.look(0, 0, 0.5);
		}
	},
	{
		// Has a look at how the bananas grow
		at: on(l, 1.6, 5.1),
		face: on(l, 1.6, 6.2),
		stay: 21,
		act(who, t) {
			const touch = spell(t, 7, 3.4, 1);
			who.grab(1, 0.2, 0.12 + touch * 0.12, 0.34 + touch * 0.18);
			who.body.rotation.x = touch * 0.12;
			who.head.rotation.set(0.24, Math.sin(t * 0.7) * 0.2, 0);
			who.look(0, 0, 0.4 + touch * 0.4);
		}
	},
	{
		// Looks up at the two in the big tree
		at: on(w, 3.4, -4.93),
		face: on(w, 5.4, -5.8),
		stay: 23,
		act(who, t) {
			const point = spell(t, 8, 2.6);
			who.grab(1, 0.3, 0.1 + point * 0.48, 0.36 + point * 0.14);
			who.head.rotation.set(-0.42, Math.sin(t * 0.6) * 0.16, 0);
			who.look(point * 0.4 * Math.max(0, Math.sin(t * 8)), 0, 0.8);
		}
	}
];
/** What there is to see on the way through both rooms. */
const inside: Stop[] = [
	{
		// Sees how the treehouse comes along
		at: on(w, -0.5, 2.2),
		face: on(w, 1.4, 2.05),
		stay: 18,
		act(who, t) {
			const point = spell(t, 7, 2.4);
			who.grab(1, 0.3, 0.1 + point * 0.35, 0.36 + point * 0.16);
			who.head.rotation.set(-0.2, Math.sin(t * 0.7) * 0.2, 0);
			who.look(point * 0.35 * Math.max(0, Math.sin(t * 8)), 0, 0.6);
		}
	}
];

/** How many seconds the elder and those who go through the rooms are ahead, so that nobody meets on a bridge. */
const ELDER = 195;
const BOTH = 20;

/** The monkeys that wander in and out of all rooms and over the bridges. */
export function travellers(crew: Troop) {
	/** Both hands under something held at height `y`. */
	const under = (y: number) => (who: Monkey) => {
		who.grab(0, -0.14, y, 0.41);
		who.grab(1, 0.14, y, 0.41);
	};
	const lantern = under(0.1);
	// Carries planks to the library's side and brings an idea back, from one half of the mind to the other.
	const courier = new Monkey(crew, { fur: '#8c5230', top: ink.gold });
	const idea = courier.joint(courier.body, 0, 0.3, 0.46);
	courier.hang('ball', idea, '#ffe9a0', [1, 1, 1]);
	// The planks lie on its shoulder, clear of the ear.
	const plank = courier.joint(courier.body, 0.33, 0.335, 0.1);
	courier.hang('box', plank, ink.woodLight, [0.2, 0.042, 1.3], [0, -0.023, 0.05]);
	courier.hang('box', plank, ink.woodTop, [0.19, 0.042, 1.3], [0, 0.023, -0.05]);
	/** From 0 on the workshop's side to 1 on the library's. */
	const across = (x: number) => smooth((x - 5.8) / 1.4);

	const porter = new Monkey(crew, { fur: '#4a3226', top: '#3b8f96', cap: ink.red });
	for (let i = 0; i < 4; i++)
		porter.hang(
			'box',
			porter.body,
			['#b8434a', '#e8b144', '#27597c', '#3f8a5c'][i],
			[0.36, 0.075, 0.26],
			[0, 0.16 + i * 0.08, 0.4],
			[0, i * 0.35 - 0.4, 0]
		);

	const stroller = new Monkey(crew, { fur: '#c07a3a', face: '#ffc79c', mane: ink.orange });

	const guard = new Monkey(crew, { fur: '#5e3d2a', bib: '#3f8a5c', top: ink.gold, cap: '#3f8a5c' });
	const baker = new Monkey(crew, { fur: '#c07a3a', face: '#ffc79c', top: ink.paper });
	// It lies in the palms, so the hands are as high as its lower half
	baker.banana(baker.body, 0.27, [0, 0.2, 0.42]);
	const runner = new Monkey(crew, { fur: '#3f3a3a', face: '#eba578', top: ink.red });
	const elder = new Monkey(crew, { fur: '#8f8478', mane: '#f1ece0', top: '#27597c' });
	elder.hang(
		'disc',
		elder.hands[1],
		ink.woodLight,
		[0.028, STICK + 0.16, 0.028],
		[0, 0.08 - STICK / 2, 0]
	);
	elder.hang('dot', elder.hands[1], ink.woodTop, [0.05, 0.05, 0.05], [0, 0.17, 0]);

	// Everyone who goes the same way takes the same time for it, so nobody catches up with anyone. Those who go around
	// both islands come by every 75 seconds, and those who go through the rooms every 37.5, always in between.
	const around = { round: rounds.around, lap: 300 };
	const both = { round: rounds.both, lap: 112.5, stops: inside };
	const walkers: Walker[] = [
		{ ...around, who: guard, ahead: 0, stops: outside },
		{ ...around, who: baker, ahead: 75, stops: outside, arms: under(0.155) },
		{ ...around, who: runner, ahead: 150, stops: outside },
		// Takes its time instead of stopping
		{ ...around, who: elder, ahead: ELDER, uneven: hobble, arms: leanOnStick, ears: -0.4 },
		{
			...both,
			who: courier,
			ahead: BOTH,
			// Off the planks
			ears: 0.7,
			arms(who, step, x) {
				const over = across(x);
				who.swing(0, step);
				who.grab(1, 0.33, 0.2, 0.36);
				if (!over) return;
				who.keep();
				lantern(who);
				who.mix(over);
			},
			carry(t, x) {
				// The planks are gone before the idea lights up
				const over = across(x);
				idea.scale.setScalar(Math.max(0.0001, (over * 2 - 1) * (0.19 + Math.sin(t * 3) * 0.02)));
				plank.scale.setScalar(Math.max(0.0001, 1 - over * 2));
			}
		},
		{ ...both, who: porter, ahead: BOTH + 37.5, arms: under(0.02) },
		{ ...both, who: stroller, ahead: BOTH + 75 }
	];
	const acts = walkers.map(stroll);
	const foresee: Foresee = (t) => acts.map((act) => act.where(t));
	const walk = (t: number) => {
		for (const act of acts) act(t);
		// The bridges carry them where they are now, so on the next frame everyone stands on the planks as they hang.
		loads.clear();
		for (const w of walkers) loads.add(w.who.root.position);
	};
	return Object.assign(walk, { foresee });
}
