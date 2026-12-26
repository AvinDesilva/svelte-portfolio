import { Quaternion, Vector3 } from 'three';
import type { Size, Troop } from './crowd';
import { smooth } from './ease';
import { lasts, SHUFFLE, shuffled, turning, walked, wrap } from './gait';
import type { Item, Lying } from './items';
import { seeded } from './kit';
import { floorAt } from './map';
import { PACE, SIZE, type Monkey, type Stance } from './monkey';
import { leap, Trails, type Need, type Spot, type Trail } from './spots';
import { Gift, Talk, type Meeting } from './talk';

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
/** The same with its arms over a rim, so there is time to take something out. */
const LONG_NOTICE = 3.5;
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
/** Seconds from reaching for something until it is in the hand, or lies where it should. */
const FETCH = 0.75;
/** The same over a rim, how high above it the hand goes, and how long it takes to get in and out. */
const REACH = { fetch: 1.75, high: 0.36, over: 0.9 };
/** Seconds until something is out over the rim. */
const LIFT = 0.6;
/** Seconds that it takes to get the arms back before leaving. */
const CLEAR = 0.9;
/** Seconds that it takes to eat a banana, and until another one lies in its place. */
const MEAL = 9;
const RENEW = 20;
/** How many bites a banana takes. */
const BITES = 4;
/** Where the left hand is when it carries something, seen from the body. */
const CARRIED: Size = [-0.25, 0.05, 0.42];
/** Where it is just after taking something out over a rim. */
const AT_CHEST: Size = [-0.26, 0.42, 0.36];
/** Corners sharper than this are not walked round. */
const SHARP = 2;
/** The corners of a way are rounded from this far. */
const ROUND = 0.32;
/** How far back and ahead on its way a monkey looks to see which way to face. */
const AROUND = 0.3;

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

/** A way in short steps, and how long it is up to each. */
interface Path {
	x: number[];
	z: number[];
	far: number[];
}

/** One piece of a trip: a walk without sharp corners, or a turn on the spot. */
interface Leg {
	from: number;
	long: number;
	/** The way walked. Without it this is a turn. */
	path?: Path;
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
		along(path, gone, to);
		// Faces from a bit behind to a bit ahead, so it comes round little by little on a tight corner too
		const around = Math.max(0.01, Math.min(AROUND, gone, whole - gone));
		const back = along(path, gone - around, { x: 0, z: 0 });
		const front = along(path, gone + around, { x: 0, z: 0 });
		to.facing = Math.atan2(front.x - back.x, front.z - back.z);
		to.phase = leg.phase + gone / this.pace;
		to.effort = effort;
		return to;
	}
}

