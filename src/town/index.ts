import {
	AdditiveBlending,
	AmbientLight,
	Box3,
	CanvasTexture,
	Color,
	DirectionalLight,
	Group,
	InstancedMesh,
	Matrix4,
	MeshBasicMaterial,
	Object3D,
	OrthographicCamera,
	PCFShadowMap,
	PlaneGeometry,
	Raycaster,
	Scene,
	Vector2,
	Vector3,
	WebGLRenderer
} from 'three';
import { createControls } from './controls';
import { Crowd, Troop } from './crowd';
import {
	islands,
	level,
	overview,
	tall,
	upright,
	type Island,
	type Parts,
	type View
} from './islands';
import { landing } from './islands/library';
import type { Life } from './life';
import { Batch, clamp, ink } from './kit';
import { rim, ropeBridge, strays } from './land';
import { LAMP, canClear, createLooks } from './looks';
import { bridges, nearest, raise } from './map';
import { Monkey } from './monkey';
import { moods } from './moods';
import { pelican } from './pelican';
import { FLOOR } from './platform';
import { createRider } from './rider';
import { hangSigns, lettering, signTargets } from './signs';
import { backdrop, balloon, birds, clouds, sail } from './sky';
import { travellers } from './walkers';

/** Points that go up and down with an island, and how far above its middle they are. */
const pinned: { point: Vector3; on: Vector3; over: number }[] = [];
const pin = (point: Vector3, on: Vector3) => {
	pinned.push({ point, on, over: point.y - on.y });
	return point;
};

/** Height of what you look at on an island: a little above the floor. */
const FOCUS = 0.9;
/** The view of one island. */
const viewOf = (island: Island): View => ({
	at: island.at.clone().setY(island.at.y + FOCUS),
	w: 13.6,
	h: 11,
	turn: 0
});
/** A close look at each bench. */
const closeUps: Record<string, View> = {};
const labelSpots: Record<string, Vector3> = {};
for (const { at, benches } of islands)
	for (const [id, { label, look }] of Object.entries(benches)) {
		closeUps[id] = { at: pin(new Vector3(...look).add(at), at), w: 6, h: 4.9, turn: 0 };
		labelSpots[id] = pin(new Vector3(...label).add(at), at);
	}

export interface Options {
	canvas: HTMLCanvasElement;
	/** Takes the touches: the canvas and the labels over it. */
	stage: HTMLElement;
	/** The dice button. The bird is drawn where it sits. */
	corner: HTMLElement;
	/** Space taken by the page's own panels, in pixels. Call `refit` when it changes. */
	insets: () => { top: number; right: number; bottom: number; left: number };
	calm: boolean;
	/** An island was picked, by its id. */
	onPick: (island: string) => void;
	onHover: (island: string | null) => void;
	/** The view became level, or tilted again: by its button or by a drag. */
	onFlat: (flat: boolean) => void;
	/** Called once, when everything has risen into place. */
	onRisen: () => void;
}

/** How much higher the workshop floats on a tall, narrow screen, which would stay empty above and below otherwise. */
const STAGGER = 7;
/** How much of that a screen of this shape gets: none when it is less than 1.5 times as high as wide. */
const staggerFor = (width: number, height: number) =>
	STAGGER * clamp((height / width - 1.5) / 0.4, 0, 1);

const TILT = Math.atan(Math.SQRT1_2);
/** The clouds are a flat layer, which can't be seen from straight aside. They are never drawn from lower than this. */
const CLOUD_TILT = 0.39;
/** The last bit of tilt is skipped, so a drag comes to rest exactly level and a sideways swipe stays there. */
const SKIP = 0.12;
const tiltBy = (hand: number) => {
	const tilt = TILT + hand;
	return tilt > TILT ? tilt : (Math.max(0, tilt - SKIP) * TILT) / (TILT - SKIP);
};
/** How far the middle of the view can be moved. */
const reach = new Box3().setFromPoints(islands.map(({ at }) => at));
reach.min.add(new Vector3(-10, -10 - STAGGER / 2, -10));
reach.max.add(new Vector3(10, 8 + STAGGER / 2, 10));
/** Turns an island's front to the camera, instead of its corner. */
const FRONT = -Math.PI / 4;
/** Seconds until everything stands in its place after the page opens. */
const RISEN = 4;
/** From 0 to 1, going a little too far before it settles. */
const settle = (t: number, over = 1.1) => {
	const k = clamp(t, 0, 1) - 1;
	return 1 + (over + 1) * k ** 3 + over * k ** 2;
};

