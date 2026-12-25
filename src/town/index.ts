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
import { FLOOR, type Rooms } from './building';
import { Batch, ink } from './kit';
import { LIBRARY, SEA, WORKSHOP, edge, land, river, swirls, walk, walkHeight } from './land';
import { library } from './library';
import { Crowd } from './people';
import { createRider } from './rider';
import { benches, workshop } from './workshop';

export interface Materials {
	solid: MeshLambertMaterial;
	glass: MeshLambertMaterial;
}

export type Place = 'town' | 'workshop' | 'library';

interface Mood {
	name: string;
	/** The water and the page behind everything. */
	sky: string;
	/** How far the island's blues are turned around the colour wheel, in degrees. */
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
	town: { at: new Vector3(0, -0.4, 0), w: 35, h: 26, turn: 0 },
	// On a phone the island is turned, so the buildings stack instead of sitting side by side.
	tall: { at: new Vector3(0, -0.2, 0), w: 23, h: 28, turn: 0.55 },
	workshop: { at: WORKSHOP.clone().setY(1.5), w: 13.6, h: 11.2, turn: 0 },
	library: { at: LIBRARY.clone().setY(1.6), w: 13.6, h: 11.4, turn: 0 }
};

export interface Options {
	canvas: HTMLCanvasElement;
	/** Takes the touches: the canvas and the signs over it. */
	stage: HTMLElement;
	/** The dice button. The bird is drawn where it sits. */
	corner: HTMLElement;
	/** Space taken by the page's own panels, in pixels. */
	insets: () => { top: number; right: number; bottom: number; left: number };
	calm: boolean;
	onPick: (what: 'workshop' | 'library') => void;
	onHover: (what: string | null) => void;
}

