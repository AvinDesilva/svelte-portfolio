import { Quaternion, Vector3 } from 'three';
import type { Troop } from './crowd';
import { smooth } from './ease';
import { lasts, SHUFFLE, shuffled, turning, walked, wrap } from './gait';
import { seeded } from './kit';
import { floorAt } from './map';
import { PACE, SIZE, type Monkey, type Stance } from './monkey';
import { leap, Trails, type Need, type Spot, type Trail } from './spots';
import { Talk } from './talk';

/** Where someone is on the ground, and which way it faces. */
export interface Place {
	x: number;
	z: number;
	facing: number;
}
/** Everyone who walks a fixed round, at any time to come. Seen from the middle of the world. */
export type Foresee = (t: number) => Place[];

/** How fast monkeys walk, for each second. */
const SPEED = 0.62;
/** Seconds to get on a seat or off it, and to start or stop a job that is done standing. */
const HOP = 0.75;
/** Seconds between two decisions. They come at fixed times, so the same start always leads to the same day. */
const BEAT = 0.25;
/** Nobody moves before everything has risen. */
const FIRST = 7;
/** Steps in time when looking ahead, in seconds. */
const LOOK = 0.12;
/** Seconds that a monkey looks at where it is going before it gets up. */
const NOTICE = 1;
/** How far it can turn while it jumps on a seat or off it, and how far its head can turn. */
const SPIN = 1.5;
const NECK = 1;
/** Seconds from when someone comes to ask for a spot: the answer, and the end of it. */
const ANSWER = 2.25;
const ANSWERED = 3.25;
/** Seconds after which someone who finds no way looks at every spot, and at longer ways. */
const STUCK = 15;
/** Seconds after which a visitor stops waiting for a spot. */
const PATIENCE = 10;
/** Seconds that someone stands between others who are in the way before they make room. */
const CROWDED = 2;
/** The longest that a talk takes, in seconds. */
const LONGEST = 16;
/** Corners sharper than this are not walked round. */
const SHARP = 2;
/** The corners of a way are rounded from this far. */
const ROUND = 0.32;

/**
 * How close the middles of two monkeys may get, seen from above: their heads just don't touch. Ears fold back and
 * tails swing aside for whoever comes close, so only the tail of someone who walks needs room of its own.
 */
const APART = 0.92;
/** The same for a walker from another island, who doesn't look out for anyone here. */
const WIDE = 1.25;
/** How a tail is carried on the way: up and close behind, so it brushes along nothing. */
const CARRY: [up: number, low: number, high: number] = [0.6, -0.12, 0.12];
const TAIL = { long: 1.15, room: 0.62 };

/** How the hand turns that holds a tool while its owner talks. */
const TIPPED = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.9);

const length = (way: Vector3[]) =>
	way.reduce((sum, p, i) => sum + (i ? p.distanceTo(way[i - 1]) : 0), 0);

/** Whether two monkeys touch. `tails` counts the tail that each drags behind itself. */
export function touch(a: Place, b: Place, tails = false, apart = APART) {
	const [dx, dz] = [b.x - a.x, b.z - a.z];
	const far = Math.hypot(dx, dz);
	if (far < apart) return true;
	if (!tails || far > TAIL.long + TAIL.room) return false;
	/** Whether something this far away is over the tail of someone who faces this way. */
	const behind = (x: number, z: number, facing: number) => {
		const back = -(x * Math.sin(facing) + z * Math.cos(facing));
		const side = Math.abs(x * Math.cos(facing) - z * Math.sin(facing));
		return back > 0 && back < TAIL.long + 0.3 && side < TAIL.room;
	};
	return behind(dx, dz, a.facing) || behind(-dx, -dz, b.facing);
}

/** One piece of a trip: a walk without sharp corners, or a turn on the spot. */
interface Leg {
	from: number;
	long: number;
	/** The way walked, in short steps, and how long it is up to each. Without it this is a turn. */
	path?: { x: number[]; z: number[]; far: number[] };
	at: Place;
	turn: number;
	/** What the feet have done before this. */
	phase: number;
	/** How far the feet get in this, as `stride` counts it. */
	steps: number;
}

/** The whole way from one place to another, known in advance to the second. */
class Trip {
	readonly legs: Leg[] = [];
	readonly walks: number;
	/** When it arrives and starts to sit down, which is on a beat. */
	readonly end: number;

