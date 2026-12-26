import { Vector3, type CatmullRomCurve3 } from 'three';
import type { Troop } from './crowd';
import { ink } from './kit';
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
	arms: (who: Monkey, step: number, x: number) => void;
}

/** Sends a monkey around a round that stays on its own island. */
export function stroll(w: Walker, height = floorAt) {
	const track = new Track(w.round);
	// As many steps as the way needs, so the feet don't slide
	const rate = w.round.getLength() / w.lap / PACE;
	const p = new Vector3();
	return (t: number) => {
		const facing = track.at((w.start + t / w.lap) % 1, p);
		const step = t * rate + w.start * 20;
		w.who.place(p.x, height(p.x, p.z), p.z, facing);
		w.who.stride(step);
		w.who.head.rotation.x = -0.08;
		w.arms(w.who, step, p.x);
		w.carry?.(t, p.x);
	};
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
	const atLibrary = (x: number) => x > 6.5;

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
	for (let i = 0; i < 4; i++)
		baker.hang(
			'banana',
			baker.body,
			ink.gold,
			[0.15, 0.15, 0.15],
			[i * 0.1 - 0.15, 0.22, 0.42],
			[1.4, 0, i * 0.4]
		);
	const runner = new Monkey(crew, { fur: '#3f3a3a', face: '#eba578', top: ink.red });
	const elder = new Monkey(crew, { fur: '#8f8478', mane: '#f1ece0', top: '#27597c' });
	const STICK = 0.52;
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
		{ who: baker, round: rounds.around, lap: 166, start: 0.3, arms: under(0.08) },
		{ who: runner, round: rounds.around, lap: 166, start: 0.6, arms: free },
		{
			who: elder,
			round: rounds.around,
			lap: 166,
			start: 0.82,
			arms(who, step) {
				who.swing(0, step);
				who.stick(1, step, STICK);
			}
		},
		{
			who: courier,
			round: rounds.both,
			lap: 107,
			start: 0.18,
			arms(who, step, x) {
				if (atLibrary(x)) return lantern(who);
				who.swing(0, step);
				who.grab(1, 0.33, 0.2, 0.36);
			},
			carry(t, x) {
				const out = atLibrary(x);
				idea.scale.setScalar(out ? 0.19 + Math.sin(t * 3) * 0.02 : 0.0001);
				plank.scale.setScalar(out ? 0.0001 : 1);
			}
		},
		{ who: porter, round: rounds.both, lap: 107, start: 0.6, arms: under(0.02) },
		{ who: stroller, round: rounds.both, lap: 107, start: 0.9, arms: free }
	];
	const acts = walkers.map((w) => stroll(w, ground));
	return (t: number) => {
		for (const act of acts) act(t);
		// The bridges carry them where they are now, so on the next frame everyone stands on the planks as they hang.
		loads.clear();
		for (const w of walkers) loads.add(w.who.root.position);
	};
}