/** The point on a way after this distance. */
function along<P extends { x: number; z: number }>(path: Path, gone: number, to: P) {
	const { x, z, far } = path;
	let i = 1;
	while (i < far.length - 1 && far[i] < gone) i++;
	const k = Math.min(1, Math.max(0, (gone - far[i - 1]) / (far[i] - far[i - 1] || 1)));
	to.x = x[i - 1] + (x[i] - x[i - 1]) * k;
	to.z = z[i - 1] + (z[i] - z[i - 1]) * k;
	return to;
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
	talk: { with: Resident; side: 0 | 1; talk: Meeting } | null = null;
	/** How much it would like to talk. */
	lonely = 0;
	/** The spot that someone told it about. */
	hint: Spot | null = null;
	/** When it last came to a spot. */
	settled = -Infinity;
	/** What it has in its left hand. */
	holds: Item | null = null;
	/** Something that it takes from somewhere, or puts down there, and since when. */
	errand: { item: Item; to: Lying | null; from: number } | null = null;
	/** Where and when it took something out over a rim, and until when it keeps that high. */
	taken: { at: Size; from: number; until: number } | null = null;
	/** Since when it has been eating what it holds. */
	meal: number | null = null;
	/** Where the left hand is for all that, seen from the body: where it goes, how far it has got, and how much it counts. */
	private grip = {
		to: new Vector3(),
		mid: new Vector3(),
		at: new Vector3(),
		much: 0,
		high: 0,
		t: 0
	};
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

	/** Whether its left hand has something to do, or will have as soon as it can. */
	get busy() {
		return !!this.errand || this.meal !== null || !!this.holds;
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
		const stands = !spot || spot.stands;
		let turned = 0;
		const about = talk?.talk.about && placeOf(talk.talk.about);
		const to =
			this.errand && spot?.job.rim
				? null
				: goal
					? placeOf(goal)
					: talk
						? about && talk.talk.points(t, talk.side)
							? about
							: talk.with.stays
						: guest && t > guest.from + 0.2
							? guest.at
							: null;
		// Whoever stands at its work can turn round on its feet, once its arms are out of the way
		const free = !spot?.job.rim || (spot.out < 0.05 && !trip);
		const most = spot?.job.swivel ?? (spot && stands && free && (talk || guest) ? 1 : 0);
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
		gaze.low = Math.max(
			0,
			Math.min(1, gaze.low + (talk || guest || this.busy ? step : -step) * 1.6)
		);
		if (spot) spot.back = trip ? t > trip.start - CLEAR : !!talk || !!guest;
		if (spot) spot.rest = talk || guest || this.busy || gaze.low ? 1 : 0;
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
			const [far, body] = about ? aside(about) : [0, 0];
			// It doesn't poke the other one, or whoever is there
			const reach = (at: { x: number; z: number }) => {
				const [x, z] = [at.x - stays.x, at.z - stays.z];
				const beside = Math.abs(wrap(Math.atan2(x, z) - stays.facing - far));
				return beside < 0.9 ? (Math.hypot(x, z) - 0.62) / who.size : Infinity;
			};
			const room = Math.min(reach(talk.with.stays), about ? reach(about) : Infinity);
			talk.talk.pose(who, t, talk.side, far - body, !spot?.job.tool, room);
		}
		if (!guest) return;
		const s = t - guest.from - ANSWER;
		const answer = smooth(s * 5) * (1 - smooth((s - 0.6) * 4));
		if (guest.no) rotation.y += Math.sin(s * 14) * 0.24 * answer;
		else rotation.x += (0.5 - Math.cos(s * 14) * 0.5) * 0.3 * answer;
	}

	/** Moves the left hand to what it takes, gives, carries or eats. Comes after everything else. */
	hold(t: number) {
		const { who, talk, errand, meal, holds, grip, spot } = this;
		const step = Math.max(0, Math.min(0.1, t - grip.t));
		grip.t = t;
		const to = this.handle(t);
		if (!to && !grip.much) return;
		if (to) {
			grip.to.copy(to);
			if (!grip.much) {
				// Sets off from where the hand is
				who.hands[0].updateWorldMatrix(true, false);
				who.body.worldToLocal(who.hands[0].getWorldPosition(grip.at));
				grip.mid.copy(grip.at);
			}
		}
		// Eased twice, so it sets off gently too
		const near = 1 - Math.exp(-step * 7);
		grip.mid.lerp(grip.to, near);
		grip.at.lerp(grip.mid, near);
		grip.much = Math.max(0, Math.min(1, grip.much + (to ? step * 4 : step * -1.8)));
		if (spot?.who === who) spot.mixed = true;
		const before = who.stance();
		const { x, y, z } = grip.at;
		// Over a rim the elbow goes up
		const high = this.taken || (errand && spot?.job.rim) ? 1 : 0;
		grip.high += (high - grip.high) * (grip.much ? 1 - Math.exp(-step * 5) : 1);
		const up = grip.high;
		who.grab(0, x, y, z, [-1 + up * 0.5, -0.5 + up * 1.5, -0.3 + up * 0.3]);
		who.level(0);
		if (meal !== null && holds) {
			const { bite, chew } = eating(t - meal);
			who.head.rotation.x += 0.12 - bite * 0.05;
			who.look(Math.max(smooth((bite - 0.35) / 0.4) * 0.9, chew * 0.35), 0, 0.5);
		} else if (errand && !talk) who.head.rotation.set(0.2, 0.35, 0);
		who.ease(before, smooth(grip.much));
	}

	/** Where its left hand should be now, seen from its body, or null if it is free. */
	private handle(t: number): Vector3 | null {
		const { who, talk, errand, meal, holds, spot } = this;
		const { node } = who.troop;
		const seen = (p: Vector3) => {
			who.body.updateWorldMatrix(true, false);
			return who.body.worldToLocal(node.localToWorld(p));
		};
		if (errand) {
			hand.set(...(errand.to ?? errand.item.lies).at);
			if (spot?.job.rim) hand.y += t < errand.from + REACH.over ? REACH.high : 0.08;
			return seen(hand);
		}
		if (holds && this.taken) {
			// Out of the cart the way it came: up, back to the chest, and lower only on the way
			const { at, from, until } = this.taken;
			if (t < from + LIFT) return seen(hand.set(at[0], at[1] + REACH.high, at[2]));
			if (t < until) return hand.set(...AT_CHEST);
			this.taken = null;
		}
		if (talk?.talk instanceof Gift && talk.talk.reaches(t, talk.side)) {
			const { stays, who: other } = talk.with;
			// Half way, at the height of their chests. The one who gets it takes it further up
			const high = (o: Monkey) => o.root.position.y + o.body.position.y * o.size;
			const y = (high(who) + high(other)) / 2 + 0.3 + (talk.side ? 0 : 0.24);
			return seen(hand.set((stays.x + this.stays.x) / 2, y, (stays.z + this.stays.z) / 2));
		}
		if (!holds) return null;
		if (meal === null) return hand.set(...CARRIED);
		const { bite } = eating(t - meal);
		return hand.set(-0.24 + bite * 0.22, 0.03 + bite * 0.11, 0.42 + bite * 0.02);
	}
}