const TILT = Math.atan(Math.SQRT1_2);
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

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
	scene.background = sky;

	// Turns only the blues and greens around the colour wheel, so wood, fruit and lamps keep their warmth.
	const hue = { value: 0 };
	const recolour = <T extends Material>(material: T) => {
		material.onBeforeCompile = (shader) => {
			shader.uniforms.hue = hue;
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', '#include <common>\nuniform float hue;')
				.replace(
					'#include <color_fragment>',
					`#include <color_fragment>
					{
						vec3 c = diffuseColor.rgb;
						vec3 k = vec3(0.57735);
						vec3 t = c * cos(hue) + cross(k, c) * sin(hue) + k * dot(k, c) * (1.0 - cos(hue));
						diffuseColor.rgb = mix(c, max(t, 0.0), smoothstep(0.0, 0.04, max(c.g, c.b) - c.r));
					}`
				);
		};
		return material;
	};
	const solid = new MeshLambertMaterial({ vertexColors: true });
	const terrain = recolour(new MeshLambertMaterial({ vertexColors: true }));
	const glass = new MeshLambertMaterial({
		vertexColors: true,
		transparent: true,
		opacity: 0.1,
		depthWrite: false
	});
	const fur = new MeshLambertMaterial();
	const glowing = new MeshBasicMaterial({ vertexColors: true });
	const sea = recolour(new MeshBasicMaterial({ vertexColors: true }));
	const deepColor = new MeshBasicMaterial();
	const m: Materials = { solid, glass };

	const crowd = new Crowd();
	const still: Object3D[] = [];
	{
		const ground = new Batch();
		const deep = new Batch();
		const foam = new Batch();
		const glow = new Batch();
		land(ground, deep, foam, glow);
		still.push(ground.build(terrain), deep.build(deepColor, false), glow.build(glowing, false));
		const surf = foam.build(sea, false);
		surf.name = 'surf';
		scene.add(surf);
	}
	const surf = scene.getObjectByName('surf')!;
	const strokes = new Batch();
	swirls(strokes);
	const swirl = strokes.build(sea, false);
	scene.add(swirl);

	const build = (c: Vector3, make: typeof workshop) => {
		const batch = () => new Batch(c.x, 0, c.z);
		const rooms: Rooms = {
			b: batch(),
			glass: batch(),
			glow: batch(),
			back: batch(),
			left: batch()
		};
		const made = make(rooms, crowd, m);
		still.push(
			rooms.b.build(solid),
			rooms.glow.build(glowing, false),
			rooms.glass.build(glass, false)
		);
		const back = rooms.back.build(solid);
		const left = rooms.left.build(solid);
		still.push(back, left);
		scene.add(...made.objects);
		return { ...made, walls: [back, left] };
	};
	const shop = build(WORKSHOP, workshop);
	const books = build(LIBRARY, library);
	scene.add(...still);
	const walls = [...shop.walls, ...books.walls].map((mesh, i) => ({
		mesh,
		side: i % 2 ? 'left' : 'back',
		up: 1
	}));

	// Someone is always carrying an idea across from one half of the mind to the other.
	const courier = crowd.monkey({ fur: '#8c5230', top: ink.gold });
	const idea = courier.hang('ball', courier.body, '#ffe9a0', [0.2, 0.2, 0.2], [0, 0.3, 0.46]);
	const plank = courier.hang('box', courier.body, ink.woodLight, [1.3, 0.09, 0.2], [0, 0.26, 0.4]);
	const gardener = crowd.monkey({
		fur: '#5e3d2a',
		bib: '#3b8f96',
		top: ink.red,
		cap: ink.bamboo,
		hard: true
	});
	gardener.place(7.75, 0, 6.6, 0.9);
	gardener.hang('box', gardener.hands[1], ink.steelLight, [0.2, 0.22, 0.32], [0, -0.1, 0.1]);
	const outside = crowd.monkey({ fur: '#c07a3a', face: '#f0cfa8', mane: ink.orange });
	outside.place(-2.6, 0, 7.3, 0.7).squat();
	outside.book(ink.navy);
	// Top of the A
	const lookout = crowd.monkey({ fur: '#4a3226' });
	lookout.place(-5, 5.44, -5.55, 0.7).sit(0.1);
	lookout.hang(
		'banana',
		lookout.hands[1],
		ink.gold,
		[0.11, 0.11, 0.11],
		[0, 0, 0.08],
		[0, 1.57, 0]
	);
	// Swinging on a vine from the A
	const swing = new Object3D();
	swing.position.set(-6.15, 4.1, -5.15);
	crowd.scene.add(swing);
	const swinger = crowd.monkey({ fur: '#a2673a' });
	swing.add(swinger.root);
	swinger.root.position.set(0, -2.35, 0);
	swinger.hang('limb', swinger.body, ink.leaf, [0.04, 1.9, 0.04], [0.24, 2.6, 0]);
	// Out at sea in a dugout canoe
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
	scene.add(crowd.build(fur));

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
		const r = (edge(a) - 1) * Math.sqrt((i + 0.5) / flies.count);
		return new Vector3(Math.cos(a) * r, 0.9 + (i % 7) * 0.45, Math.sin(a) * r);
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
		[WORKSHOP.x + 0.6, WORKSHOP.z - 1.7, 4],
		[WORKSHOP.x + 0.6, WORKSHOP.z + 1.7, 4],
		[LIBRARY.x - 2.4, LIBRARY.z + 0.2, 4],
		[LIBRARY.x + 2.2, LIBRARY.z + 0.2, 4],
		[LIBRARY.x + 4.3, LIBRARY.z - 2.9, 2.4]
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
			['workshop', WORKSHOP, 10.4, 3.6, 8.4],
			['library', LIBRARY, 10.4, 4.4, 8.4]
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
		left: -22,
		right: 22,
		top: 22,
		bottom: -22,
		near: 1,
		far: 60
	});
	sun.shadow.normalBias = 0.04;
	// Nothing that casts a shadow ever moves, so shadows are drawn once and kept.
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

	const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 200);
	const eye = { x: 0, y: 0, z: 0, scale: 1, cx: 0, cy: 0, turn: 0, tilt: TILT };
	/** What the visitor has changed by hand, on top of the view for this place. */
	const hand = { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0 };
	let glide = 0;
	let place: Place = 'town';
	let hovered: string | null = null;
	let mood = 0;
	const open = { workshop: 0, library: 0 };
	const labels: { el: HTMLElement; at: Vector3 }[] = [];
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
		shop.animate(t);
		books.animate(t);

		const trip = (t / 26) % 2;
		const back = trip > 1;
		const k = clamp(((trip % 1) - 0.06) / 0.88, 0, 1);
		const along = back ? 1 - k : k;
		const p = walk.getPointAt(along);
		const dir = walk.getTangentAt(along);
		const moving = k > 0 && k < 1;
		courier.place(p.x, walkHeight(p.x), p.z, Math.atan2(dir.x, dir.z) + (back ? Math.PI : 0));
		courier.stride(moving ? t * 6 : 0, moving ? 0.6 : 0);
		courier.reach(0, -0.95, -0.5, 0.15);
		courier.reach(1, -0.95, -0.5, -0.15);
		idea.scale.setScalar(back ? 0.0001 : 0.19 + Math.sin(t * 3) * 0.02);
		plank.scale.set(back ? 1.3 : 0.0001, 0.09, 0.2);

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

		const lap = 1.2 - t * 0.035;
		const way = edge(lap) + 2.6;
		const next = edge(lap - 0.02) + 2.6;
		const cx = Math.cos(lap) * way;
		const cz = Math.sin(lap) * way;
		canoe.position.set(cx, SEA + 0.02 + Math.sin(t * 1.4) * 0.04, cz);
		canoe.rotation.set(
			0,
			Math.atan2(Math.cos(lap - 0.02) * next - cx, Math.sin(lap - 0.02) * next - cz),
			Math.sin(t * 1.1) * 0.05
		);
		const pull = Math.sin(t * 2.2);
		paddler.body.rotation.x = 0.12 + pull * 0.14;
		paddler.reach(1, -0.9 + pull * 0.5, -0.5, 0.5);
		paddler.reach(0, -1.1 + pull * 0.4, -0.5, 0.3);

		for (let i = 0; i < glints.count; i++) {
			const u = (i / glints.count + t * 0.022) % 1;
			river.getPoint(u, scratch.v);
			const d = river.getTangent(u);
			scratch.v.x += Math.sin(i * 2.4) * 0.4;
			scratch.v.y = 0.046;
			scratch.q.setFromAxisAngle(scratch.up, Math.atan2(d.x, d.z));
			glints.setMatrixAt(i, scratch.mat.compose(scratch.v, scratch.q, scratch.size.setScalar(1)));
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
				scratch.mat.compose(scratch.v, scratch.q, scratch.size.setScalar(blink + 0.001))
			);
		});
		flies.instanceMatrix.needsUpdate = true;
		surf.position.y = Math.sin(t * 1.3) * 0.045;
		swirl.rotation.y = Math.sin(t * 0.12) * 0.07;
		crowd.update(t);
	};

	const paint = (blend: number) => {
		const g = moods[mood];
		sky.lerp(scratch.c.set(g.sky), blend);
		deepColor.color.copy(sky).multiplyScalar(0.42);
		sun.color.lerp(scratch.c.set(g.sun), blend);
		fill.color.lerp(scratch.c.set(g.fill), blend);
		sun.intensity += (g.sunPower - sun.intensity) * blend;
		fill.intensity += (g.fillPower - fill.intensity) * blend;
		hue.value += ((g.hue * Math.PI) / 180 - hue.value) * blend;
		for (const l of lamps) l.intensity += (g.lamps - l.intensity) * blend;
		halo.opacity = clamp(lamps[0].intensity / 24, 0, 1) * 0.6;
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
		// While a finger is down the island follows it exactly.
		const held = snap || fingers.size > 0 || Math.abs(glide) > 0.02 ? 1 : blend;
		const to = goal();
		for (const key of Object.keys(eye) as (keyof typeof eye)[])
			eye[key] += (to[key] - eye[key]) * (key === 'turn' ? held : fingers.size ? 1 : blend);
		aim();
		paint(snap ? 1 : 1 - Math.exp(-dt * 3));
		for (const name of ['workshop', 'library'] as const) {
			const want = place === name ? 1 : hovered === name ? 0.8 : 0.5;
			open[name] += (want - open[name]) * blend;
		}
		shop.roof(open.workshop);
		books.roof(open.library);
		// A tall wall sinks when it comes between you and the room.
		const a = Math.PI / 4 + eye.turn;
		for (const w of walls) {
			const want = (w.side === 'back' ? Math.cos(a) : Math.sin(a)) > -0.12 ? 1 : 0;
			w.up += (want - w.up) * blend;
			w.mesh.scale.y = Math.max(0.02, w.up);
			w.mesh.visible = w.up > 0.02;
		}
		animate(clock);
		renderer.setViewport(0, 0, width, height);
		renderer.setScissorTest(false);
		renderer.render(scene, camera);
		if (cornerBox.size) {
			rider.animate(clock, step);
			const { x, y, size } = cornerBox;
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
	/** Stops the island from being pushed right off the screen. */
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
			// Dragging across the whole screen turns the island a little over halfway round.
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
	const lift = (e: PointerEvent) => {
		if (!fingers.delete(e.pointerId)) return;
		if (e.timeStamp - lastMove > 80 || o.calm) glide = 0;
		if (e.type === 'pointerup' && !moved && e.target === o.canvas) {
			const name = hit(e);
			if (name && name !== place) o.onPick(name);
		}
		wake(2500);
	};
	o.stage.addEventListener('pointerup', lift);
	o.stage.addEventListener('pointercancel', lift);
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
	resize();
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
		/** Turns the island by hand, for the arrow keys. */
		spin(by: number) {
			hand.turn += by;
			wake();
		},
		label(el: HTMLElement, at: [number, number, number]) {
			labels.push({ el, at: new Vector3(...at) });
			wake();
		},
		signs: {
			workshop: [WORKSHOP.x, 5.4, WORKSHOP.z] as [number, number, number],
			library: [LIBRARY.x, 6.2, LIBRARY.z] as [number, number, number]
		},
		benches,
		/** For tests and pictures: stops the loop and draws one exact moment, optionally turned. */
		still(at: number, turn = 0) {
			stop();
			clock = at;
			hand.turn = turn;
			renderer.info.autoReset = false;
			renderer.info.reset();
			draw(0, true);
			return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
		}
	};
}
