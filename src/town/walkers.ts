import { Vector3, type CatmullRomCurve3 } from 'three';
import type { Troop } from './crowd';
import { smooth } from './ease';
import { ink } from './kit';
import type { Foresee } from './life';
import { floorAt, ground, loads, rounds } from './map';
import { Monkey, PACE } from './monkey';

/** Even steps along a curve, worked out once. Finding a place on it then costs the same however long it is. */
export class Track {
	private spots: Vector3[];
	constructor(curve: CatmullRomCurve3) {
		this.spots = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.12));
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

export interface Walker {
	who: Monkey;
	round: CatmullRomCurve3;
	/** Seconds for one round, and how far along it this one starts. */
	lap: number;
	start: number;
	/** Shows and hides what is carried. `t` is the time, `x` the place. */
	carry?: (t: number, x: number) => void;
	arms: (who: Monkey, step: number, x: number, even: number) => void;
	/** Changes even steps into uneven ones, which must keep the same pace over time. */
	uneven?: (step: number) => number;
}

/** Sends a monkey around a round that stays on its own island. */
export function stroll(w: Walker, height = floorAt) {
	const track = new Track(w.round);
	// As many steps as the way needs, so the feet don't slide
	const rate = w.round.getLength() / w.lap / PACE;
	/** How much of the round one unit of `stride` is. */
	const ahead = PACE / w.round.getLength();
	const p = new Vector3();
	/** Puts `p` where it is at time `t`, and returns what its feet do and which way it faces. */
	const find = (t: number) => {
		const even = t * rate + w.start * 20;
		const step = w.uneven?.(even) ?? even;
		const facing = track.at((w.start + t / w.lap + (step - even) * ahead + 1) % 1, p);
		return { even, step, facing };
	};
	const act = (t: number) => {
		const { even, step, facing } = find(t);
		w.who.place(p.x, height(p.x, p.z), p.z, facing);
		w.who.stride(step);
		w.who.head.rotation.x = -0.08;
		w.arms(w.who, step, p.x, even);
		w.carry?.(t, p.x);
	};
	/** Where it is at any time, before it steps aside for anyone. */
	const where = (t: number) => {
		const { facing } = find(t);
		return { x: p.x, z: p.z, facing };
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

/** How far each walker steps aside, worked out for all of them before anyone moves. */
const aside: number[] = [];
/** Lets walkers who meet or pass step around each other instead of going through. */
function makeWay(walkers: Walker[]) {
	for (const [i, { who }] of walkers.entries()) {
		const { position: p, rotation } = who.root;
		let step = 0;
		for (const [j, { who: other }] of walkers.entries()) {
			if (i === j) continue;
			const q = other.root.position;
			const near = Math.exp(-((p.x - q.x) ** 2 + (p.z - q.z) ** 2) / 1.3);
			if (near < 0.01) continue;
			// Whoever comes the other way also keeps to its own right. Going the same way, one takes the left.
			const same = (1 + Math.cos(rotation.y - other.root.rotation.y)) / 2;
			step += near * (1 - same + (i < j ? same : -same));
		}
		// There is less room between the ropes of a bridge
		const room = 0.32 + 0.14 * smooth(Math.abs(p.x) - 4.4);
		aside[i] = Math.max(-1, Math.min(1, step)) * room;
	}
	for (const [i, { who }] of walkers.entries()) {
		if (!aside[i]) continue;
		const { position: p, rotation } = who.root;
		p.x -= Math.cos(rotation.y) * aside[i];
		p.z += Math.sin(rotation.y) * aside[i];
		p.y = ground(p.x, p.z);
	}
}

/** The monkeys that wander in and out of all rooms and over the bridges. */
export function travellers(crew: Troop) {
	/** Both hands under something held at height `y`. */
	const under = (y: number) => (who: Monkey) => {
		who.grab(0, -0.14, y, 0.41);
		who.grab(1, 0.14, y, 0.41);
	};
	const lantern = under(0.1);
	const free = (who: Monkey, step: number) => {
		who.swing(0, step);
		who.swing(1, step);
	};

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

	// Keeps its ears up, off the planks
	courier.look(0, 0, 0.7);
	elder.look(0, 0, -0.4);

	const walkers: Walker[] = [
		{ who: guard, round: rounds.around, lap: 166, start: 0.08, arms: free },
		{ who: baker, round: rounds.around, lap: 166, start: 0.3, arms: under(0.155) },
		{ who: runner, round: rounds.around, lap: 166, start: 0.6, arms: free },
		{
			who: elder,
			round: rounds.around,
			// Takes its time, and the others go past
			lap: 300,
			start: 0.82,
			uneven: hobble,
			arms: leanOnStick
		},
		{
			who: courier,
			round: rounds.both,
			lap: 107,
			start: 0.18,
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
		{ who: porter, round: rounds.both, lap: 107, start: 0.6, arms: under(0.02) },
		{ who: stroller, round: rounds.both, lap: 107, start: 0.9, arms: free }
	];
	const acts = walkers.map((w) => stroll(w, ground));
	const foresee: Foresee = (t) => acts.map((act) => act.where(t));
	const walk = (t: number) => {
		for (const act of acts) act(t);
		makeWay(walkers);
		// The bridges carry them where they are now, so on the next frame everyone stands on the planks as they hang.
		loads.clear();
		for (const w of walkers) loads.add(w.who.root.position);
	};
	return Object.assign(walk, { foresee });
}