	constructor(
		/** When it gets up. */
		readonly start: number,
		readonly origin: Place,
		readonly goal: Place,
		points: { x: number; z: number }[],
		private size: number
	) {
		this.walks = start + HOP;
		let clock = this.walks;
		const way = points.filter(
			(p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > 0.02
		);
		const heading = (i: number) => Math.atan2(way[i + 1].x - way[i].x, way[i + 1].z - way[i].z);
		/** As far as it can turn from one way to another in a jump, if there is one. */
		const spin = (a: number, b: number, jumps: boolean) =>
			jumps ? Math.max(-SPIN, Math.min(SPIN, wrap(b - a))) : 0;
		let { facing } = origin;
		if (way.length > 1) facing += spin(facing, heading(0), leap(origin, way[0]) > 0);
		let phase = 0;
		const turnTo = (at: { x: number; z: number }, to: number) => {
			const turn = wrap(to - facing);
			if (Math.abs(turn) > 0.01) {
				const { long, steps } = turning(turn);
				this.legs.push({ from: clock, long, at: { ...at, facing }, turn, phase, steps });
				clock += long;
				phase += steps;
			}
			facing = to;
		};
		for (let i = 0; i < way.length - 1;) {
			// As far as it goes without a sharp corner
			let last = i + 1;
			while (last < way.length - 1 && Math.abs(wrap(heading(last) - heading(last - 1))) < SHARP)
				last++;
			turnTo(way[i], heading(i));
			const path = this.round(way.slice(i, last + 1));
			const whole = path.far[path.far.length - 1];
			const steps = whole / this.pace;
			const long = lasts(whole, SPEED);
			this.legs.push({ from: clock, long, path, at: { ...way[i], facing }, turn: 0, phase, steps });
			clock += long;
			phase += steps;
			facing = heading(last - 1);
			i = last;
		}
		const end = way[way.length - 1];
		turnTo(end, goal.facing - spin(facing, goal.facing, leap(end, goal) > 0));
		this.end = Math.ceil(clock / BEAT) * BEAT;
	}

	private get pace() {
		return (PACE * this.size) / SIZE;
	}

	private round(points: { x: number; z: number }[]) {
		const [x, z]: number[][] = [[], []];
		const add = (px: number, pz: number) => void (x.push(px), z.push(pz));
		add(points[0].x, points[0].z);
		for (let i = 1; i < points.length - 1; i++) {
			const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
			const before = Math.hypot(b.x - a.x, b.z - a.z);
			const after = Math.hypot(c.x - b.x, c.z - b.z);
			const cut = Math.min(ROUND, before / 2, after / 2);
			for (let k = 0; k <= 8; k++) {
				const u = k / 8;
				const [p, q, r] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
				const mix = (from: number, corner: number, to: number) =>
					p * (corner + ((from - corner) * cut) / before) +
					q * corner +
					r * (corner + ((to - corner) * cut) / after);
				add(mix(a.x, b.x, c.x), mix(a.z, b.z, c.z));
			}
		}
		const end = points[points.length - 1];
		add(end.x, end.z);
		const far = [0];
		for (let i = 1; i < x.length; i++)
			far.push(far[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
		return { x, z, far };
	}

	/** Where it is at time `t`, with what its feet do then and how much they do it, from 0 to 1. */
	at(t: number, to: Place & { phase?: number; effort?: number }) {
		to.phase = to.effort = 0;
		const { legs } = this;
		if (!legs.length) return Object.assign(to, this.origin);
		let leg = legs[0];
		for (const one of legs) if (one.from <= t) leg = one;
		const { path, long, at, turn } = leg;
		const time = Math.min(long, Math.max(0, t - leg.from));
		if (!path) {
			const k = smooth(time / long);
			to.x = at.x;
			to.z = at.z;
			to.facing = at.facing + turn * k;
			to.phase = leg.phase + leg.steps * k;
			to.effort = shuffled(time, long);
			return to;
		}
		const whole = path.far[path.far.length - 1];
		const { gone, effort } = walked(time, whole, SPEED);
		let i = 1;
		while (i < path.far.length - 1 && path.far[i] < gone) i++;
		const step = path.far[i] - path.far[i - 1] || 1;
		const k = Math.min(1, Math.max(0, (gone - path.far[i - 1]) / step));
		to.x = path.x[i - 1] + (path.x[i] - path.x[i - 1]) * k;
		to.z = path.z[i - 1] + (path.z[i] - path.z[i - 1]) * k;
		const way = (j: number) => Math.atan2(path.x[j] - path.x[j - 1], path.z[j] - path.z[j - 1]);
		// Turns little by little from the middle of one step to the middle of the next
		const here = way(i);
		const near = k < 0.5 ? Math.max(1, i - 1) : Math.min(path.x.length - 1, i + 1);
		// On a long straight step only near its ends
		const reach = Math.min(0.5, 0.08 / step);
		const share = Math.max(0, 1 - Math.min(k, 1 - k) / reach) / 2;
		to.facing = here + wrap(way(near) - here) * share;
		to.phase = leg.phase + gone / this.pace;
		to.effort = effort;
		return to;
	}
}

/** One monkey that lives on an island and decides for itself where to go. */
class Resident {
	/** Where it works or is heading for. */
	spot: Spot | null = null;
	trip: Trip | null = null;
	/** The spot it stands beside, waiting for whoever is there. */
	wants: Spot | null = null;
	/** Where it goes once it gets up from here: to a spot, or to ask for one. */
	next: { spot: Spot | null; wants: Spot | null; visits?: boolean } | null = null;
	/** Whether it only comes to talk with whoever is there. */
	visits = false;
	/** Its talk with someone, and which side of it this one is. */
	talk: { with: Resident; side: 0 | 1; talk: Talk } | null = null;
	/** How much it would like to talk. */
	lonely = 0;
	/** The spot that someone told it about. */
	hint: Spot | null = null;
	/** Since when it has been asking. */
	private asked = NaN;
	/** When it has had enough of what it does. */
	until = 0;
	/** How much it feels like each kind of thing, from 0 on. */
	needs: Record<Need, number>;
	/** The last few spots it was at. */
	past: Spot[] = [];
	/** Where it stands still when it is at no spot. */
	stays: Place = { x: 0, z: 0, facing: 0 };
	/** The pose it gets up from. */
	from: Stance | null = null;
	/** Who asks it for its spot, since when, and whether it says no. */
	guest: { from: number; who: Resident; at: Place; no: boolean } | null = null;
	/** How far it turns its body and its head to look at something, and how much that counts, all three eased. */
	private gaze = { body: 0, head: 0, much: 0, low: 0, t: 0, steps: 0 };
	readonly still: Stance;
	private now: Place & { phase?: number; effort?: number } = { x: 0, z: 0, facing: 0 };

	constructor(
		readonly who: Monkey,
		readonly likes: Spot[],
		rand: () => number
	) {
		this.lonely = rand();
		this.needs = { rest: rand(), learn: rand(), make: rand(), play: rand() };
		this.still = who.stand().stance();
	}

	/** Where it will be at `t`, as far as is decided. */
	where(t: number, to: Place) {
		const { trip } = this;
		if (!trip) return Object.assign(to, this.stays);
		if (t < trip.walks)
			return between(trip.origin, trip.legs[0]?.at ?? trip.origin, (t - trip.start) / HOP, to);
		if (t < trip.end) return trip.at(t, to);
		return between(trip.at(t, to), trip.goal, (t - trip.end) / HOP, to);
	}

	/** How long it has been asking. */
	ask(t: number) {
		if (Number.isNaN(this.asked)) this.asked = t;
		return t - this.asked;
	}
	calm() {
		this.asked = NaN;
		this.wants = null;
		this.refused = this.visits = false;
	}

	/** Poses it, unless it is busy at a spot. */
	move(t: number) {
		const { who, trip, now, still } = this;
		if (trip && t >= trip.start) {
			who.stand();
			who.head.rotation.y = this.ahead(t);
			if (t < trip.walks) {
				const k = Math.max(0, (t - trip.start) / HOP);
				const land = trip.legs[0]?.at ?? trip.origin;
				who.place(land.x, floorAt(land.x, land.z), land.z, land.facing);
				if (this.from) {
					who.ease(this.from, smooth(k));
					who.root.position.y += leap(this.from.at, land) * 4 * k * (1 - k);
				}
				return;
			}
			this.from = null;
			trip.at(t, now);
			who.stride(now.phase!);
			who.curl(...CARRY);
			who.swing(0, now.phase!);
			who.swing(1, now.phase!);
			who.head.rotation.x = -0.06;
			who.ease(still, now.effort!);
			who.head.rotation.y = this.ahead(t);
			who.place(now.x, floorAt(now.x, now.z), now.z, now.facing);
			return;
		}
		if (!this.wants) return;
		const { x, z, facing } = this.stays;
		who
			.stand()
			.curl(...CARRY)
			.place(x, floorAt(x, z), z, facing);
		if (this.visits) return;
		const since = t - this.asked;
		// Waves once the other one looks
		const wave = smooth((since - 0.6) * 2.5) * (1 - smooth((since - ANSWER + 0.4) * 2.5));
		if (wave > 0) {
			who.grab(1, 0.6 + Math.sin(t * 9) * 0.09, 0.62, 0.36, [1, -0.6, 0]);
			who.ease({ ...still, at: who.root.position, facing }, wave);
		}
		who.look(wave * 0.6, 0, this.refused ? -0.8 : 0.6);
		// A sigh
		if (this.refused) who.head.rotation.x = 0.22 * smooth((since - ANSWER - 0.5) * 2);
	}

	/** Whether the one it asks says no. */
	refused = false;

	/** How far its head turns towards where it is going, at time `t` of a trip. */
	private ahead(t: number) {
		const { trip, now, spot, wants } = this;
		const to = (wants ?? spot)?.job.at;
		if (!trip || !to) return 0;
		this.where(t, now);
		const [x, z] = [to[0] - now.x, to[2] - now.z];
		// Something behind it can't be seen, so the head comes round with the body
		const turn = Math.sin(wrap(Math.atan2(x, z) - now.facing)) * 0.8;
		return turn * smooth(Math.hypot(x, z) / 0.8) * smooth((trip.end - t) / 0.5);
	}

	/** Turns to whoever asks, or to where it goes next, while it is still at a spot. */
	turn(t: number) {
		const { who, spot, trip, guest, next, stays, gaze } = this;
		const step = Math.max(0, Math.min(0.1, t - gaze.t));
		const near = 1 - Math.exp(-step * 6);
		gaze.t = t;
		const { talk } = this;
		if ((!spot && !talk) || (trip && t >= trip.start)) {
			gaze.much = gaze.low = gaze.body = gaze.head = who.twist = 0;
			return;
		}
		const goal = next && (next.wants ?? next.spot);
		const stands = who.hips[0].rotation.x === 0;
		let turned = 0;
		const about = talk && placeOf(talk.talk.about);
		const to = goal
			? placeOf(goal)
			: talk
				? talk.talk.points(t, talk.side)
					? about
					: talk.with.stays
				: guest && t > guest.from + 0.2
					? guest.at
					: null;
		// Whoever stands at its work can turn round on its feet
		const most = spot?.job.swivel ?? (spot && stands && (talk || guest) ? 1 : 0);
		/** How far something is to its side, and how much of that the body turns. */
		const aside = (at: { x: number; z: number }) => {
			const far = wrap(Math.atan2(at.x - stays.x, at.z - stays.z) - stays.facing);
			return [far, Math.sign(far) * Math.max(0, Math.min(most, Math.abs(far) - 0.5))];
		};
		if (to) {
			const [far, body] = aside(to);
			// Something right behind it could be on either side
			const rest = far - body;
			const head =
				goal || to === about ? Math.sin(rest) * NECK : Math.max(-NECK, Math.min(NECK, rest));
			turned = body;
			gaze.head += (head - gaze.head) * near;
		}
		const before = gaze.body;
		gaze.body += (turned - before) * (1 - Math.exp(-step * 3.5));
		gaze.much += ((to ? 1 : 0) - gaze.much) * near;
		gaze.low = Math.max(0, Math.min(1, gaze.low + (talk || guest ? step : -step) * 1.6));
		if (spot) spot.rest = talk || guest || gaze.low ? 1 : 0;
		if (gaze.much < 0.001 && !gaze.low) return;
		if (spot) spot.mixed = true;
		const { rotation } = who.head;
		who.root.rotation.y += gaze.body;
		who.twist = gaze.body;
		const speed = step && Math.abs(gaze.body - before) / step;
		if (stands && speed > 0.05) {
			// Small steps on the spot
			gaze.steps += step * SHUFFLE;
			const still = who.stance();
			who.stride(gaze.steps);
			who.ease(still, Math.min(0.8, speed));
		}
		if (gaze.low > 0.001 && stands && spot?.job.tool?.on === 'hand') {
			// Lowers its hands and what it holds
			const still = who.stance();
			who.grab(0, -0.3, 0.02, 0.4);
			who.grab(1, 0.3, 0.02, 0.4);
			// Its tip up, not at the other one
			who.level(1).multiply(TIPPED);
			who.ease(still, smooth(gaze.low));
		}
		rotation.y += (gaze.head - rotation.y) * gaze.much;
		rotation.x += (0 - rotation.x) * gaze.much;
		if (talk) {
			// As seen once it has turned there, or the arm would swing over when it passes right behind
			const [far, body] = aside(about!);
			talk.talk.pose(who, t, talk.side, far - body, !spot?.job.tool);
		}
		if (!guest) return;
		const s = t - guest.from - ANSWER;
		const answer = smooth(s * 5) * (1 - smooth((s - 0.6) * 4));
		if (guest.no) rotation.y += Math.sin(s * 14) * 0.24 * answer;
		else rotation.x += (0.5 - Math.cos(s * 14) * 0.5) * 0.3 * answer;
	}
}

function between(a: Place, b: Place, k: number, to: Place) {
	const s = smooth(k);
	const { x, z, facing } = a;
	to.x = x + (b.x - x) * s;
	to.z = z + (b.z - z) * s;
	to.facing = facing + wrap(b.facing - facing) * s;
	return to;
}

/**
 * The daily life on one island. Each monkey stays at a spot for a while, and then picks another one. It sets off only
 * once it knows a way on which it meets nobody, so nobody ever has to stop or step aside on the way.
 */
export class Life {
	readonly residents: Resident[] = [];
	/** Who else is there but never moves. Whoever is up on something needs less room. */
	fixtures: (Place & { apart?: number })[] = [];
	private trails: Trails;
	/** The walkers from other islands. */
	private passers: Foresee = () => [];
	/** The names of spots that a visitor of the page looks at up close. Someone always stays there. */
	private watched: string[] = [];
	private rand: () => number;
	private beat = Math.ceil(FIRST / BEAT);
	private turn = 0;

	constructor(
		readonly troop: Troop,
		private middle: Vector3,
		trail: Trail,
		seed: number
	) {
		troop.life = this;
		this.rand = seeded(seed);
		this.trails = new Trails([{ id: '', at: new Vector3(), trail }]);
	}

	/** Tells everyone here where the walkers from other islands will be. */
	meet(foresee: Foresee) {
		this.passers = foresee;
	}

	/** Lets a monkey live here. It starts at `spot`, and is there or at the spots it `likes` more often than elsewhere. */
	add(who: Monkey, spot: Spot, likes: Spot[] = []) {
		const one = new Resident(who, [spot, ...likes], this.rand);
		spot.take(who);
		one.spot = spot;
		one.stays = placeOf(spot);
		// The first ones get up soon, and the others one by one
		one.until = FIRST + ((this.residents.length * 5) % 9) * 7 + this.rand() * 5;
		this.residents.push(one);
		return this;
	}

	/** Keeps someone at the spots with these names, and brings someone there if nobody is. */
	watch(spots: string[]) {
		this.watched = spots;
	}

	/** Decides everything up to time `t`. */
	think(t: number) {
		for (; this.beat * BEAT <= t; this.beat++) this.decide(this.beat * BEAT);
	}

	private decide(t: number) {
		const { residents } = this;
		for (const one of residents) {
			for (const need of Object.keys(one.needs) as Need[]) one.needs[need] += BEAT / 150;
			one.lonely += BEAT / 120;
			if (one.talk && t >= one.talk.talk.end) one.talk = null;
			const { trip, spot } = one;
			if (spot && !trip) one.needs[spot.job.fills] *= 1 - BEAT / 30;
			if (one.next && t >= trip!.start) this.depart(one, t);
			else if (trip && t >= trip.end) this.arrive(one, trip, t);
			if (one.guest?.no && t > one.guest.from + ANSWERED) one.guest = null;
		}
		for (const one of residents) {
			if (one.trip || one.spot) continue;
			if (one.wants) this.wait(one, t);
			else if (t - one.until > CROWDED) this.crowd(one, t);
		}
		if (this.watched.length) this.staff(t);
		this.chat(t);
		// Only a few of them look for a way at one time, and everyone gets a turn.
		const turns = residents.map((_, i) => residents[(this.turn + i) % residents.length]);
		// Those who stand around or are waited for go first
		const urgent = (one: Resident) => +(!one.spot || !!one.guest);
		turns.sort((a, b) => urgent(b) - urgent(a));
		let tries = 0;
		for (const one of turns) {
			if (tries === 2) break;
			if (one.trip || one.talk) continue;
			if (!one.wants && t >= one.until) {
				tries++;
				this.leave(one, t);
			}
		}
		this.turn++;
	}

	/** Gets those around someone who can't get past them to move on. */
	private crowd(one: Resident, t: number) {
		for (const o of this.residents) {
			const near = Math.hypot(o.stays.x - one.stays.x, o.stays.z - one.stays.z) < 2.2;
			// Whoever is about to be asked stays for that
			const asked = o.spot && this.at(o.spot).some((other) => other !== o && other !== one);
			if (o.spot && !o.trip && near && !asked) o.until = Math.min(o.until, t);
		}
	}

	/** Sees to it that someone is at each spot that is looked at. */
	private staff(t: number) {
		const { residents, troop } = this;
		const kept = (one: Resident) =>
			this.watched.includes((one.next?.spot ?? one.spot)?.job.name ?? '');
		for (const one of residents) if (kept(one)) one.until = Math.max(one.until, t + 5);
		const empty = troop.spots.find(
			(spot) =>
				this.watched.includes(spot.job.name) &&
				!residents.some((one) => (one.next ? one.next.spot : one.spot) === spot)
		);
		if (!empty) return;
		const goal = placeOf(empty);
		const far = ({ stays }: Resident) => Math.hypot(stays.x - goal.x, stays.z - goal.z);
		const free = residents
			.filter((one) => !one.trip && !one.wants && !one.guest && !one.talk && !kept(one))
			.sort((a, b) => far(a) - far(b));
		// One after another, as it takes a moment to look for a way
		const one = free[this.turn % Math.max(1, Math.min(4, free.length))];
		const trip = one && this.plan(one, t, goal, empty);
		if (trip) this.go(one, trip, empty, null);
	}

	private arrive(one: Resident, trip: Trip, t: number) {
		one.trip = null;
		one.stays = { ...trip.goal };
		if (one.wants) return;
		const { spot } = one;
		if (!spot) return;
		// Poses it as it stands now, which it takes its seat from
		const { x, z, facing } = trip.at(trip.end, { x: 0, z: 0, facing: 0 });
		one.who.stand().place(x, floorAt(x, z), z, facing);
		spot.take(one.who, HOP, t);
		one.past = [spot, ...one.past].slice(0, 3);
		one.until = t + (40 + this.rand() * 80) * (spot.job.fills === 'rest' ? 1.4 : 1);
	}

	/** How much this one would like to be at a spot. */
	private wish(one: Resident, spot: Spot) {
		const at = placeOf(spot);
		const past = one.past.indexOf(spot);
		return (
			Math.min(2, one.needs[spot.job.fills]) +
			(one.likes.includes(spot) ? 0.45 : 0) +
			(one.hint === spot ? 3 : 0) +
			// One thing leads to another
			((one.spot ?? one.past[0])?.job.next?.includes(spot.job.name) ? 0.9 : 0) -
			(past < 0 ? 0 : 1 - past * 0.3) -
			Math.hypot(at.x - one.stays.x, at.z - one.stays.z) * 0.04 +
			this.rand() * 0.6
		);
	}

	/** Everyone who works at this spot, waits for it or is on the way to it. */
	private at(spot: Spot) {
		return this.residents.filter((one) =>
			[one.spot, one.wants, one.next?.spot, one.next?.wants].includes(spot)
		);
	}

	private leave(one: Resident, t: number) {
		if (one.spot && !one.guest && this.rand() < one.lonely * 0.2 && this.visit(one, t)) return;
		const choices = this.troop.spots
			.filter((spot) => spot !== one.spot)
			.map((spot) => ({ spot, wish: this.wish(one, spot) }))
			.sort((a, b) => b.wish - a.wish)
			// Whoever stands around, is waited for or finds no way for long looks at everything there is
			.slice(0, !one.spot || one.guest || t - one.until > STUCK ? Infinity : 5);
		for (const { spot } of choices) {
			const there = this.at(spot).filter((o) => o !== one);
			if (!there.length) {
				// Leaves its place so that whoever asked can get there
				if (one.guest && !this.follows(one.guest.who, one.spot!, one, spot)) continue;
				const trip = this.plan(one, t, placeOf(spot), spot);
				if (trip) return this.go(one, trip, spot, null);
			} else if (there.length === 1 && this.queue(one, there[0], spot, t)) return;
		}
	}

	/** Goes to ask for a spot that is taken, if the other one has been there for a while and could get away. */
	private queue(one: Resident, other: Resident, spot: Spot, t: number) {
		const { ask } = spot.job;
		if (!ask || other.trip || other.wants || other.guest || other.talk) return false;
		if (other.until - t > 45 || this.rand() < 0.4) return false;
		const seat = placeOf(spot);
		const { x, z } = this.trails.points.get(`:${ask}`)!;
		const goal = { x, z, facing: Math.atan2(seat.x - x, seat.z - z) };
		const trip = this.plan(one, t, goal, null);
		if (!trip) return false;
		// The other one has to get out while this one stands there, and this one too if the answer is no
		const [before, stays, from] = [one.trip, one.stays, one.spot];
		one.trip = one.spot = null;
		one.stays = goal;
		const back = this.troop.spots.some(
			(to) => !this.at(to).length && this.plan(one, trip.end + ANSWERED, placeOf(to), to)
		);
		const out =
			back &&
			this.troop.spots.some(
				(to) =>
					!this.at(to).length &&
					this.follows(one, spot, other, to) &&
					this.plan(other, trip.end + ANSWERED, placeOf(to), to)
			);
		one.trip = before;
		one.stays = stays;
		one.spot = from;
		if (!out) return false;
		// Whoever is there stays until it is asked
		other.until = Math.max(other.until, trip.end + ANSWERED + 0.5);
		this.go(one, trip, null, spot);
		return true;
	}

	/** Goes to talk with someone who is at a spot nearby. */
	private visit(one: Resident, t: number) {
		const near = this.residents
			.filter(
				(o) => o !== one && o.spot?.job.ask && this.listens(o) && this.at(o.spot).length === 1
			)
			.map((o) => ({ o, far: Math.hypot(o.stays.x - one.stays.x, o.stays.z - one.stays.z) }))
			.sort((a, b) => a.far - b.far);
		const other = near[Math.floor(this.rand() * Math.min(3, near.length))]?.o;
		if (!other) return false;
		const spot = other.spot!;
		const seat = placeOf(spot);
		const { x, z } = this.trails.points.get(`:${spot.job.ask}`)!;
		const goal = { x, z, facing: Math.atan2(seat.x - x, seat.z - z) };
		const trip = this.plan(one, t, goal, null);
		if (!trip || !this.escapes(one, trip, goal, trip.end + LONGEST)) return false;
		other.until = Math.max(other.until, trip.end + 0.5);
		this.go(one, trip, null, spot, true);
		return true;
	}

	/** Whether someone who goes to stand somewhere could get to a free spot from there at time `t`. */
	private escapes(one: Resident, trip: Trip, goal: Place, t: number) {
		const { stays, spot } = one;
		Object.assign(one, { trip: null, spot: null, stays: goal });
		const back = this.troop.spots.some(
			(to) => !this.at(to).length && this.plan(one, t, placeOf(to), to)
		);
		Object.assign(one, { trip: null, spot, stays });
		return back;
	}

	private listens(one: Resident) {
		return !one.trip && !one.wants && !one.guest && !one.talk && !one.spot?.job.deaf;
	}

	/** Lets two who work side by side talk now and then, if they can see each other without getting up. */
	private chat(t: number) {
		const free = this.residents.filter((o) => o.spot && this.listens(o) && o.until - t > LONGEST);
		for (const a of free)
			for (const b of free) {
				if (a === b || this.at(a.spot!).length > 1 || this.at(b.spot!).length > 1) continue;
				if (Math.min(a.lonely, b.lonely) < 0.4 || this.rand() > 0.02) continue;
				if (sees(a, b) && sees(b, a)) return this.talk(a, b, t, false);
			}
	}

	/** Lets `one` tell `other` about a spot that is free. */
	private talk(one: Resident, other: Resident, t: number, visit: boolean) {
		const free = this.troop.spots.filter((spot) => !this.at(spot).length);
		const first = Math.floor(this.rand() * free.length);
		const about =
			// Whoever came for the talk goes there next, so it needs a way
			(visit &&
				[...free.slice(first), ...free.slice(0, first)].find((spot) =>
					this.plan(other, t + LONGEST, placeOf(spot), spot)
				)) ||
			free[first];
		if (!about) return;
		const talk = new Talk(t, about, visit, this.rand);
		one.talk = { with: other, side: 0, talk };
		other.talk = { with: one, side: 1, talk };
		other.hint = about;
		for (const o of [one, other]) {
			o.lonely = 0;
			o.until = Math.max(o.until, talk.end + 2);
		}
	}

	/** Whether someone who asks could get to a spot once the other one has moved on to another. */
	private follows(one: Resident, spot: Spot, other: Resident, to: Spot) {
		const { stays } = other;
		other.stays = placeOf(to);
		const way = this.way(one, `:${spot.job.ask}`, `:${spot.job.door}`);
		other.stays = stays;
		return !!way;
	}

	/** Asks for a spot, and takes it once the other one has gone. */
	private wait(one: Resident, t: number) {
		const spot = one.wants!;
		const long = one.ask(t);
		const other = this.residents.find((o) => o !== one && o.spot === spot);
		if (one.visits) {
			if (one.talk) return;
			if (!long && other && !other.trip) return this.talk(other, one, t, true);
			one.calm();
			one.until = t;
			return;
		}
		if (other && !other.trip) {
			if (!long) {
				const no = this.rand() < 0.2 || this.watched.includes(spot.job.name);
				other.guest = { from: t, who: one, at: one.stays, no };
				one.until = t;
			}
			const no = other.guest?.no;
			if (long === ANSWER && no) one.refused = true;
			if (long === ANSWERED) {
				other.until = no ? Math.max(other.until, t + 30) : t;
				if (no) one.until = t;
			}
		}
		if (one.refused && long >= ANSWERED) {
			if (long > ANSWERED + CROWDED) this.crowd(one, t);
			return this.leave(one, t);
		}
		if (!other) {
			const trip = this.plan(one, t, placeOf(spot), spot);
			if (trip) return this.go(one, trip, spot, null);
		}
		if (long < PATIENCE) return;
		if (other) other.guest = null;
		one.calm();
		one.until = t;
	}

	/** Makes up its mind. Whoever sits looks there first, and gets up a moment later. */
	private go(one: Resident, trip: Trip, spot: Spot | null, wants: Spot | null, visits = false) {
		one.trip = trip;
		one.next = { spot, wants, visits };
		if (!one.spot) this.depart(one, trip.start);
	}

	private depart(one: Resident, t: number) {
		const { who } = one;
		const { spot, wants, visits = false } = one.next!;
		one.from = who.stance();
		one.from.at.y = who.root.position.y;
		one.spot?.leave(t);
		one.next = one.guest = null;
		one.calm();
		one.spot = spot;
		one.wants = wants;
		one.visits = visits;
		if (spot) one.hint = null;
	}

	/** Whether anyone from another island touches this place at time `t`. */
	private pass(t: number, p: Place) {
		const { x, z } = this.middle;
		return this.passers(t).some((q) =>
			touch(p, { x: q.x - x, z: q.z - z, facing: q.facing }, true, WIDE)
		);
	}

	/** The way past everyone who stays where they are. It may be a bit longer than usual, or up to twice as long if `far`. */
	private way(one: Resident, from: string, to: string, far = false) {
		const { residents, trails } = this;
		const parked = residents.filter((o) => o !== one && !o.trip).map((o) => o.stays);
		const here: Place = { x: 0, z: 0, facing: 0 };
		const route = trails.route(from, to, (a, b) => {
			const [p, q] = [trails.points.get(a)!, trails.points.get(b)!];
			const long = p.distanceTo(q);
			for (let d = 0; d <= long; d += 0.15) {
				here.x = p.x + ((q.x - p.x) * d) / long;
				here.z = p.z + ((q.z - p.z) * d) / long;
				if (parked.some((o) => touch(here, o)) || this.bump(here)) return true;
			}
			return false;
		});
		const way = route?.map((name) => trails.points.get(name)!);
		if (!way) return null;
		// Turning back on the way looks lost
		for (let i = 2; i < way.length; i++) {
			const [p, q, r] = way.slice(i - 2);
			const turn = Math.atan2(r.x - q.x, r.z - q.z) - Math.atan2(q.x - p.x, q.z - p.z);
			if (Math.abs(wrap(turn)) > SHARP) return null;
		}
		const most = far ? 2 : 1.3;
		return length(way) < this.long(from, to) * most + 0.3 ? way : null;
	}

	/** Whether this place is taken by someone who never moves. */
	private bump(p: Place) {
		return this.fixtures.some((o) => touch(p, o, false, o.apart));
	}

	/** Looks for a way on which it meets nobody. */
	private plan(one: Resident, now: number, goal: Place, spot: Spot | null) {
		const t = now + (one.spot ? NOTICE : 0);
		const others = this.residents.filter((o) => o !== one);
		const origin = one.stays;
		const from = one.spot ? `:${one.spot.job.door}` : this.nearest(origin);
		const to = spot ? `:${spot.job.door}` : this.nearest(goal);
		// Nobody goes a long way round someone, unless there has been no other way for a while
		const way = this.way(one, from, to, now - one.until > (one.spot ? STUCK : 3));
		if (!way) return null;
		const here: Place = { x: 0, z: 0, facing: 0 };
		const there: Place = { x: 0, z: 0, facing: 0 };
		const trip = new Trip(t, origin, goal, way, one.who.size);
		const before = one.trip;
		one.trip = trip;
		const done = others.reduce(
			(s, o) => Math.max(s, o.trip ? o.trip.end + HOP : 0),
			trip.end + HOP
		);
		let clear = true;
		for (let i = 0, s = now; clear && s <= done; i++, s += LOOK) {
			one.where(s, here);
			const moving = s > trip.start && s < trip.end;
			clear = !(
				this.bump(here) ||
				others.some((o) => {
					o.where(s, there);
					return touch(here, there, moving && !!o.trip && s < o.trip.end);
				}) ||
				// These keep more room, so every other look will do
				(moving && i % 2 === 0 && this.pass(s, here))
			);
		}
		one.trip = before;
		return clear ? trip : null;
	}

	private direct = new Map<string, number>();
	/** How long the way is with nobody on it. */
	private long(a: string, b: string) {
		const key = `${a} ${b}`;
		let far = this.direct.get(key);
		if (far === undefined) {
			const way = this.trails.route(a, b)!.map((name) => this.trails.points.get(name)!);
			far = length(way);
			this.direct.set(key, far);
		}
		return far;
	}

	private nearest({ x, z }: Place) {
		let best = '';
		let far = Infinity;
		for (const [name, p] of this.trails.points) {
			const d = Math.hypot(p.x - x, p.z - z);
			if (d < far) [best, far] = [name, d];
		}
		return best;
	}

	private spare: Place = { x: 0, z: 0, facing: 0 };

	/** Poses everyone who is on the way, and moves tails out of the way of others. */
	move(t: number) {
		const { residents, spare } = this;
		for (const one of residents) {
			one.move(t);
			one.turn(t);
		}
		const all = [
			...residents.map((one) => ({ ...one.where(t, spare) })),
			...this.passers(t).map((p) => ({ ...p, x: p.x - this.middle.x, z: p.z - this.middle.z }))
		];
		residents.forEach(({ who }, i) => {
			const me = all[i];
			let near = 2;
			let side = 0;
			const fold: [number, number] = [0, 0];
			for (const o of all) {
				if (o === me) continue;
				const far = Math.hypot(o.x - me.x, o.z - me.z);
				if (far > 2.4) continue;
				const right = (o.x - me.x) * Math.cos(me.facing) - (o.z - me.z) * Math.sin(me.facing);
				const front = (o.x - me.x) * Math.sin(me.facing) + (o.z - me.z) * Math.cos(me.facing);
				if (front < 0.1 && far < near) [near, side] = [far, right];
				for (const k of [0, 1] as const) {
					const ear = tip(me, k);
					const gap = Math.min(
						Math.hypot(o.x - ear.x, o.z - ear.z) - 0.42,
						...([0, 1] as const).map((j) => {
							const other = tip(o, j);
							return Math.hypot(other.x - ear.x, other.z - ear.z) - 0.2;
						})
					);
					fold[k] = Math.max(fold[k], smooth((0.45 - gap) / 0.3));
				}
			}
			who.dodge(near < 2 ? side : null, fold);
		});
	}
}

/** The middle of an ear, seen from above. */
function tip({ x, z, facing }: Place, side: 0 | 1) {
	const s = side ? 0.62 : -0.62;
	return { x: x + Math.cos(facing) * s, z: z - Math.sin(facing) * s };
}

/** Whether someone at a spot can look at someone close by without getting up. */
function sees({ spot, stays }: Resident, { stays: to }: Resident) {
	const [x, z] = [to.x - stays.x, to.z - stays.z];
	const turn = Math.abs(wrap(Math.atan2(x, z) - stays.facing));
	return Math.hypot(x, z) < 2.5 && turn - (spot?.job.swivel ?? 0) < 1.35;
}

/** Where a monkey is while it works at a spot. */
export function placeOf({ job }: Spot): Place {
	return { x: job.at[0], z: job.at[2], facing: job.facing };
}
