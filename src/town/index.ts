import {
	AdditiveBlending,
	AmbientLight,
	BoxGeometry,
	CanvasTexture,
	Color,
	DirectionalLight,
	Group,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	Object3D,
	OrthographicCamera,
	PCFShadowMap,
	PlaneGeometry,
	PointLight,
	Quaternion,
	Raycaster,
	Scene,
	Vector2,
	Vector3,
	WebGLRenderer,
	type Material
} from 'three';
import { Batch, ink } from './kit';
import {
	DIP,
	LIBRARY,
	WORKSHOP,
	bridges,
	deck,
	libraryIsland,
	loads,
	rim,
	river,
	ropeBridge,
	strays,
	swingFrom,
	workshopIsland
} from './land';
import { library } from './library';
import { Crowd } from './people';
import { FLOOR } from './platform';
import { createPelican } from './pelican';
import { createRider } from './rider';
import { backdrop, balloon, cirrus } from './sky';
import { createWalkers } from './walkers';
import { benches, workshop } from './workshop';

export type Place = 'town' | 'workshop' | 'library';

interface Mood {
	name: string;
	/** The air overhead, and the page behind everything. */
	sky: string;
	/** The brighter air towards the horizon. */
	low: string;
	/** How far the blues of islands and clouds are turned around the colour wheel, in degrees. */
	hue: number;
	sun: string;
	sunPower: number;
	fill: string;
	fillPower: number;
	lamps: number;
}

/** Each roll of the dice moves on to the next of these. */
export const moods: Mood[] = [
	{
		name: 'Moonlight',
		sky: '#071c33',
		low: '#2a7299',
		hue: 0,
		sun: '#d3e9ff',
		sunPower: 1.75,
		fill: '#a9cdf0',
		fillPower: 1.25,
		lamps: 24
	},
	{
		name: 'Orchid',
		sky: '#1f0f38',
		low: '#8b5299',
		hue: 78,
		sun: '#ffdcf6',
		sunPower: 1.8,
		fill: '#c9b3f2',
		fillPower: 1.25,
		lamps: 24
	},
	{
		name: 'Rainforest',
		sky: '#06281f',
		low: '#33896c',
		hue: -52,
		sun: '#f4ffd9',
		sunPower: 1.8,
		fill: '#b5e3c4',
		fillPower: 1.25,
		lamps: 20
	},
	{
		name: 'Ember',
		sky: '#33101c',
		low: '#b85c48',
		hue: 152,
		sun: '#ffd9ba',
		sunPower: 1.9,
		fill: '#f0b3b0',
		fillPower: 1.2,
		lamps: 26
	},
	{
		name: 'Daybreak',
		sky: '#17627a',
		low: '#32839a',
		hue: -14,
		sun: '#fff1d2',
		sunPower: 2.6,
		fill: '#cdeaf2',
		fillPower: 1.7,
		lamps: 6
	}
];

/** What the camera fits on screen: a point to centre on, and how much width and height to show. */
const views: Record<Place | 'tall', { at: Vector3; w: number; h: number; turn: number }> = {
	town: { at: new Vector3(0, -1.6, 0), w: 37, h: 28.5, turn: 0 },
	// On a phone the islands are turned, so they stack instead of floating side by side.
	tall: { at: new Vector3(0.1, -0.6, -0.6), w: 24.3, h: 33.5, turn: 0.62 },
	workshop: { at: WORKSHOP.clone().setY(0.9), w: 13.6, h: 11, turn: 0 },
	library: { at: LIBRARY.clone().setY(0.9), w: 13.6, h: 11, turn: 0 }
};

export interface Options {
	canvas: HTMLCanvasElement;
	/** Takes the touches: the canvas and the signs over it. */
	stage: HTMLElement;
	/** The dice button. The bird is drawn where it sits. */
	corner: HTMLElement;
	/** The page's heading, over the picture. */
	heading: HTMLElement;
	/** Space taken by the page's own panels, in pixels. */
	insets: () => { top: number; right: number; bottom: number; left: number };
	calm: boolean;
	onPick: (what: 'workshop' | 'library') => void;
	onHover: (what: string | null) => void;
	/** Called once, when everything has risen into place. */
	onRisen: () => void;
}