/** Lets the page draw and answer before the next piece of work. */
const breathe = () => new Promise<void>((done) => setTimeout(done));

/** Shines on the islands from the front left. */
function moonlight() {
	const sun = new DirectionalLight();
	sun.position.set(-11, 24, 14);
	sun.castShadow = true;
	sun.shadow.normalBias = 0.04;
	// Nothing that casts a shadow moves once it has risen, so shadows are drawn once and kept.
	sun.shadow.autoUpdate = false;
	const eye = new Object3D();
	eye.position.copy(sun.position);
	eye.lookAt(0, 0, 0);
	eye.updateMatrixWorld();
	const back = eye.matrixWorld.clone().invert();
	/** Makes the shadows cover exactly the islands there are, and draws them again. */
	const cover = () => {
		const [low, high] = [
			new Vector3(Infinity, Infinity, Infinity),
			new Vector3().setScalar(-Infinity)
		];
		for (const { at } of islands)
			for (const x of [-10, 10])
				for (const y of [-4, 7.5])
					for (const z of [-11.5, 10]) {
						const p = new Vector3(x, y, z).add(at).applyMatrix4(back);
						low.min(p);
						high.max(p);
					}
		// This looks along +z and has its x the other way round than the light's own camera.
		Object.assign(sun.shadow.camera, {
			left: -high.x,
			right: -low.x,
			top: high.y,
			bottom: low.y,
			near: Math.max(0.1, low.z),
			far: high.z
		});
		sun.shadow.camera.updateProjectionMatrix();
		sun.shadow.needsUpdate = true;
		return Math.max(high.x - low.x, high.y - low.y);
	};
	const side = cover() > 56 ? 4096 : 2048;
	sun.shadow.mapSize.set(side, side);
	return { sun, cover };
}

/** Pools of lamplight on every floor: soft discs instead of costly lights, all in one draw. */
function lamplight() {
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d')!;
	const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	fade.addColorStop(0, 'rgba(255,190,110,0.85)');
	fade.addColorStop(0.45, 'rgba(255,160,80,0.28)');
	fade.addColorStop(1, 'rgba(255,140,60,0)');
	g.fillStyle = fade;
	g.fillRect(0, 0, 128, 128);
	const material = new MeshBasicMaterial({
		map: new CanvasTexture(c),
		transparent: true,
		blending: AdditiveBlending,
		depthWrite: false
	});
	const pools = islands.flatMap(({ at, pools }) =>
		pools.map(([x, z, wide]) => ({ at, x, z, wide }))
	);
	const mesh = new InstancedMesh(
		new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
		material,
		pools.length
	);
	const lay = () => {
		for (const [i, { at, x, z, wide }] of pools.entries())
			mesh.setMatrixAt(
				i,
				new Matrix4().makeScale(wide, 1, wide).setPosition(at.x + x, at.y + FLOOR + 0.06, at.z + z)
			);
		mesh.instanceMatrix.needsUpdate = true;
		mesh.computeBoundingSphere();
	};
	lay();
	return { mesh, material, lay };
}

/** Fireflies over one island. */
function fireflies(crew: Troop, first: number) {
	const count = 23;
	const flies = Array.from({ length: count }, (_, k) => {
		const i = k * 2 + first;
		const a = i * 2.39996;
		const r = (rim(a) - 0.6) * Math.sqrt((k + 0.5) / count);
		return {
			i,
			nest: new Vector3(Math.cos(a) * r, 0.9 + (i % 7) * 0.45, Math.sin(a) * r),
			node: crew.loose('spark', '#fff0a0', [0.07, 0.07, 0.07])
		};
	});
	return (t: number, lit: number) => {
		for (const { i, nest, node } of flies) {
			node.position.set(
				nest.x + Math.sin(t * 0.5 + i) * 0.7,
				nest.y + Math.sin(t * 0.8 + i * 2) * 0.35,
				nest.z + Math.cos(t * 0.4 + i * 1.7) * 0.7
			);
			node.scale.setScalar(Math.max(0, Math.sin(t * 1.3 + i * 2.1)) ** 0.6 * lit + 0.001);
		}
	};
}

