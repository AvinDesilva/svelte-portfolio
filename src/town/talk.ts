import { smooth } from './ease';
import type { Item } from './items';
import type { Monkey } from './monkey';
import type { Spot } from './spots';

/** What someone can say with hands and face. */
export type Mime = 'eat' | 'read' | 'build' | 'sleep' | 'big';
type Act = Mime | 'hello' | 'ask' | 'point' | 'nod' | 'laugh' | 'shrug';

/** One thing that one of the two says, or both together. */
interface Line {
	by: 0 | 1 | 'both';
	act: Act;
	from: number;
	long: number;
}

/** What to show for a spot that someone tells about. */
const mimeOf = ({ job }: Spot): Mime =>
	job.mime ?? ({ rest: 'sleep', learn: 'read', make: 'build', play: 'big' } as const)[job.fills];

/** Something that two monkeys do together, face to face. */
export interface Meeting {
	readonly from: number;
	readonly end: number;
	/** The spot that it is about, if any. */
	readonly about: Spot | null;
	/** Whether this one looks at that spot at time `t`. */
	points(t: number, side: 0 | 1): boolean;
	/**
	 * Adds what one of the two does to the pose it already has. `towards` is the direction of what it points at, seen
	 * from its body, and `both` says that it has both hands free. Otherwise only the left one.
	 * `room` is how far it can point there.
	 */
	pose(who: Monkey, t: number, side: 0 | 1, towards: number, both: boolean, room: number): void;
}

/** Two monkeys who talk with gestures, one after the other. The first one tells, the second one listens. */
export class Talk implements Meeting {
	private lines: Line[] = [];
	readonly end: number;

	/** `about` is the spot that the first one tells about. `visit` says that the second one came for the talk. */
	constructor(
		readonly from: number,
		readonly about: Spot,
		visit: boolean,
		rand: () => number
	) {
		let clock = 0.5;
		const say = (by: Line['by'], act: Act, long: number) => {
			this.lines.push({ by, act, from: clock, long });
			clock += long;
		};
		if (visit) {
			say(1, 'hello', 1.4);
			say(1, 'ask', 1.4);
		}
		say(0, 'point', 2.1);
		say(0, mimeOf(about), 2.4);
		const answer = rand();
		if (answer < 0.35) say(1, 'big', 1.8);
		else if (answer < 0.55) say(1, 'shrug', 1.4);
		if (answer < 0.55) say(0, 'nod', 1);
		if (rand() < 0.5) say('both', 'laugh', 1.9);
		say(1, 'nod', 1.1);
		this.end = from + Math.ceil((clock + 0.4) * 4) / 4;
	}

	/** The one who listens looks there a moment later. */
	points(t: number, side: 0 | 1) {
		const line = this.lines.find((l) => l.act === 'point')!;
		const s = t - this.from - line.from - side * 0.4;
		return s > 0 && s < line.long - 0.4;
	}

	pose(who: Monkey, t: number, side: 0 | 1, towards: number, both: boolean, room: number) {
		const s = t - this.from;
		const here = smooth(s * 2) * smooth((this.end - t) * 2.5);
		const line = this.lines.find((l) => s >= l.from && s < l.from + l.long);
		const mine = line && (line.by === 'both' || line.by === side);
		if (!mine) return who.look(0, 0, here * 0.7);
		const u = s - line.from;
		const k = smooth(u * 2.4) * smooth((line.long - u) * 2.4);
		const before = who.stance();
		gesture(who, line.act, u, towards, both, room);
		who.ease(before, k);
	}
}

/** Someone comes, the second one, and gives the first one what it brought. The hands themselves are up to `Life`. */
export class Gift implements Meeting {
	/** Seconds until each of them holds out a hand, until it changes hands, and until they take the hands back. */
	static readonly OFFER = [2.3, 1.6];
	static readonly SWAP = 3.5;
	static readonly LET_GO = 4.25;

	readonly about = null;
	readonly end: number;

	constructor(
		readonly from: number,
		readonly item: Item
	) {
		this.end = from + 6.5;
	}

	points() {
		return false;
	}

	/** Whether this one holds its hand out to the other one. */
	reaches(t: number, side: 0 | 1) {
		const s = t - this.from;
		return s > Gift.OFFER[side] && s < Gift.LET_GO;
	}

