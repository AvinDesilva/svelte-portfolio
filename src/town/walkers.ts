import type { CatmullRomCurve3 } from 'three';
import { ink } from './kit';
import { ground, loads, rounds } from './land';
import type { Crowd, Monkey } from './people';

interface Walker {
	who: Monkey;
	round: CatmullRomCurve3;
	/** Seconds for one round, and how far along it this one starts. */
	lap: number;
	start: number;
	/** Shows and hides what is carried. `t` is the time, `x` the place. */
	carry?: (t: number, x: number) => void;
	arms: (who: Monkey, step: number) => void;
}

/** The monkeys that wander in and out of both rooms and over the bridges. */
export function createWalkers(crowd: Crowd) {
	const both = (who: Monkey) => {
		who.reach(0, -0.95, -0.5, 0.15);
		who.reach(1, -0.95, -0.5, -0.15);
	};
	const free = (who: Monkey, step: number) => {
		who.reach(0, Math.sin(step) * 0.55, -0.15, -0.22);
		who.reach(1, -Math.sin(step) * 0.55, -0.15, 0.22);
	};

	// Carries planks to the library's side and brings an idea back, from one half of the mind to the other.
	const courier = crowd.monkey({ fur: '#8c5230', top: ink.gold });
	const idea = courier.hang('ball', courier.body, '#ffe9a0', [0.2, 0.2, 0.2], [0, 0.3, 0.46]);
	const plank = courier.hang('box', courier.body, ink.woodLight, [1.3, 0.09, 0.2], [0, 0.26, 0.4]);

	const porter = crowd.monkey({ fur: '#4a3226', top: '#3b8f96', cap: ink.red });
	for (let i = 0; i < 4; i++)
		porter.hang(
			'box',
			porter.body,
			['#b8434a', '#e8b144', '#27597c', '#3f8a5c'][i],
			[0.36, 0.075, 0.26],
			[0, 0.16 + i * 0.08, 0.4],
			[0, i * 0.35 - 0.4, 0]
		);

	const stroller = crowd.monkey({ fur: '#c07a3a', face: '#ffc79c', mane: ink.orange });

	const fetcher = crowd.monkey({ fur: '#6b4630', bib: ink.navy, top: ink.paper });
	fetcher.hang('box', fetcher.hands[1], ink.red, [0.16, 0.2, 0.36], [0, -0.14, 0]);
	const thinker = crowd.monkey({
		fur: '#c9c2b4',
		face: '#f09a78',
		top: '#7d4a6b',
		glasses: true
	});
	const novel = thinker.book('#e08a35');

	const guard = crowd.monkey({ fur: '#5e3d2a', bib: '#3f8a5c', top: ink.gold, cap: '#3f8a5c' });
	const baker = crowd.monkey({ fur: '#c07a3a', face: '#ffc79c', top: ink.paper });
	for (let i = 0; i < 4; i++)
		baker.hang(
			'banana',
			baker.body,
			ink.gold,
			[0.15, 0.15, 0.15],
			[i * 0.1 - 0.15, 0.22, 0.42],
			[1.4, 0, i * 0.4]
		);
	const runner = crowd.monkey({ fur: '#3f3a3a', face: '#eba578', top: ink.red });
	const elder = crowd.monkey({ fur: '#8f8478', mane: '#f1ece0', top: '#27597c' });
	elder.hang('limb', elder.hands[1], ink.woodLight, [0.05, 0.8, 0.05], [0, 0.35, 0.04]);

	const walkers: Walker[] = [
		{ who: guard, round: rounds.around, lap: 96, start: 0.08, arms: free },
		{ who: baker, round: rounds.around, lap: 96, start: 0.3, arms: both },
		{ who: runner, round: rounds.around, lap: 96, start: 0.6, arms: free },
		{
			who: elder,
			round: rounds.around,
			lap: 96,
			start: 0.82,
			arms(who, step) {
				who.reach(0, Math.sin(step) * 0.5, -0.15, -0.2);
				who.reach(1, -0.75 + Math.sin(step) * 0.2, -0.5, 0.15);
			}
		},
		{
			who: courier,
			round: rounds.both,
			lap: 62,
			start: 0.18,
			arms: both,
			carry(t, x) {
				const out = x > 6.5;
				idea.scale.setScalar(out ? 0.19 + Math.sin(t * 3) * 0.02 : 0.0001);
				plank.scale.set(out ? 0.0001 : 1.3, 0.09, 0.2);
			}
		},
		{ who: porter, round: rounds.both, lap: 62, start: 0.6, arms: both },
		{ who: stroller, round: rounds.both, lap: 62, start: 0.9, arms: free },
		{
			who: fetcher,
			round: rounds.workshop,
			lap: 30,
			start: 0.35,
			arms(who, step) {
				who.reach(0, Math.sin(step) * 0.6, -0.4);
				who.reach(1, -0.1, -0.1);
			}
		},
		{
			who: thinker,
			round: rounds.library,
			lap: 38,
			start: 0.3,
			arms: () => void (novel.rotation.z = 0)
		}
	];

	return (t: number) => {
		const spots = walkers.map((w) => {
			const u = (w.start + t / w.lap) % 1;
			return { p: w.round.getPointAt(u), dir: w.round.getTangentAt(u) };
		});
		spots.forEach(({ p }, i) => loads[i].copy(p));
		walkers.forEach((w, i) => {
			const { p, dir } = spots[i];
			const step = t * 5 + i;
			w.who.place(p.x, ground(p.x, p.z), p.z, Math.atan2(dir.x, dir.z));
			w.who.stride(step, 0.6);
			w.who.head.rotation.x = -0.08;
			w.arms(w.who, step);
			w.carry?.(t, p.x);
		});
	};
}