/** A monkey that paddles through the sky in a canoe under a balloon. */
function paddler(crew: Troop) {
	const who = new Monkey(crew, { fur: '#7a4a2c', top: ink.red, cap: ink.gold });
	const canoe = new Object3D();
	crew.node.add(canoe);
	canoe.add(who.root);
	who.root.position.set(0, 0.02, -0.15);
	who.sit(0.2);
	who.hang('ball', canoe, ink.woodTop, [0.42, 0.26, 1.35], [0, 0.05, 0]);
	who.hang('ball', canoe, ink.woodDeep, [0.33, 0.12, 1.15], [0, 0.23, 0]);
	who.hang('limb', who.hands[1], ink.woodLight, [0.05, 0.9, 0.05], [0, 0.35, 0]);
	who.hang('box', who.hands[1], ink.woodLight, [0.16, 0.34, 0.04], [0, -0.75, 0]);
	who.banana(canoe, 0.2, [0, 0.4, 0.75], [0, 0.5, 0]);
	return {
		canoe,
		/** `up` is how far it has climbed, `size` how big it is drawn. */
		paddle(t: number, up: number, size: number) {
			// Drifting the same way as the clouds
			sail(canoe, t);
			canoe.position.y -= (1 - up) * 26;
			canoe.scale.multiplyScalar(Math.max(0.0001, size));
			const pull = Math.sin(t * 2.2);
			who.body.rotation.x = 0.12 + pull * 0.08;
			who.work(1, -0.9 + pull * 0.28, -0.5, 0.5);
			who.work(0, -1.1 + pull * 0.22, -0.5, 0.3);
		}
	};
}