	pose(who: Monkey, t: number, side: 0 | 1) {
		const s = t - this.from;
		const { rotation } = who.head;
		const during = (from: number, to: number) => smooth((s - from) * 2.5) * smooth((to - s) * 2.5);
		const here = during(0, this.end - this.from);
		if (side) {
			// Says hello, and is glad that the other one likes it
			const hello = during(0.3, 1.6);
			if (hello) {
				const before = who.stance();
				who.grab(1, 0.6 + Math.sin(s * 9) * 0.09, 0.62, 0.36, [1, -0.6, 0]);
				who.ease(before, hello);
			}
			const glad = during(4.9, 6.3);
			rotation.x += (0.5 - Math.cos((s - 4.9) * 9) * 0.5) * 0.26 * glad;
			who.look(Math.max(hello * 0.5, glad * 0.6), 0, here * 0.8);
			return;
		}
		// Sees what it gets, takes a closer look at it and nods
		const wow = during(1.8, 3.2);
		const closer = during(4.1, 5.3);
		const thanks = during(5.3, 6.4);
		rotation.x += closer * 0.3 + (0.5 - Math.cos((s - 5.3) * 11) * 0.5) * 0.3 * thanks;
		rotation.y -= closer * 0.25;
		who.look(Math.max(wow * 0.7, thanks * 0.7), 0, here);
	}
}

function gesture(who: Monkey, act: Act, u: number, towards: number, both: boolean, room: number) {
	const { rotation } = who.head;
	const talk = 0.25 + Math.abs(Math.sin(u * 7)) * 0.4;
	const hands = both ? ([0, 1] as const) : ([0] as const);
	const out = (hand: 0 | 1) => (hand ? 1 : -1);
	/** The hand for what needs only one. */
	const one = both && towards > 0 ? 1 : 0;
	switch (act) {
		case 'hello':
			who.grab(one, out(one) * (0.54 + Math.sin(u * 9) * 0.09), 0.62, 0.36, [out(one), -0.6, 0]);
			who.look(0.5, 0, 0.8);
			break;
		case 'ask':
		case 'shrug': {
			// Palms up, and a bit higher for a moment
			const up = Math.sin(Math.min(1, u / 1.2) * Math.PI) * 0.08;
			for (const h of hands) who.grab(h, out(h) * 0.46, 0.1 + up, 0.32);
			rotation.z += act === 'ask' ? 0.16 : -0.2;
			who.look(act === 'ask' ? talk : 0, 0, act === 'ask' ? 0.7 : -0.6);
			break;
		}
		case 'point': {
			// The left hand doesn't reach far to the right
			const way = Math.max(one ? -0.4 : -1.4, Math.min(one ? 1.4 : 0.4, towards));
			const poke = Math.max(0.36, Math.min(0.7, room)) + Math.sin(u * 8) * 0.04;
			who.grab(one, Math.sin(way) * poke, 0.36, Math.cos(way) * poke);
			who.look(talk, 0, 0.6);
			break;
		}
		case 'big': {
			const wide = smooth(u * 1.6) * 0.24;
			for (const h of hands)
				who.grab(h, out(h) * (0.26 + wide), 0.24 + Math.sin(u * 6) * 0.02, 0.4 - wide * 0.4);
			who.look(0.7, 0, 1);
			break;
		}
		case 'eat': {
			const bite = Math.sin(u * 5.5) * 0.5 + 0.5;
			who.grab(one, out(one) * (0.24 - bite * 0.12), 0.12 + bite * 0.16, 0.46);
			who.look(bite * 0.6, 0, 0.5);
			break;
		}
		case 'read':
			for (const h of hands) who.grab(h, out(h) * 0.13, 0.1, 0.44);
			rotation.x += 0.24;
			rotation.y += Math.sin(u * 4) * 0.16;
			who.look(talk * 0.5, 0.25, 0.3);
			break;
		case 'build': {
			const blow = Math.abs(Math.sin(u * 4.5));
			who.grab(one, out(one) * 0.26, 0.06 + blow * 0.28, 0.46 - blow * 0.06);
			who.look(talk, 0, 0.4);
			break;
		}
		case 'sleep':
			for (const h of hands) who.grab(h, out(h) * 0.1 - 0.2, 0.17, 0.4);
			rotation.z += 0.34;
			rotation.x += 0.1;
			who.look(0, 1, -0.7);
			break;
		case 'nod':
			rotation.x += (0.5 - Math.cos(u * 12) * 0.5) * 0.3;
			who.look(0, 0, 0.8);
			break;
		case 'laugh':
			for (const h of hands) who.grab(h, out(h) * 0.15, 0, 0.36);
			rotation.x += -0.16 + Math.sin(u * 15) * 0.05;
			who.look(0.95, 0.75, 0.2 + Math.sin(u * 15) * 0.5);
	}
}
