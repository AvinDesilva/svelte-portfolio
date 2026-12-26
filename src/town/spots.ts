import { Euler, Object3D, Vector3 } from 'three';
import type { Size, Troop } from './crowd';
import { smooth } from './ease';
import { openBook } from './props';
import { SIZE, type Monkey, type Stance } from './monkey';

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
		private on: 'hand' | 'body',
		private at: Size,
		private turn: Size = [0, 0, 0]
	) {
		this.lay();
	}

	/** Puts it back where it lies. */
	lay() {
		this.troop.node.add(this.node, this.loose);
		this.node.position.set(...this.at);
		this.node.rotation.set(...this.turn);
		// As big as in the hand of a grown monkey
		this.node.scale.setScalar(SIZE);
		this.loose.scale.setScalar(0.0001);
	}

	/** Takes the place it has now as the one for use, and lays it down. */
	hold() {
		this.place.copy(this.node.position);
		this.tilt.copy(this.node.rotation);
		this.lay();
	}

	give(who: Monkey) {
		(this.on === 'hand' ? who.hands[1] : who.body).add(this.node);
		who.body.add(this.loose);
		this.node.position.copy(this.place);
		this.node.rotation.copy(this.tilt);
		this.node.scale.setScalar(1);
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
	/** The point of the island's trail from which it is entered. */
	door: string;
	tool?: Tool;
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
	private since = NaN;
	private over = 0;

	constructor(
		troop: Troop,
		readonly job: Job
	) {
		troop.spots.push(this);
	}

	/** Lets a monkey start here. It takes `over` seconds to get from how it is now into the work. */
	take(who: Monkey, over = 0) {
		if (this.who) throw new Error(`${this.job.name} is taken`);
		this.who = who;
		this.over = over;
		this.since = NaN;
		this.from = over ? who.stance() : null;
		this.job.tool?.give(who);
		this.start(who);
		return this;
	}

	/** Sends the monkey away. It stays as it is until something else moves it. */
	leave() {
		const { who } = this;
		this.who = this.from = null;
		this.job.tool?.lay();
		return who;
	}

	private start(who: Monkey) {
		const { at, facing, settle } = this.job;
		who.stand().place(...at, facing);
		settle?.(who);
	}

	move(t: number) {
		const { who, job, from } = this;
		if (!who) return;
		// The last moment left it somewhere in between, so the work starts again from its beginning.
		if (from) this.start(who);
		job.act?.(who, t);
		if (!from) return;
		if (Number.isNaN(this.since)) this.since = t;
		const k = (t - this.since) / this.over;
		if (k >= 1) this.from = null;
		else who.ease(from, smooth(k));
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
	route(from: string, to: string): string[] | null {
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
				if (d >= (far.get(name) ?? Infinity)) continue;
				far.set(name, d);
				back.set(name, here);
				open.add(name);
			}
		}
		return null;
	}
}
