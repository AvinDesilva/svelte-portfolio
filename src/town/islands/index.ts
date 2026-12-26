import { Vector3 } from 'three';
import type { Troop } from '../crowd';
import type { Batch } from '../kit';
import type { Hook } from '../signs';
import { Trails, type Trail } from '../spots';
import { library } from './library';
import { workshop } from './workshop';

type Spot = [x: number, y: number, z: number];

/** What the camera fits on screen: a point to centre on, and how much width and height to show. */
export interface View {
	at: Vector3;
	w: number;
	h: number;
	turn: number;
}

/** The meshes an island is made of. Everything put in them is merged, so it costs no extra draws. */
export interface Parts {
	/** Stone, grass and plants. The dice change their colours. */
	land: Batch;
	/** Wood, furniture and everything else that keeps its colour. */
	room: Batch;
	/** Whatever shines by itself. */
	glow: Batch;
	/** Water that falls off the edge and thins out. */
	water: Batch;
}

/** One island. All its places are measured from its own middle. */
export interface Island {
	/** The same as the id of its section in index.html, which is also its address. */
	id: string;
	/** What its signs say, and the colour of their frames. */
	name: string;
	paint: string;
	/** Its middle, from `places` in map.ts. */
	at: Vector3;
	/** Where the signs hang: on all sides of the cliffs, clear of bridges. */
	signs: Hook[];
	/** Pools of lamplight on the floor: x, z and how wide. */
	pools: [x: number, z: number, wide: number][];
	/**
	 * For each project or note, by its id in index.html: where its label floats, the point to look at up close, and
	 * the names of the spots where a monkey stays as long as someone looks.
	 */
	benches: Record<string, { label: Spot; look: Spot; spots: string[] }>;
	/** Where monkeys can walk on it, to each spot and to the bridges. */
	trail: Trail;
	land(parts: Parts): void;
	/** Furnishes it and brings its animals. Returns what moves them, which isn't called while they are off screen. */
	furnish(parts: Parts, crew: Troop): (t: number, lit: number) => void;
}

/** Every island there is. Camera, clicks, signs, light, shadows and fireflies all follow from this list. */
export const islands: Island[] = [workshop, library];

/** The way from any spot to any other. */
export function trails() {
	const all = new Trails(islands);
	// Two monkeys can't pass each other between the ropes, so each bridge leads one way.
	all.link('workshop:bridgeOut', 'library:bridgeOut');
	all.link('library:bridgeBack', 'workshop:bridgeBack');
	return all;
}

/** The view of all islands together, and the one for a phone held upright. Widen both for a new island. */
export const overview: View = { at: new Vector3(0, -1.6, 0), w: 37, h: 28.5, turn: 0 };
// On a phone the islands are turned, so they stack instead of floating side by side.
export const upright: View = { at: new Vector3(0.1, -0.6, -0.6), w: 24.3, h: 33.5, turn: 0.62 };
/** The same for a tall phone, where one island floats higher. */
export const tall: View = { ...upright, h: 36 };
/** The view of all islands from straight aside, turned so that they float side by side. */
export const level: View = { at: new Vector3(0, -1.6, 0), w: 39, h: 24, turn: -0.697 };
