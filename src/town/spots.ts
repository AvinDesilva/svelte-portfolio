import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { Size, Troop } from './crowd';
import { smooth } from './ease';
import { openBook } from './props';
import { SIZE, type Monkey, type Stance } from './monkey';
import type { Mime } from './talk';

/** Seconds to take a tool, or to put it down. */
const REACH = 0.6;

/** How high to jump from one place to another: not at all if they are the same. */
export const leap = (a: { x: number; z: number }, b: { x: number; z: number }) =>
	Math.hypot(a.x - b.x, a.z - b.z) > 0.15 ? 0.34 : 0;

/** What a monkey can feel like. */
export type Need = 'rest' | 'learn' | 'make' | 'play';

/** Something that stays with a spot: whoever works there holds it, and it lies ready when nobody does. */
export class Tool {
	/** Its shapes hang on this, where a hand or the chest would be. */
	readonly node = new Object3D();
	/** What only shows in use, such as the water from a can. Seen from the body of whoever holds it. */
	readonly loose = new Object3D();

	/** Where it is while in use, seen from the hand or the body. */
	private place = new Vector3();
	private tilt = new Euler();

	/** `at` and `turn` are where it lies when nobody uses it. */
	constructor(
		private troop: Troop,
		readonly on: 'hand' | 'body',
		private at: Size,
		private turn: Size = [0, 0, 0]
	) {
		this.lay();
	}

	/** Where it was when it was last taken or put down, seen from what it hangs on since, and when that was. */
	private from = { at: new Vector3(), turn: new Quaternion(), size: new Vector3(), t: -Infinity };
	private held = false;

	/** Puts it back where it lies. With a time `t` it goes there bit by bit. */
	lay(t = -Infinity) {
		this.hang(this.troop.node, t);
		this.troop.node.add(this.loose);
		this.held = false;
		this.set();
		this.loose.scale.setScalar(0.0001);
	}

	/** Hangs it on something else without moving it. */
	private hang(on: Object3D, t: number) {
		const { node, from } = this;
		from.t = t;
		if (t > -Infinity) {
			node.updateWorldMatrix(true, false);
			on.updateWorldMatrix(true, false);
			new Matrix4()
				.copy(on.matrixWorld)
				.invert()
				.multiply(node.matrixWorld)
				.decompose(from.at, from.turn, from.size);
		}
		on.add(node);
	}

	/** Puts it right into its place, in the hand or on the table. The work can turn it from there. */
	set(size = 1) {
		const { node } = this;
		if (this.held) {
			node.position.copy(this.place);
			node.rotation.copy(this.tilt);
			node.scale.setScalar(1);
		} else {
			node.position.set(...this.at);
			node.rotation.set(...this.turn);
			// As big as in the hand of a grown monkey
			node.scale.setScalar(SIZE * size);
		}
	}

	/** Brings it a part of the way back to where it came from, as long as it hasn't arrived. */
	ease(t: number) {
		const { node, from } = this;
		const k = (t - from.t) / REACH;
		if (k >= 1) return;
		const back = 1 - smooth(k);
		node.position.lerp(from.at, back);
		node.quaternion.slerp(from.turn, back);
		node.scale.lerp(from.size, back);
	}

	/** Takes the place it has now as the one for use, and lays it down. */
	hold() {
		this.place.copy(this.node.position);
		this.tilt.copy(this.node.rotation);
		this.lay();
	}

	give(who: Monkey, t = -Infinity) {
		this.hang(this.on === 'hand' ? who.hands[1] : who.body, t);
		who.body.add(this.loose);
		this.held = true;
		this.set();
		this.loose.scale.setScalar(1);
	}
}

/** An open book that lies at this place, pages up, when nobody reads it. */
export function bookTool(troop: Troop, cover: string, x: number, y: number, z: number) {
	const tool = new Tool(troop, 'body', [x, y + 0.02, z], [-Math.PI / 2, 0, 0.4]);
	openBook(troop, tool.node, cover);
	tool.hold();
	return tool;
}

/** What there is to do at one place, for any monkey. */
export interface Job {
	name: string;
	/** Where it is done, seen from the middle of the island, and which way that faces. */
	at: Size;
	facing: number;
	/** The point of the island's trail from which it is entered: the place itself, or where to jump onto the seat from. */
	door: string;
	/** The point to ask for this place from, close by and in view of whoever is there. Left out, nobody asks for it. */
	ask?: string;
	/** How far the whole body can turn there to look at someone. Left out, only the head turns. */
	swivel?: number;
	/** The names of other jobs that make sense right after this one. */
	next?: string[];
	/** Whoever is there hears nobody. */
	deaf?: boolean;
	/** How others show it when they talk about it. Left out, that follows from what it is good for. */
	mime?: Mime;
	/** What it is good for. */
	fills: Need;
	tool?: Tool;
	/** How much higher the tail is held, and between which angles it may swing, where furniture is close behind. */
	tail?: [up: number, low?: number, high?: number];
	/** Sits down and puts on an expression: whatever stays the same all the time. */
	settle?: (who: Monkey) => void;
	/** One moment of the work. It may change only the monkey and the tool. */
	act?: (who: Monkey, t: number) => void;
}