export async function createTown(o: Options) {
	const renderer = new WebGLRenderer({
		canvas: o.canvas,
		antialias: true,
		powerPreference: 'high-performance'
	});
	let sharp = Math.min(devicePixelRatio, 2);
	renderer.setPixelRatio(sharp);
	renderer.autoClear = false;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFShadowMap;

	const scene = new Scene();
	const sky = new Color(moods[0].sky);
	const low = new Color(moods[0].low);
	const wisps = new Color();
	const veil = clouds();
	const air = backdrop(sky, low, wisps, veil.picture.texture);
	const flocks = birds();
	scene.add(air.mesh, flocks.mesh);

	/** Full speed while something is being moved. Otherwise half, which saves the battery and looks the same. */
	let busyUntil = 0;
	/** Whether everything is there to be drawn. */
	let ready = false;
	const wake = (ms = 1200) => {
		busyUntil = Math.max(busyUntil, performance.now() + ms);
		if (o.calm && ready) draw(0, true);
	};

	const looks = createLooks(islands.map(({ at }) => pin(LAMP.clone().add(at), at)));
	const { hue, grown, time, towards, lampLight } = looks.uniforms;

	const crowd = new Crowd();
	/** Each part rises by itself: when it starts, and how long it takes. */
	const risers: { group: Group; from: number; long: number; on?: Vector3 }[] = [];
	const riser = (from: number, long: number, on?: Vector3) => {
		const group = new Group();
		scene.add(group);
		risers.push({ group, from, long, on });
		return group;
	};
	/** The clouds rise first, and everything else out of them. */
	const bed = riser(0, 1.5);

	/** What goes on on each island, and the projects there. */
	const lives: { life?: Life; benches: Island['benches'] }[] = [];
	/** Invisible boxes that take the clicks, over each room and its signs. */
	const targets: Object3D[] = [];
	const untouched = new MeshBasicMaterial({ visible: false });
	for (const [i, island] of islands.entries()) {
		const parts: Parts = {
			land: new Batch(),
			room: new Batch(),
			glow: new Batch(),
			water: new Batch()
		};
		island.land(parts);
		await breathe();
		const crew = crowd.add(new Troop(island.at, 10));
		pin(crew.node.position, island.at);
		const live = island.furnish(parts, crew);
		const flicker = fireflies(crew, i);
		lives.push({ life: crew.life, benches: island.benches });
		crew.act = (t, lit) => {
			live(t, lit);
			flicker(t, lit);
		};
		hangSigns(parts.room, parts.glow, island);
		const words = lettering(island, () => wake());

		const group = riser(0.1 + i * 0.3, 1.9, island.at);
		const treetops = parts.land.take(canClear).build(looks.treetops);
		// After everything solid, and before the pools of light
		treetops.renderOrder = -0.5;
		const ground = parts.land.build(looks.land);
		// After the room and the animals, which hide much of it, so those pixels aren't worked out twice
		ground.renderOrder = 1;
		group.add(treetops, ground, parts.room.build(looks.room), words);
		group.add(parts.glow.build(looks.glow, false));
		if (!parts.water.empty) group.add(parts.water.build(looks.water, false));
		const target = signTargets(new Batch(), island.signs)
			.box(10.6, 2, 8.6, '#fff', 0, 0, 0)
			.build(untouched, false);
		target.name = island.id;
		targets.push(target);
		scene.add(target);
		for (const part of [group, target]) part.position.copy(island.at);
		pin(target.position, island.at);
		await breathe();
	}
	const ropes = bridges.map((bridge, i) => {
		const { mesh, hang } = ropeBridge(bridge, looks.planks);
		riser(1.1 + i * 0.25, 1.7).add(mesh);
		return hang;
	});
	{
		const b = new Batch();
		strays(b);
		riser(0.7, 2.2).add(b.build(looks.strays, false));
	}

	// Whoever goes from island to island is always drawn.
	const roamers = crowd.add(new Troop());
	const walk = travellers(roamers);
	// Whoever lives on an island looks out for those who walk through.
	crowd.meet(walk.foresee);
	// Lands at the library, however high that is
	const post = crowd.add(new Troop());
	pin(post.node.position, nearest(landing.x, landing.z));
	post.act = pelican(post, landing);
	const { canoe, paddle } = paddler(roamers);
	const envelope = balloon(new Batch()).build(looks.balloon, false);
	roamers.act = (t) => {
		walk(t);
		paddle(t, settle((rise - 1.6) / 2, 0), boat);
		envelope.position.copy(canoe.position);
		envelope.rotation.copy(canoe.rotation);
		envelope.scale.copy(canoe.scale);
	};
	const pools = lamplight();
	const fill = new AmbientLight();
	const { sun, cover } = moonlight();
	scene.add(envelope, crowd.build(looks.fur), pools.mesh, fill, sun);
	await breathe();

	const rider = createRider();
	const cornerBox = { x: 0, y: 0, size: 0 };
	/** Extra wing beats for the climb. */
	let beats = 0;
	/** Where the bird is while everything rises: it climbs from below, swings out and settles in its corner. */
	const flight = () => {
		const k = clamp((rise - 0.5) / 3, 0, 1);
		const left = (1 - k) ** 2;
		const { x, y, size } = cornerBox;
		rider.scene.rotation.z = -0.32 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * (1 - k * 0.3);
		return {
			x: x - (x - width * 0.12) * left * (1 + k * 0.8),
			y: y + (height + size * 0.3 - y) * (1 - k) ** 1.5 + Math.sin(k * Math.PI * 3) * 14 * (1 - k),
			size
		};
	};

	const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 200);
	/** Looks at the same spot as `camera`, for the clouds. */
	const above = camera.clone();
	/** `span` is how much of the world one pixel shows. */
	const eye = { x: 0, y: 0, z: 0, span: 1, cx: 0, cy: 0, turn: 0, tilt: TILT };
	/** The island being visited, if any. */
	let place: Island | null = null;
	/** Whether everything is seen from straight aside, without any tilt. */
	let flat = false;
	/** The project being looked at up close, if any. */
	let item: string | null = null;
	/** The balloon boat shrinks away while an island is open, so it never floats in front of a close look. */
	let boat = 1;
	let hovered: string | null = null;
	let mood = 0;
	/** Seconds since things began to rise. */
	let rise = RISEN;
	const labels: { el: HTMLElement; at: Vector3 }[] = [];
	let width = 1;
	let height = 1;
	let running = false;
	let frame = 0;
	let clock = 2;
	/** Where the pointer lights up the clouds. */
	const shine = { on: false, at: new Vector2() };
	const scratch = { v: new Vector3(), c: new Color() };
	/** Read from the page only when it changes, because asking on every frame makes the browser lay it out again. */
	let margins = o.insets();

	/** The view of all islands on an upright screen: between `upright` and `tall`, depending on its shape. */
	const stacked: View = { ...upright, at: upright.at.clone() };

	const goal = () => {
		const i = margins;
		const w = width - i.left - i.right;
		const h = height - i.top - i.bottom;
		const all = flat ? level : w < h ? stacked : overview;
		const view = (item && closeUps[item]) || (place ? viewOf(place) : all);
		return {
			x: view.at.x + hand.x,
			// From straight aside a bench is all above its floor, and the island's sign hangs right below.
			y: view.at.y + (flat && item ? 0.8 : 0) + hand.y,
			z: view.at.z + hand.z,
			span: Math.max(view.w / w, view.h / h) / hand.zoom,
			cx: i.left + w / 2,
			cy: i.top + h / 2,
			turn: (flat && place ? FRONT : view.turn) + hand.turn,
			tilt: tiltBy(hand.tilt)
		};
	};

	/** The way from the islands to the camera. */
	const outwards = (turn: number, tilt: number) => {
		const a = Math.PI / 4 + turn;
		return new Vector3(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt));
	};

	/**
	 * Moves the islands over the screen by this many pixels. The view turns and tilts around the point in its middle,
	 * so that point is put on whatever shows there: how near it is can't be seen until the view turns.
	 */
	const slide = (dx: number, dy: number) => {
		const to = goal();
		const out = outwards(to.turn, to.tilt);
		const right = new Vector3(out.z, 0, -out.x).normalize();
		const up = out.clone().cross(right);
		const p = new Vector3(to.x, to.y, to.z)
			.addScaledVector(right, -dx * to.span)
			.addScaledVector(up, dy * to.span);
		// Just above the floor, if that is what shows there
		const seen = p.clone();
		const floors = out.y > 0.05 ? islands.map(({ at }) => at) : [];
		const spots = floors.map((at) => {
			const spot = seen.clone().addScaledVector(out, (at.y + FOCUS - seen.y) / out.y);
			return { spot, far: Math.hypot(spot.x - at.x, spot.z - at.z) };
		});
		const best = spots.sort((a, b) => a.far - b.far)[0];
		if (best?.far <= 12) p.copy(best.spot);
		else {
			// A cliff, or the view from straight aside: as near as the middle of the island is
			const at = nearest(p.x, p.z);
			const flat = out.x ** 2 + out.z ** 2;
			p.addScaledVector(out, ((at.x - p.x) * out.x + (at.z - p.z) * out.z) / flat);
		}
		// Never so far that all islands are off the screen
		p.clamp(reach.min, reach.max);
		hand.x += p.x - to.x;
		hand.y += p.y - to.y;
		hand.z += p.z - to.z;
	};

	const aim = (camera: OrthographicCamera, tilt: number, at: Vector3) => {
		camera.position.copy(at).addScaledVector(outwards(eye.turn, tilt), 70);
		camera.lookAt(at);
		camera.left = -eye.cx * eye.span;
		camera.right = (width - eye.cx) * eye.span;
		camera.top = eye.cy * eye.span;
		camera.bottom = -(height - eye.cy) * eye.span;
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
	};

	/** Brings everything up from below the clouds, piece by piece. Nothing to do once it has. */
	let lifted = -1;
	const lift = () => {
		if (rise === lifted) return;
		lifted = rise;
		for (const { group, from, long, on } of risers)
			group.position.y = (on?.y ?? 0) + (settle((rise - from) / long) - 1) * 24;
		grown.value = rise - 1.2;
		sun.shadow.intensity = clamp((rise - 3.2) / 0.6, 0, 1);
		crowd.rise((i) => Math.max(0.0001, settle((rise - 2.4 - (i % 13) * 0.07) / 0.6, 2)));
	};

	/** Floats the islands at the heights that fill a screen of this shape best. */
	let staggered = 0;
	const stagger = () => {
		const by = staggerFor(width, height);
		if (by === staggered) return;
		staggered = by;
		const k = by / STAGGER;
		stacked.at.lerpVectors(upright.at, tall.at, k);
		for (const key of ['w', 'h', 'turn'] as const)
			stacked[key] = upright[key] + (tall[key] - upright[key]) * k;
		raise(by);
		for (const { point, on, over } of pinned) point.y = on.y + over;
		for (const hang of ropes) hang();
		pools.lay();
		cover();
		lifted = -1;
	};

	/** How bright the lamps are. */
	let lamps = 0;
	const paint = (blend: number) => {
		const g = moods[mood];
		sky.lerp(scratch.c.set(g.sky), blend);
		low.lerp(scratch.c.set(g.low), blend);
		wisps.set('#ffffff').lerp(low, 0.45);
		air.uniforms.stars.value += (g.stars - air.uniforms.stars.value) * blend;
		sun.color.lerp(scratch.c.set(g.sun), blend);
		fill.color.lerp(scratch.c.set(g.fill), blend);
		sun.intensity += (g.sunPower - sun.intensity) * blend;
		fill.intensity += (g.fillPower - fill.intensity) * blend;
		hue.value += ((g.hue * Math.PI) / 180 - hue.value) * blend;
		lamps += (g.lamps - lamps) * blend;
		lampLight.value.set('#ffb870').multiplyScalar(lamps);
		pools.material.opacity = clamp(lamps / 24, 0, 1) * 0.55 * clamp(rise - 2.8, 0, 1);
	};

	/** Moves everything `dt` seconds on and draws it. */
	const draw = (dt: number, snap = false) => {
		const step = o.calm ? 0 : dt;
		clock += step;
		controls.coast(dt);
		const blend = snap ? 1 : 1 - Math.exp(-dt * 6);
		// While a finger is down the islands follow it exactly.
		const held = snap || controls.touched || controls.gliding ? 1 : blend;
		const to = goal();
		for (const key of Object.keys(eye) as (keyof typeof eye)[])
			eye[key] += (to[key] - eye[key]) * (key === 'turn' ? held : controls.touched ? 1 : blend);
		const { v: middle } = scratch;
		aim(camera, eye.tilt, middle.copy(eye));
		// The clouds are seen from higher up, so for them it matters how near the middle of the view is. This keeps it the same.
		const out = outwards(eye.turn, eye.tilt);
		aim(above, Math.max(eye.tilt, CLOUD_TILT), middle.addScaledVector(out, -middle.dot(out)));
		boat += ((place ? 0 : 1) - boat) * blend;
		paint(snap ? 1 : 1 - Math.exp(-dt * 3));
		if (rise < RISEN) {
			rise = Math.min(RISEN, rise + dt);
			if (rise === RISEN) o.onRisen();
		}
		lift();
		const lit = clamp(rise - 3, 0, 1);
		flocks.fly(clock, lit);
		air.uniforms.time.value = clock;
		crowd.update(clock, lit, camera);
		time.value = clock;
		const facing = Math.PI / 4 + eye.turn;
		air.uniforms.turn.value = -eye.turn / (Math.PI * 2);
		renderer.getDrawingBufferSize(air.uniforms.size.value);
		air.uniforms.sharp.value = renderer.getPixelRatio();
		towards.value.set(Math.sin(facing), Math.cos(facing));
		const { glow, pointer: spot } = veil.uniforms;
		glow.value += ((shine.on ? 1 : 0) - glow.value) * blend;
		spot.value.lerp(shine.at, blend);
		veil.draw(renderer, above, clock, bed.position.y);
		renderer.setViewport(0, 0, width, height);
		renderer.setScissorTest(false);
		renderer.clear();
		renderer.render(scene, camera);
		if (cornerBox.size) {
			if (rise < RISEN) beats += step * 0.8;
			rider.animate(clock + beats, step);
			const { x, y, size } = flight();
			renderer.setViewport(x, height - y - size, size, size);
			renderer.setScissor(x, height - y - size, size, size);
			renderer.setScissorTest(true);
			renderer.clearDepth();
			renderer.render(rider.scene, rider.camera);
		}
		for (const { el, at } of labels) {
			scratch.v.copy(at).project(camera);
			el.style.transform = `translate(${(((scratch.v.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - scratch.v.y) / 2) * height).toFixed(1)}px)`;
		}
	};

	// If a phone can't keep up, draw fewer pixels. If that doesn't help, put them back.
	const pace = { last: 0, sum: 0, n: 0, before: 0, done: false };
	const keepPace = (now: number) => {
		const gap = now - pace.last;
		pace.last = now;
		if (pace.done || gap > 250 || now < 1500) return;
		pace.sum += gap;
		if (++pace.n < 40) return;
		const mean = pace.sum / pace.n;
		pace.sum = pace.n = 0;
		if (pace.before && mean > pace.before * 0.92) {
			sharp = Math.min(devicePixelRatio, 2, sharp + 0.25);
			pace.done = true;
		} else if (mean > 21 && sharp > 1.25) {
			pace.before = mean;
			sharp = Math.max(1.25, sharp - 0.25);
		} else {
			pace.done = sharp <= 1.25;
			return;
		}
		renderer.setPixelRatio(sharp);
	};

	let last = 0;
	const tick = (now: number) => {
		if (!running) return;
		frame = requestAnimationFrame(tick);
		keepPace(now);
		if (now > busyUntil && !controls.touched && !rider.rolling && now - last < 30) return;
		// On a busy device the first frame can carry a time from before the start, and time must not run backwards.
		const dt = clamp((now - last) / 1000, 0, 0.06);
		last = now;
		draw(dt);
	};
	const start = () => {
		if (o.calm) return draw(0, true);
		if (running) return;
		running = true;
		last = pace.last = performance.now();
		frame = requestAnimationFrame(tick);
	};
	const stop = () => {
		running = false;
		cancelAnimationFrame(frame);
	};

	/** Reads where the page's own panels and the dice button are. */
	const measure = () => {
		margins = o.insets();
		const r = o.corner.getBoundingClientRect();
		const c = o.canvas.getBoundingClientRect();
		Object.assign(cornerBox, {
			x: r.left - c.left,
			y: r.top - c.top,
			size: Math.min(r.width, r.height)
		});
	};
	const resize = () => {
		width = o.canvas.clientWidth || 1;
		height = o.canvas.clientHeight || 1;
		renderer.setSize(width, height, false);
		measure();
		stagger();
		draw(0, true);
	};

	const ray = new Raycaster();
	const pointer = new Vector2();
	/** The island under the pointer, if any. */
	const hit = (e: PointerEvent): string | null => {
		const box = o.canvas.getBoundingClientRect();
		pointer.set(((e.clientX - box.left) / width) * 2 - 1, 1 - ((e.clientY - box.top) / height) * 2);
		ray.setFromCamera(pointer, camera);
		return ray.intersectObjects(targets)[0]?.object.name ?? null;
	};
	const hover = (name: string | null) => {
		if (name === hovered) return;
		hovered = name;
		o.canvas.style.cursor = name ? 'pointer' : '';
		o.onHover(name);
		wake();
	};

	const controls = createControls({
		stage: o.stage,
		canvas: o.canvas,
		calm: o.calm,
		middle: goal,
		slide,
		onTap(e) {
			const id = hit(e);
			if (id && id !== place?.id) o.onPick(id);
		},
		tilts: [-TILT, 0.55],
		onLetGo() {
			const on = tiltBy(hand.tilt) < 0.1;
			// All the way down, however little was missing
			if (on) hand.tilt = -TILT;
			if (on === flat) return;
			const before = goal();
			setFlat(on);
			const after = goal();
			hand.turn += before.turn - after.turn;
			if (hand.zoom > 1.3) {
				// Looking at something up close: that stays in the middle, as large as it was.
				hand.zoom *= after.span / before.span;
				for (const key of ['x', 'y', 'z'] as const) hand[key] += before[key] - after[key];
				return;
			}
			// It comes to rest facing you, because at an angle the islands hide each other or run off the screen.
			if (!place) {
				// Whichever of front and back is nearer
				hand.turn = Math.round(hand.turn / Math.PI) * Math.PI;
				controls.halt();
			} else if (on) {
				// The nearest of its four sides. From the corner it is first shown at, that is the front.
				hand.turn = Math.ceil(hand.turn / (Math.PI / 2) - 0.6) * (Math.PI / 2);
				controls.halt();
			}
		},
		onHover(e) {
			hover(e && hit(e));
			shine.on = !!e;
			if (e) shine.at.copy(pointer);
		},
		wake
	});
	const { hand } = controls;

	// Lets the graphics card get everything ready while the page still answers.
	await Promise.all([
		renderer.compileAsync(veil.scene, camera),
		renderer.compileAsync(scene, camera),
		renderer.compileAsync(rider.scene, rider.camera)
	]);
	ready = true;
	document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
	new ResizeObserver(resize).observe(o.canvas);
	// The first picture is of the finished place, which also draws the shadows. Nobody sees it.
	resize();
	if (o.calm) o.onRisen();
	else {
		rise = 0;
		draw(0, true);
		wake(RISEN * 1000 + 600);
	}
	start();

	const setFlat = (on: boolean) => {
		flat = on;
		// From the side there is no floor to tap, so what stands on it has to take the tap.
		for (const target of targets) target.scale.y = on ? 1.8 : 1;
		o.onFlat(on);
	};
	/** Undoes what was changed by hand, and comes back the short way round. */
	const settleView = () => {
		controls.reset();
		if (flat) hand.tilt = -TILT;
		eye.turn = ((((eye.turn + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
	};

	return {
		/** Moves the camera to an island, or to one project on it. Any other id shows them all. */
		go(to: string, id: string | null = null) {
			place = islands.find((one) => one.id === to) ?? null;
			item = id;
			for (const { life, benches } of lives) life?.watch(benches[id ?? '']?.spots ?? []);
			settleView();
			measure();
			wake(1800);
		},
		/** Back to how this place is first shown: centered, not turned and at its own size. */
		recenter() {
			settleView();
			wake(1800);
		},
		/** Whether dragging pulls the islands along instead of turning them. */
		pull: controls.pull,
		/** Moves the view by this many pixels. */
		move(x: number, y: number) {
			slide(x, y);
			wake();
		},
		zoom(by: number) {
			controls.zoom(by);
			wake();
		},
		/** Shows everything from straight aside, or tilted again. */
		flatten() {
			setFlat(!flat);
			settleView();
			wake(1800);
		},
		hover,
		roll() {
			mood = (mood + 1) % moods.length;
			rider.roll(o.calm);
			wake(2500);
			return moods[mood];
		},
		/** Turns the islands by hand, for the arrow keys and buttons. */
		spin(by: number) {
			hand.turn += by;
			wake();
		},
		/** Keeps `el` floating over the bench with this id. */
		label(el: HTMLElement, bench: string) {
			labels.push({ el, at: labelSpots[bench] });
			wake();
		},
		/** Call this when a panel of the page has changed its size. */
		refit() {
			measure();
			wake();
		},
		/** Stops drawing while something covers the islands. */
		rest(covered: boolean) {
			if (covered) stop();
			else start();
		},
		/** For tests and pictures: stops the loop and draws one exact moment, turned or still rising. */
		still(at: number, turn = 0, risen = RISEN) {
			stop();
			rise = risen;
			clock = at;
			hand.turn = turn;
			renderer.info.autoReset = false;
			renderer.info.reset();
			draw(0, true);
			return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
		}
	};
}