const hand = new Vector3();

/** How someone eats a banana, `s` seconds after it began: how close it is to the mouth, and how much is left. */
function eating(s: number) {
	const each = MEAL / BITES;
	const n = Math.floor(s / each);
	const u = (s - n * each) / each;
	const bite = smooth((u - 0.1) * 3.5) * (1 - smooth((u - 0.5) * 3.5));
	const left = 1 - (Math.min(BITES, n) + (n < BITES ? smooth((u - 0.4) * 8) : 0)) / BITES;
	return { bite, left, chew: u > 0.75 || (n && u < 0.15) ? Math.abs(Math.sin(s * 9)) : 0 };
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
			this.handle(one, t);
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
		this.refill(t);
		// Only a few of them look for a way at one time, and everyone gets a turn.
		const turns = residents.map((_, i) => residents[(this.turn + i) % residents.length]);
		const ready = turns.filter(
			(one) => !one.trip && !one.talk && !(one.spot && one.busy) && !one.wants && t >= one.until
		);
		// One of those who stand around or are waited for goes first, and then one of the others, who may be in the way
		const urgent = ready.find((one) => !one.spot || one.guest);
		for (const one of [urgent, ready.find((o) => o !== urgent && o.spot && !o.guest)])
			if (one) this.leave(one, t);
		this.turn++;
	}

	/** Everything on this island that monkeys carry around. */
	get items() {
		return this.troop.spots.flatMap((spot) => spot.job.store ?? []);
	}

	/** Goes on with whatever someone does with its left hand. */
	private handle(one: Resident, t: number) {
		const { talk, errand, spot } = one;
		if (errand && t >= errand.from + (spot?.job.rim ? REACH.fetch : FETCH)) {
			const { item, to } = errand;
			const over = !to && spot?.job.rim && one.trip;
			one.taken = over ? { at: item.lies.at, from: t, until: one.trip!.start + HOP } : null;
			if (to) item.lay(to, t);
			else item.give(one.who, t);
			one.holds = to ? null : item;
			one.errand = null;
		}
		if (talk?.talk instanceof Gift && !talk.side && !one.holds) {
			const { item, from } = talk.talk;
			if (t >= from + Gift.SWAP) {
				item.give(one.who, t);
				one.holds = item;
				talk.with.holds = null;
			}
		}
		if (talk && t >= talk.talk.end) one.talk = null;
		if (one.meal !== null && t >= one.meal + MEAL) {
			const item = one.holds!;
			item.left = 0;
			item.lay(item.home, t);
			this.eaten.push({ item, at: t });
			one.meal = one.holds = null;
		}
		// Sees to what it has as soon as it sits or stands at its work
		if (!one.holds || !spot || one.trip || one.talk || one.errand || one.meal !== null) return;
		const item = one.holds;
		if (t < one.settled + HOP + 0.25) return;
		if (item.kind === 'banana') one.meal = t;
		else one.errand = { item, to: this.place(item, spot) ?? item.home, from: t };
		one.until = Math.max(one.until, t + (item.kind === 'banana' ? MEAL : FETCH) + 2);
	}

	/** What was eaten, and when. */
	private eaten: { item: Item; at: number }[] = [];

	/** Lays new ones where those came from that were eaten. */
	private refill(t: number) {
		this.eaten = this.eaten.filter(({ item, at }) => {
			if (t < at + RENEW) return true;
			item.renew(t);
			return false;
		});
	}

	/** Where someone at this spot can put this down, if anywhere. */
	private place(item: Item, { job }: Spot) {
		if (job.store?.includes(item)) return item.home;
		return job.desk && !this.items.some((o) => !o.holder && o.lies === job.desk) ? job.desk : null;
	}

	/** Something that lies ready at someone's spot. */
	private ready(spot: Spot) {
		const { eaten } = this;
		return spot.job.store?.find(
			(item) => !item.holder && item.lies === item.home && !eaten.some((o) => o.item === item)
		);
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
			.filter(
				(one) => !one.trip && !one.wants && !one.guest && !one.talk && !one.busy && !kept(one)
			)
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
		one.settled = t;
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
			(this.ready(spot) ? 0.5 : 0) +
			(one.spot &&
			this.items.some(
				(o) => !o.holder && o.lies === one.spot!.job.desk && spot.job.store?.includes(o)
			)
				? 1.5
				: 0) +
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
		const { spot: here, holds } = one;
		if (here && !one.guest) {
			const item = this.ready(here);
			// Tries for a while, and then goes without
			if (item && t - one.until < 4 && this.visit(one, t, item)) return;
			if (this.rand() < one.lonely * 0.2 && this.visit(one, t)) return;
		}
		/** A book that someone left here. */
		const left = here && this.items.find((o) => !o.holder && o.lies === here.job.desk);
		const choices = this.troop.spots
			.filter((spot) => spot !== here && (holds?.kind !== 'book' || this.place(holds, spot)))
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
				if (!trip) continue;
				this.go(one, trip, spot, null);
				// Takes along what belongs there, or a banana for itself
				const own = here && this.ready(here);
				if (left && spot.job.store?.includes(left)) one.errand = { item: left, to: null, from: t };
				else if (own?.kind === 'banana') one.errand = { item: own, to: null, from: t };
				return;
			} else if (!holds && there.length === 1 && this.queue(one, there[0], spot, t)) return;
		}
	}

	/** Goes to ask for a spot that is taken, if the other one has been there for a while and could get away. */
	private queue(one: Resident, other: Resident, spot: Spot, t: number) {
		const { ask } = spot.job;
		if (!ask || other.trip || other.wants || other.guest || other.talk || other.busy) return false;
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

	/** Goes to talk with someone who is at a spot nearby, or to give it something. */
	private visit(one: Resident, t: number, item?: Item) {
		const near = this.residents
			.filter(
				(o) =>
					o !== one &&
					o.spot?.job.ask &&
					this.listens(o) &&
					this.at(o.spot).length === 1 &&
					(!item || this.wants(o, item))
			)
			.map((o) => ({ o, far: Math.hypot(o.stays.x - one.stays.x, o.stays.z - one.stays.z) }))
			.sort((a, b) => a.far - b.far);
		// For a talk someone close by will do, but a present is worth a walk
		const some = near.slice(0, item ? undefined : 3);
		for (let tries = item ? 4 : 1; tries && some.length; tries--) {
			const [{ o: other }] = some.splice(Math.floor(this.rand() * some.length), 1);
			const spot = other.spot!;
			const seat = placeOf(spot);
			const { x, z } = this.trails.points.get(`:${spot.job.ask}`)!;
			const goal = { x, z, facing: Math.atan2(seat.x - x, seat.z - z) };
			const trip = this.plan(one, t, goal, null);
			if (!trip || !this.escapes(one, trip, goal, trip.end + LONGEST)) continue;
			other.until = Math.max(other.until, trip.end + 0.5);
			this.go(one, trip, null, spot, true);
			if (item) one.errand = { item, to: null, from: t };
			return true;
		}
		return false;
	}

	/** Whether someone at a spot could take this from a visitor there. */
	private wants({ spot, stays }: Resident, item: Item) {
		const { ask, desk } = spot!.job;
		if (item.kind === 'book' ? !desk || !this.place(item, spot!) : spot!.job.store) return false;
		const { x, z } = this.trails.points.get(`:${ask}`)!;
		const far = wrap(Math.atan2(x - stays.x, z - stays.z) - stays.facing);
		const turns = spot!.job.swivel ?? (spot!.stands ? 1 : 0);
		// The left hand doesn't reach far to the right
		const rest = far - Math.sign(far) * Math.min(turns, Math.max(0, Math.abs(far) - 0.5));
		return rest > -1.4 && rest < 0.7 && Math.hypot(x - stays.x, z - stays.z) < 1.6;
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
		return !one.trip && !one.wants && !one.guest && !one.talk && !one.busy && !one.spot?.job.deaf;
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
		const { holds } = other;
		if (holds) {
			const gift = new Gift(t, holds);
			one.talk = { with: other, side: 0, talk: gift };
			other.talk = { with: one, side: 1, talk: gift };
			one.lonely = other.lonely = 0;
			one.until = Math.max(one.until, gift.end + 2);
			other.until = gift.end;
			return;
		}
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
		const t = now + (one.spot ? (one.spot.job.rim ? LONG_NOTICE : NOTICE) : 0);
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
	move(t: number, lit = 1) {
		const { residents, spare } = this;
		for (const one of residents) {
			one.move(t);
			one.turn(t);
			one.hold(t);
			if (one.meal !== null) one.holds!.left = eating(t - one.meal).left;
		}
		for (const item of this.items) item.move(t, lit);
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