const TILT = Math.atan(Math.SQRT1_2);
/** Seconds until everything stands in its place after the page opens. */
const RISEN = 4;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
/** From 0 to 1, going a little too far before it settles. */
const settle = (t: number, over = 1.1) => {
	const k = clamp(t, 0, 1) - 1;
	return 1 + (over + 1) * k ** 3 + over * k ** 2;
};

export function createTown(o: Options) {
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
	scene.add(backdrop(sky, low));

	const hue = { value: 0 };
	const grown = { value: 0 };
	/** The direction of the camera, seen from above. */
	const towards = { value: new Vector2() };
	const spot = (v: Vector3) => `vec2(${v.x.toFixed(2)}, ${v.z.toFixed(2)})`;
	/** Small additions to three's own materials. */
	const dress = <T extends Material>(
		material: T,
		look: { hue?: boolean; grow?: boolean; bridge?: boolean; fall?: boolean; clear?: boolean }
	) => {
		material.customProgramCacheKey = () => JSON.stringify(look);
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, { hue, grown, loads: { value: loads }, towards });
			let vertex = '';
			// Whatever stands on the ground comes up out of it, from the middle of each island outwards.
			if (look.grow)
				vertex += `
				if (transformed.y > 0.06) {
					vec2 middle = position.x < 0.0 ? ${spot(WORKSHOP)} : ${spot(LIBRARY)};
					float k = clamp((grown - distance(position.xz, middle) * 0.1) / 0.9, 0.0, 1.0) - 1.0;
					float under = 2.0 * k * k * k + k * k;
					transformed.y = max(-0.3, transformed.y + under * 7.0);
					// Still inside the island until then, so nothing sticks out over the cliff.
					transformed.xz = mix(transformed.xz, middle, max(0.0, -under) * 0.3);
				}`;
			if (look.bridge)
				vertex += `
				float weight = 0.0;
				for (int i = 0; i < ${loads.length}; i++) {
					vec2 away = position.xz - loads[i].xz;
					weight += exp(-dot(away, away) / 1.6);
				}
				transformed.y -= min(weight, 1.6) * ${DIP.toFixed(2)} * max(0.0, 1.0 - position.x * position.x / 16.0);`;
			if (look.clear) vertex += `\nplace = position;`;
			if (look.fall) vertex += `\nheight = position.y;`;
			shader.vertexShader = shader.vertexShader
				.replace(
					'#include <common>',
					`#include <common>\nuniform float grown;\nuniform vec3 loads[${loads.length}];\n${look.fall ? 'varying float height;' : ''}${look.clear ? 'varying vec3 place;' : ''}`
				)
				.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
			shader.fragmentShader = shader.fragmentShader.replace(
				'#include <common>',
				`#include <common>\nuniform float hue;\nuniform vec2 towards;\n${look.fall ? 'varying float height;' : ''}${look.clear ? 'varying vec3 place;' : ''}`
			);
			// Turns only the blues and greens around the colour wheel, so wood, fruit and lamps keep their warmth.
			if (look.hue)
				shader.fragmentShader = shader.fragmentShader.replace(
					'#include <color_fragment>',
					`#include <color_fragment>
					{
						vec3 c = diffuseColor.rgb;
						vec3 k = vec3(0.57735);
						vec3 t = c * cos(hue) + cross(k, c) * sin(hue) + k * dot(k, c) * (1.0 - cos(hue));
						diffuseColor.rgb = mix(c, max(t, 0.0), smoothstep(0.0, 0.04, max(c.g, c.b) - c.r));
					}`
				);
			// Treetops turn see-through when they come between you and a room, so every side has a view.
			if (look.clear)
				shader.fragmentShader = shader.fragmentShader.replace(
					'#include <opaque_fragment>',
					`#include <opaque_fragment>
					vec2 out2 = place.xz - (place.x < 0.0 ? ${spot(WORKSHOP)} : ${spot(LIBRARY)});
					float near = smoothstep(0.55, 0.8, dot(normalize(out2), towards));
					gl_FragColor.a = 1.0 - 0.78 * near * smoothstep(1.5, 2.2, place.y) * step(4.4, max(abs(out2.x) - 0.8, abs(out2.y)));`
				);
			// The waterfall thins out into the air.
			if (look.fall)
				shader.fragmentShader = shader.fragmentShader.replace(
					'#include <opaque_fragment>',
					`#include <opaque_fragment>
					gl_FragColor.a = smoothstep(-8.8, -2.5, height);`
				);
		};
		return material;
	};
	const lit = () => new MeshLambertMaterial({ vertexColors: true });
	const bright = () => new MeshBasicMaterial({ vertexColors: true });
	const solid = lit();
	const terrain = dress(lit(), { hue: true, grow: true, clear: true });
	terrain.transparent = true;
	const built = dress(lit(), { grow: true });
	const glowing = dress(bright(), { grow: true });
	const loose = dress(lit(), { hue: true });
	const water = dress(bright(), { hue: true, fall: true });
	water.transparent = true;
	const planks = dress(lit(), { bridge: true });
	const fur = new MeshLambertMaterial();

	const crowd = new Crowd();
	/** Each part rises by itself: when it starts, and how long it takes. */
	const risers: { group: Group; from: number; long: number }[] = [];
	const riser = (from: number, long: number) => {
		const group = new Group();
		scene.add(group);
		risers.push({ group, from, long });
		return group;
	};
	const clouds = cirrus(wisps);
	riser(0, 1.5).add(clouds);

	const island = (
		c: Vector3,
		from: number,
		land: typeof libraryIsland,
		furnish: typeof workshop
	) => {
		const batch = () => new Batch(c.x, 0, c.z);
		const [ground, room, glow, fall] = [batch(), batch(), batch(), batch()];
		land(ground, glow, fall);
		const made = furnish({ b: room, glow }, crowd);
		const group = riser(from, 1.9);
		const earth = ground.build(terrain);
		// After everything solid, and before the pools of light
		earth.renderOrder = -0.5;
		group.add(earth, room.build(built), glow.build(glowing, false));
		if (c === LIBRARY) group.add(fall.build(water, false));
		return { ...made, group };
	};
	const shop = island(WORKSHOP, 0.1, workshopIsland, workshop);
	const books = island(LIBRARY, 0.4, libraryIsland, library);
	bridges.forEach((bridge, i) => {
		const b = new Batch();
		ropeBridge(b, bridge);
		riser(1.1 + i * 0.25, 1.7).add(b.build(planks));
	});
	{
		const b = new Batch();
		strays(b);
		riser(0.7, 2.2).add(b.build(loose, false));
	}

	const walk = createWalkers(crowd);
	const deliver = createPelican(crowd);
	const gardener = crowd.monkey({
		fur: '#5e3d2a',
		bib: '#3b8f96',
		top: ink.red,
		cap: ink.bamboo,
		hard: true
	});
	gardener.place(LIBRARY.x - 2.5, 0, LIBRARY.z + 6.4, 1.4);
	gardener.hang('box', gardener.hands[1], ink.steelLight, [0.2, 0.22, 0.32], [0, -0.1, 0.1]);
	const outside = crowd.monkey({ fur: '#c07a3a', face: '#ffc79c', mane: ink.orange });
	outside.place(WORKSHOP.x - 0.8, 0, WORKSHOP.z + 6.5, 0.7).squat();
	outside.book(ink.navy);
	// On the deck in the big tree
	const lookout = crowd.monkey({ fur: '#4a3226' });
	lookout.place(WORKSHOP.x + deck.x, deck.y, WORKSHOP.z + deck.z, 0.7).sit(0.1);
	lookout.hang(
		'banana',
		lookout.hands[1],
		ink.gold,
		[0.11, 0.11, 0.11],
		[0, 0, 0.08],
		[0, 1.57, 0]
	);
	// Swinging on a vine from the tree's longest bough
	const swing = new Object3D();
	swing.position.copy(swingFrom).add(WORKSHOP);
	crowd.scene.add(swing);
	const swinger = crowd.monkey({ fur: '#a2673a' });
	swing.add(swinger.root);
	swinger.root.position.set(0, -2.35, 0);
	swinger.hang('limb', swinger.body, ink.leaf, [0.04, 1.9, 0.04], [0.24, 2.6, 0]);
	// Paddling through the sky in a canoe under a balloon
	const canoe = new Object3D();
	crowd.scene.add(canoe);
	const paddler = crowd.monkey({ fur: '#7a4a2c', top: ink.red, cap: ink.gold });
	canoe.add(paddler.root);
	paddler.root.position.set(0, 0.02, -0.15);
	paddler.sit(0.2);
	const hull = paddler.hang('ball', canoe, ink.woodTop, [0.42, 0.26, 1.35], [0, 0.05, 0]);
	const inside = paddler.hang('ball', canoe, ink.woodDeep, [0.33, 0.12, 1.15], [0, 0.23, 0]);
	for (const p of [hull, inside]) p.rotation.set(0, 0, 0);
	paddler.hang('limb', paddler.hands[1], ink.woodLight, [0.05, 0.9, 0.05], [0, 0.35, 0]);
	paddler.hang('box', paddler.hands[1], ink.woodLight, [0.16, 0.34, 0.04], [0, -0.75, 0]);
	paddler.hang('banana', canoe, ink.gold, [0.13, 0.13, 0.13], [0, 0.4, 0.75], [1.4, 0, 0]);
	const envelope = balloon(new Batch()).build(solid, false);
	scene.add(envelope, crowd.build(fur));
	const sizes = crowd.all.map((one) => one.root.scale.x);

	// Light running down the river, and fireflies
	const glints = new InstancedMesh(
		new BoxGeometry(0.05, 0.01, 0.42),
		new MeshBasicMaterial({ color: '#58d5ea' }),
		30
	);
	const flies = new InstancedMesh(
		new BoxGeometry(0.07, 0.07, 0.07),
		new MeshBasicMaterial({ color: '#fff0a0' }),
		46
	);
	glints.frustumCulled = flies.frustumCulled = false;
	scene.add(glints, flies);
	const nests = Array.from({ length: flies.count }, (_, i) => {
		const a = i * 2.39996;
		const c = i % 2 ? WORKSHOP : LIBRARY;
		const r = (rim(a) - 0.6) * Math.sqrt((i + 0.5) / flies.count);
		return new Vector3(c.x + Math.cos(a) * r, 0.9 + (i % 7) * 0.45, c.z + Math.sin(a) * r);
	});

	// Pools of lamplight: soft discs instead of costly lights
	const halo = (() => {
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const g = c.getContext('2d')!;
		const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		fade.addColorStop(0, 'rgba(255,190,110,0.85)');
		fade.addColorStop(0.45, 'rgba(255,160,80,0.28)');
		fade.addColorStop(1, 'rgba(255,140,60,0)');
		g.fillStyle = fade;
		g.fillRect(0, 0, 128, 128);
		return new MeshBasicMaterial({
			map: new CanvasTexture(c),
			transparent: true,
			blending: AdditiveBlending,
			depthWrite: false
		});
	})();
	const pools = new Group();
	for (const [x, z, r] of [
		[WORKSHOP.x + 4.9, WORKSHOP.z + 3.9, 4],
		[WORKSHOP.x - 4.9, WORKSHOP.z + 3.9, 4],
		[WORKSHOP.x + 0.2, WORKSHOP.z - 0.6, 7],
		[LIBRARY.x + 4.9, LIBRARY.z + 3.9, 4],
		[LIBRARY.x - 4.9, LIBRARY.z + 3.9, 4],
		[LIBRARY.x + 0.3, LIBRARY.z - 0.4, 6.5],
		[LIBRARY.x + 4.4, LIBRARY.z - 2.9, 2.6]
	]) {
		const p = new Mesh(new PlaneGeometry(r, r), halo);
		p.rotation.x = -Math.PI / 2;
		p.position.set(x, FLOOR + 0.06, z);
		pools.add(p);
	}
	scene.add(pools);

	// Invisible boxes that take the clicks
	const targets = (
		[
			['workshop', WORKSHOP, 10.6, 2, 8.6],
			['library', LIBRARY, 10.6, 2, 8.6]
		] as const
	).map(([name, at, w, h, d]) => {
		const t = new Batch(at.x, 0, at.z)
			.box(w, h, d, '#fff', 0, 0, 0)
			.build(new MeshBasicMaterial({ visible: false }), false);
		t.name = name;
		scene.add(t);
		return t;
	});

	const fill = new AmbientLight();
	const sun = new DirectionalLight();
	sun.position.set(-11, 24, 14);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	Object.assign(sun.shadow.camera, {
		left: -23,
		right: 23,
		top: 18,
		bottom: -18,
		near: 1,
		far: 60
	});
	sun.shadow.normalBias = 0.04;
	// Nothing that casts a shadow moves once it has risen, so shadows are drawn once and kept.
	sun.shadow.autoUpdate = false;
	sun.shadow.needsUpdate = true;
	const lamps = [WORKSHOP, LIBRARY].map((c) => {
		const l = new PointLight('#ffb870', 0, 12, 1.5);
		l.position.set(c.x + 0.4, 2.5, c.z + 0.2);
		return l;
	});
	scene.add(fill, sun, ...lamps);

	const rider = createRider(solid, fur);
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
	const eye = { x: 0, y: 0, z: 0, scale: 1, cx: 0, cy: 0, turn: 0, tilt: TILT };
	/** What the visitor has changed by hand, on top of the view for this place. */
	const hand = { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0 };
	let glide = 0;
	let place: Place = 'town';
	let hovered: string | null = null;
	let mood = 0;
	/** Seconds since things began to rise. */
	let rise = RISEN;
	const labels: { el: HTMLElement; at: Vector3 }[] = [];
	/** The island signs, with the size each one takes on screen. */
	const signs: { el: HTMLElement; board: HTMLElement; middle: Vector3; other: Vector3 }[] = [];
	/** The page's own heading, which the signs keep clear of. */
	const heading = { right: 0, top: 0, bottom: 0 };
	let width = 1;
	let height = 1;
	let running = false;
	let frame = 0;
	let clock = 2;
	const scratch = {
		v: new Vector3(),
		q: new Quaternion(),
		mat: new Matrix4(),
		size: new Vector3(1, 1, 1),
		c: new Color(),
		up: new Vector3(0, 1, 0)
	};

	const goal = () => {
		const i = o.insets();
		const w = width - i.left - i.right;
		const h = height - i.top - i.bottom;
		const view = views[place === 'town' && w < h ? 'tall' : place];
		return {
			x: view.at.x,
			y: view.at.y,
			z: view.at.z,
			scale: Math.min(w / view.w, h / view.h) * hand.zoom,
			cx: i.left + w / 2 + hand.x,
			cy: i.top + h / 2 + hand.y,
			turn: view.turn + hand.turn,
			tilt: TILT + hand.tilt
		};
	};

	const aim = () => {
		const a = Math.PI / 4 + eye.turn;
		const flat = Math.cos(eye.tilt) * 70;
		camera.position.set(
			eye.x + Math.sin(a) * flat,
			eye.y + Math.sin(eye.tilt) * 70,
			eye.z + Math.cos(a) * flat
		);
		camera.lookAt(eye.x, eye.y, eye.z);
		camera.left = -eye.cx / eye.scale;
		camera.right = (width - eye.cx) / eye.scale;
		camera.top = eye.cy / eye.scale;
		camera.bottom = -(height - eye.cy) / eye.scale;
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
	};

	const animate = (t: number) => {
		shop.animate(t, clamp(rise - 2.8, 0, 1));
		books.animate(t);

		walk(t);
		deliver(t);

		gardener.root.rotation.y = 0.9 + Math.sin(t * 0.8) * 0.5;
		gardener.reach(1, -0.9, -0.4);
		gardener.reach(0, -0.2, -0.3);
		gardener.head.rotation.x = 0.25;
		outside.head.rotation.y = Math.sin(t * 0.7) * 0.3;
		const bite = Math.sin(t * 0.9) * 0.5 + 0.5;
		lookout.reach(1, -0.7 - bite * 0.45, -0.9 - bite * 0.85, 0.12);
		lookout.head.rotation.y = Math.sin(t * 0.5) * 0.7;
		for (const s of [0, 1] as const)
			lookout.knees[s].rotation.x = 1.3 + Math.sin(t * 2 + s * 3) * 0.25;
		swing.rotation.set(Math.sin(t * 1.5) * 0.42, 0.7, 0, 'YXZ');
		swinger.reach(1, -3, -0.1, -0.1);
		swinger.reach(0, -0.4 + Math.sin(t * 1.5) * 0.6, -0.3, -0.5);
		swinger.hips[0].rotation.x = Math.sin(t * 1.5 + 0.5) * 0.7;
		swinger.hips[1].rotation.x = Math.sin(t * 1.5 + 0.9) * 0.5 - 0.3;
		swinger.knees[0].rotation.x = swinger.knees[1].rotation.x = 0.7;

		// A long way round both islands, bobbing on the air
		const lap = 1.5 - t * 0.03;
		canoe.position.set(
			Math.cos(lap) * 19.5,
			2 + Math.sin(t * 0.7) * 0.3 - (1 - settle((rise - 1.6) / 2, 0)) * 26,
			Math.sin(lap) * 13.5
		);
		canoe.rotation.set(
			0,
			Math.atan2(Math.sin(lap) * 19.5, -Math.cos(lap) * 13.5),
			Math.sin(t * 1.1) * 0.05
		);
		envelope.position.copy(canoe.position);
		envelope.rotation.copy(canoe.rotation);
		const pull = Math.sin(t * 2.2);
		paddler.body.rotation.x = 0.12 + pull * 0.14;
		paddler.reach(1, -0.9 + pull * 0.5, -0.5, 0.5);
		paddler.reach(0, -1.1 + pull * 0.4, -0.5, 0.3);

		const late = clamp(rise - 3, 0, 1);
		for (let i = 0; i < glints.count; i++) {
			const u = (i / glints.count + t * 0.022) % 1;
			river.getPoint(u, scratch.v);
			const d = river.getTangent(u);
			scratch.v.x += LIBRARY.x + Math.sin(i * 2.4) * 0.3;
			scratch.v.z += LIBRARY.z;
			scratch.v.y = 0.046;
			scratch.q.setFromAxisAngle(scratch.up, Math.atan2(d.x, d.z));
			glints.setMatrixAt(
				i,
				scratch.mat.compose(scratch.v, scratch.q, scratch.size.setScalar(late))
			);
		}
		glints.instanceMatrix.needsUpdate = true;
		scratch.q.identity();
		nests.forEach((n, i) => {
			scratch.v.set(
				n.x + Math.sin(t * 0.5 + i) * 0.7,
				n.y + Math.sin(t * 0.8 + i * 2) * 0.35,
				n.z + Math.cos(t * 0.4 + i * 1.7) * 0.7
			);
			const blink = Math.max(0, Math.sin(t * 1.3 + i * 2.1)) ** 0.6;
			flies.setMatrixAt(
				i,
				scratch.mat.compose(scratch.v, scratch.q, scratch.size.setScalar(blink * late + 0.001))
			);
		});
		flies.instanceMatrix.needsUpdate = true;
		clouds.position.set(Math.sin(t * 0.03) * 4, Math.sin(t * 0.35) * 0.3, -Math.sin(t * 0.03) * 4);
		crowd.all.forEach((one, i) =>
			one.root.scale.setScalar(
				sizes[i] * Math.max(0.0001, settle((rise - 2.4 - (i % 13) * 0.07) / 0.6, 2))
			)
		);
		crowd.update(t);
	};

	/** Brings everything up from below the clouds, piece by piece. */
	const lift = () => {
		for (const r of risers) r.group.position.y = (settle((rise - r.from) / r.long) - 1) * 24;
		grown.value = rise - 1.2;
		sun.shadow.intensity = clamp((rise - 3.2) / 0.6, 0, 1);
	};

	const paint = (blend: number) => {
		const g = moods[mood];
		sky.lerp(scratch.c.set(g.sky), blend);
		low.lerp(scratch.c.set(g.low), blend);
		wisps.set('#ffffff').lerp(low, 0.35);
		sun.color.lerp(scratch.c.set(g.sun), blend);
		fill.color.lerp(scratch.c.set(g.fill), blend);
		sun.intensity += (g.sunPower - sun.intensity) * blend;
		fill.intensity += (g.fillPower - fill.intensity) * blend;
		hue.value += ((g.hue * Math.PI) / 180 - hue.value) * blend;
		for (const l of lamps) l.intensity += (g.lamps - l.intensity) * blend;
		halo.opacity = clamp(lamps[0].intensity / 24, 0, 1) * 0.55 * clamp(rise - 2.8, 0, 1);
	};

	/** Moves everything `dt` seconds on and draws it. */
	const draw = (dt: number, snap = false) => {
		const step = o.calm ? 0 : dt;
		clock += step;
		if (!fingers.size && Math.abs(glide) > 0.02) {
			hand.turn += glide * dt;
			glide *= Math.exp(-dt * 3.2);
		}
		const blend = snap ? 1 : 1 - Math.exp(-dt * 6);
		// While a finger is down the islands follow it exactly.
		const held = snap || fingers.size > 0 || Math.abs(glide) > 0.02 ? 1 : blend;
		const to = goal();
		for (const key of Object.keys(eye) as (keyof typeof eye)[])
			eye[key] += (to[key] - eye[key]) * (key === 'turn' ? held : fingers.size ? 1 : blend);
		aim();
		paint(snap ? 1 : 1 - Math.exp(-dt * 3));
		if (rise < RISEN) {
			rise = Math.min(RISEN, rise + dt);
			if (rise === RISEN) o.onRisen();
		}
		lift();
		animate(clock);
		const facing = Math.PI / 4 + eye.turn;
		const [rx, rz] = [Math.cos(facing), -Math.sin(facing)];
		towards.value.set(Math.sin(facing), Math.cos(facing));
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
		// Each sign hangs under the outer side of its island, away from the other one, where only sky is behind it.
		for (const { el, board, middle, other } of signs) {
			const apart = (middle.x - other.x) * rx + (middle.z - other.z) * rz;
			const side = clamp(apart / 3.5, -1, 1);
			// Further out where the islands are stacked, so the sign clears the bridges and the island below.
			const out = side * (Math.abs(apart) < 12 ? 6.2 : 4.6);
			scratch.v.set(middle.x + rx * out, -7.9, middle.z + rz * out).project(camera);
			const w = board.offsetWidth / 2 + 8;
			const h = board.offsetHeight + 24;
			let x = ((scratch.v.x + 1) / 2) * width;
			let y = ((1 - scratch.v.y) / 2) * height;
			// Keep a sign whole while its island is on screen.
			if (x > -w * 2 && x < width + w * 2) x = clamp(x, w, width - w);
			if (y < height + 80) y = Math.min(y, height - h);
			if (place === 'town' && y + h > heading.top && y < heading.bottom && x - w < heading.right)
				x = heading.right + w;
			el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
		}
		for (const { el, at } of labels) {
			scratch.v.copy(at).project(camera);
			el.style.transform = `translate(${(((scratch.v.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - scratch.v.y) / 2) * height).toFixed(1)}px)`;
		}
	};

	/** Full speed while something is being moved. Otherwise half, which saves the battery and looks the same. */
	let busyUntil = 0;
	const wake = (ms = 1200) => {
		busyUntil = Math.max(busyUntil, performance.now() + ms);
		if (o.calm) draw(0, true);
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
		if (now > busyUntil && !fingers.size && !rider.rolling && now - last < 30) return;
		const dt = Math.min(0.06, (now - last) / 1000);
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

	const measure = () => {
		const r = o.corner.getBoundingClientRect();
		const c = o.canvas.getBoundingClientRect();
		Object.assign(cornerBox, {
			x: r.left - c.left,
			y: r.top - c.top,
			size: Math.min(r.width, r.height)
		});
		const h = o.heading.getBoundingClientRect();
		Object.assign(heading, {
			right: h.right - c.left,
			top: h.top - c.top,
			bottom: h.bottom - c.top
		});
	};
	const resize = () => {
		width = o.canvas.clientWidth || 1;
		height = o.canvas.clientHeight || 1;
		renderer.setSize(width, height, false);
		measure();
		draw(0, true);
	};

	const ray = new Raycaster();
	const pointer = new Vector2();
	const hit = (e: PointerEvent) => {
		const box = o.canvas.getBoundingClientRect();
		pointer.set(((e.clientX - box.left) / width) * 2 - 1, 1 - ((e.clientY - box.top) / height) * 2);
		ray.setFromCamera(pointer, camera);
		return (ray.intersectObjects(targets)[0]?.object.name ?? null) as 'workshop' | 'library' | null;
	};
	const hover = (name: string | null) => {
		if (name === hovered) return;
		hovered = name;
		o.canvas.style.cursor = name ? 'pointer' : 'grab';
		o.onHover(name);
		wake();
	};

	// One finger spins and tilts. Two fingers zoom and move.
	const fingers = new Map<number, { x: number; y: number }>();
	let start0 = { x: 0, y: 0 };
	let moved = false;
	let lastMove = 0;
	const zoomAt = (x: number, y: number, by: number) => {
		const zoom = clamp(hand.zoom * by, 0.7, 5);
		const ratio = zoom / hand.zoom;
		const now = goal();
		const box = o.canvas.getBoundingClientRect();
		hand.x += (now.cx - (x - box.left)) * (ratio - 1);
		hand.y += (now.cy - (y - box.top)) * (ratio - 1);
		hand.zoom = zoom;
		keepNear();
	};
	/** Stops the islands from being pushed right off the screen. */
	const keepNear = () => {
		hand.x = clamp(hand.x, -width * 0.6 * hand.zoom, width * 0.6 * hand.zoom);
		hand.y = clamp(hand.y, -height * 0.5 * hand.zoom, height * 0.5 * hand.zoom);
	};
	o.stage.addEventListener('pointerdown', (e) => {
		if (e.pointerType === 'mouse' && e.button) return;
		if (!fingers.size) {
			moved = false;
			start0 = { x: e.clientX, y: e.clientY };
		} else moved = true;
		fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		glide = 0;
	});
	o.stage.addEventListener('pointermove', (e) => {
		const f = fingers.get(e.pointerId);
		if (!f) {
			if (e.pointerType === 'mouse') hover(e.target === o.canvas ? hit(e) : hovered);
			return;
		}
		if (
			!moved &&
			Math.hypot(e.clientX - start0.x, e.clientY - start0.y) < (e.pointerType === 'touch' ? 9 : 5)
		)
			return;
		if (!moved) {
			moved = true;
			f.x = e.clientX;
			f.y = e.clientY;
		}
		if (!o.stage.hasPointerCapture(e.pointerId)) o.stage.setPointerCapture(e.pointerId);
		const dx = e.clientX - f.x;
		const dy = e.clientY - f.y;
		if (fingers.size === 1) {
			// Dragging across the whole screen turns the islands a little over halfway round.
			const by = (-dx / clamp(width, 320, 900)) * 3.6;
			hand.turn += by;
			hand.tilt = clamp(hand.tilt + dy * 0.003, -0.22, 0.55);
			const gap = Math.max(8, e.timeStamp - lastMove);
			glide = glide * 0.6 + clamp((by / gap) * 1000, -7, 7) * 0.4;
		} else {
			const other = [...fingers].find(([id]) => id !== e.pointerId)![1];
			const was = Math.hypot(f.x - other.x, f.y - other.y);
			const is = Math.hypot(e.clientX - other.x, e.clientY - other.y);
			hand.x += dx / 2;
			hand.y += dy / 2;
			if (was > 10) zoomAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, is / was);
			keepNear();
		}
		lastMove = e.timeStamp;
		f.x = e.clientX;
		f.y = e.clientY;
		wake();
	});
	const release = (e: PointerEvent) => {
		if (!fingers.delete(e.pointerId)) return;
		if (e.timeStamp - lastMove > 80 || o.calm) glide = 0;
		if (e.type === 'pointerup' && !moved && e.target === o.canvas) {
			const name = hit(e);
			if (name && name !== place) o.onPick(name);
		}
		wake(2500);
	};
	o.stage.addEventListener('pointerup', release);
	o.stage.addEventListener('pointercancel', release);
	o.stage.addEventListener('pointerleave', () => hover(null));
	// Letting go over a sign after a drag must not open it.
	o.stage.addEventListener(
		'click',
		(e) => {
			if (moved) {
				e.preventDefault();
				e.stopPropagation();
			}
		},
		true
	);
	o.stage.addEventListener('dragstart', (e) => e.preventDefault());
	o.stage.addEventListener(
		'wheel',
		(e) => {
			e.preventDefault();
			zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -60, 60) * 0.005));
			wake();
		},
		{ passive: false }
	);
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

	return {
		go(to: Place) {
			place = to;
			glide = 0;
			Object.assign(hand, { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0 });
			// Come back the short way round.
			eye.turn = ((((eye.turn + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
			measure();
			wake(1800);
		},
		hover,
		roll() {
			mood = (mood + 1) % moods.length;
			rider.roll(o.calm);
			wake(2500);
			return moods[mood];
		},
		/** Turns the islands by hand, for the arrow keys. */
		spin(by: number) {
			hand.turn += by;
			wake();
		},
		/** Hangs a sign under one of the islands. */
		sign(el: HTMLElement, name: 'workshop' | 'library') {
			const [middle, other] = name === 'workshop' ? [WORKSHOP, LIBRARY] : [LIBRARY, WORKSHOP];
			signs.push({ el, board: el.querySelector('span')!, middle, other });
			measure();
			wake();
		},
		label(el: HTMLElement, at: [number, number, number]) {
			labels.push({ el, at: new Vector3(...at) });
			wake();
		},
		benches,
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