/** A place where one monkey at a time does something. */
export class Spot {
	/** Whoever is here now. */
	who: Monkey | null = null;
	/** How the monkey was when it came, while it still changes from that to the work. */
	private from: Stance | null = null;
	private since = -Infinity;
	private over = 0;
	/** How much the work rests, from 0 to 1, how long it has rested in all, and when that was. */
	rest = 0;
	private rested = 0;
	/** Set by whoever adds to the pose of the work, which then starts afresh. */
	mixed = false;
	private last = 0;

	constructor(
		troop: Troop,
		readonly job: Job
	) {
		troop.spots.push(this);
	}

	/** Lets a monkey start here at time `t`. It takes `over` seconds to get from how it is now into the work. */
	take(who: Monkey, over = 0, t = -Infinity) {
		if (this.who) throw new Error(`${this.job.name} is taken`);
		this.who = who;
		this.rest = this.rested = 0;
		this.over = over;
		this.since = t;
		this.from = over ? who.stance() : null;
		this.job.tool?.give(who, t);
		this.start(who);
		return this;
	}

	/** Sends the monkey away. It stays as it is until something else moves it. */
	leave(t?: number) {
		const { who } = this;
		this.who = this.from = null;
		this.job.tool?.lay(t);
		return who;
	}

	private start(who: Monkey) {
		const { at, facing, settle, tail } = this.job;
		who.stand().place(...at, facing);
		settle?.(who);
		if (tail) who.curl(...tail);
	}

	/** `lit` goes from 0 to 1 once everything has risen. */
	move(t: number, lit = 1) {
		const { who, job } = this;
		job.tool?.set(Math.max(0.0001, lit));
		if (who) this.work(who, t);
		job.tool?.ease(t);
	}

	private work(who: Monkey, t: number) {
		const { job, from } = this;
		// The last moment left it somewhere in between, so the work starts again from its beginning.
		if (from || this.mixed) this.start(who);
		this.mixed = false;
		// Whoever looks at something else turns these
		who.root.rotation.y = job.facing;
		who.head.rotation.set(0, 0, 0);
		const step = t - this.last;
		this.last = t;
		if (step > 0 && step < 0.5) this.rested += step * this.rest;
		job.act?.(who, t - this.rested);
		if (!from) return;
		const k = (t - this.since) / this.over;
		if (k >= 1) this.from = null;
		else {
			const jump = leap(from.at, who.root.position);
			who.ease(from, smooth(k));
			who.root.position.y += jump * 4 * k * (1 - k);
		}
	}
}

/** The points and ways of one island that are clear of furniture. */
export interface Trail {
	/** Each point as x and z, seen from the middle of the island. */
	points: Record<string, [x: number, z: number]>;
	/** Rows of points. Monkeys walk straight from each to the next, both ways. */
	ways: string[][];
}

/** All trails together, joined by the bridges. A point is called `island:point`. */
export class Trails {
	readonly points = new Map<string, Vector3>();
	private next = new Map<string, Set<string>>();

	constructor(islands: { id: string; at: Vector3; trail: Trail }[]) {
		for (const { id, at, trail } of islands) {
			for (const [name, [x, z]] of Object.entries(trail.points))
				this.points.set(`${id}:${name}`, new Vector3(at.x + x, 0, at.z + z));
			for (const way of trail.ways)
				for (let i = 1; i < way.length; i++) {
					this.link(`${id}:${way[i - 1]}`, `${id}:${way[i]}`);
					this.link(`${id}:${way[i]}`, `${id}:${way[i - 1]}`);
				}
		}
	}

	/** Lets monkeys walk from one point to another, but not back. */
	link(from: string, to: string) {
		for (const name of [from, to])
			if (!this.points.has(name)) throw new Error(`No trail leads to ${name}`);
		if (!this.next.has(from)) this.next.set(from, new Set());
		this.next.get(from)!.add(to);
	}

	/** Every straight piece of the way, from one point to another. */
	*links(): Generator<[string, string]> {
		for (const [from, list] of this.next) for (const to of list) yield [from, to];
	}

	/** The points on the shortest way, both ends included, or null if there is none. */
	route(
		from: string,
		to: string,
		blocked: (from: string, to: string) => boolean = () => false
	): string[] | null {
		const far = new Map([[from, 0]]);
		const back = new Map<string, string>();
		const open = new Set([from]);
		while (open.size) {
			let here = '';
			for (const name of open) if (!here || far.get(name)! < far.get(here)!) here = name;
			if (here === to) {
				const way = [to];
				while (way[0] !== from) way.unshift(back.get(way[0])!);
				return way;
			}
			open.delete(here);
			for (const name of this.next.get(here) ?? []) {
				const d = far.get(here)! + this.points.get(here)!.distanceTo(this.points.get(name)!);
				if (d >= (far.get(name) ?? Infinity) || blocked(here, name)) continue;
				far.set(name, d);
				back.set(name, here);
				open.add(name);
			}
		}
		return null;
	}
}
