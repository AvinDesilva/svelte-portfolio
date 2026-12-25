import {
	AmbientLight,
	Color,
	DirectionalLight,
	InstancedMesh,
	BoxGeometry,
	Matrix4,
	MeshBasicMaterial,
	MeshLambertMaterial,
	Object3D,
	OrthographicCamera,
	PCFShadowMap,
	PointLight,
	Quaternion,
	Raycaster,
	Scene,
	Vector2,
	Vector3,
	WebGLRenderer
} from 'three';
import { Batch, ink } from './kit';
import { LIBRARY, WORKSHOP, land, river, walk, walkHeight } from './land';
import { library } from './library';
import { Crowd } from './people';
import { benches, workshop } from './workshop';

export interface Materials {
	solid: MeshLambertMaterial;
	glass: MeshLambertMaterial;
}

export type Place = 'town' | 'workshop' | 'library';

interface Mood {
	name: string;
	sky: string;
	sun: string;
	sunPower: number;
	fill: string;
	fillPower: number;
	lamps: number;
	dark: boolean;
}

/** The dice pick one of these. */
export const moods: Mood[] = [
	{
		name: 'Morning',
		sky: '#b9c9b8',
		sun: '#fff6e6',
		sunPower: 2.1,
		fill: '#dfeaf0',
		fillPower: 1.75,
		lamps: 0,
		dark: false
	},
	{
		name: 'Golden hour',
		sky: '#efb48c',
		sun: '#ffc98f',
		sunPower: 2.3,
		fill: '#d8b9c4',
		fillPower: 1.5,
		lamps: 14,
		dark: false
	},
	{
		name: 'Night',
		sky: '#1d2a44',
		sun: '#8fb0ea',
		sunPower: 0.75,
		fill: '#5d74ac',
		fillPower: 0.95,
		lamps: 60,
		dark: true
	},
	{
		name: 'Blossom',
		sky: '#f1c6d6',
		sun: '#fff0ec',
		sunPower: 2.1,
		fill: '#f0dcec',
		fillPower: 1.7,
		lamps: 0,
		dark: false
	}
];

/** What the camera fits on screen: a point to centre on, and how much width and height to show. */
const views: Record<Place | 'tall', { at: Vector3; w: number; h: number; turn: number }> = {
	town: { at: new Vector3(0, 0.4, 0), w: 32, h: 23.5, turn: 0 },
	// On a phone the island is turned, so the buildings stack instead of sitting side by side.
	tall: { at: new Vector3(0, 0.6, 0), w: 22, h: 26, turn: 0.5 },
	workshop: { at: WORKSHOP.clone().setY(1.5), w: 14.2, h: 11.5, turn: 0 },
	library: { at: LIBRARY.clone().setY(1.7), w: 14.2, h: 12, turn: 0 }
};

export interface Label {
	el: HTMLElement;
	at: Vector3;
}

export interface Options {
	canvas: HTMLCanvasElement;
	/** Space taken by the page's own panels, in pixels. */
	insets: () => { top: number; right: number; bottom: number; left: number };
	calm: boolean;
	onPick: (what: 'workshop' | 'library' | 'dice') => void;
	onHover: (what: string | null) => void;
}

const DICE = new Vector3(3.4, 0, 7);

export function createTown(o: Options) {
	const renderer = new WebGLRenderer({ canvas: o.canvas, antialias: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFShadowMap;

	const scene = new Scene();
	const sky = new Color(moods[0].sky);
	scene.background = sky;
	const solid = new MeshLambertMaterial({ vertexColors: true });
	const glass = new MeshLambertMaterial({
		vertexColors: true,
		transparent: true,
		opacity: 0.17,
		depthWrite: false
	});
	const people = new MeshLambertMaterial();
	const glowing = new MeshBasicMaterial({ vertexColors: true });
	const m: Materials = { solid, glass };

	const crowd = new Crowd();
	const ground = new Batch();
	land(ground);
	scene.add(ground.build(solid));

	const build = (c: Vector3, make: typeof workshop) => {
		const parts = [new Batch(c.x, 0, c.z), new Batch(c.x, 0, c.z), new Batch(c.x, 0, c.z)] as const;
		const made = make(...parts, crowd, m);
		scene.add(
			parts[0].build(solid),
			parts[1].build(glass, false),
			parts[2].build(glowing, false),
			...made.objects
		);
		return made;
	};
	const shop = build(WORKSHOP, workshop);
	const books = build(LIBRARY, library);

	// Someone is always carrying an idea across from one half of the mind to the other.
	const courier = crowd.person({ skin: '#c98f65', hair: '#33241c', top: ink.gold, legs: ink.navy });
	const idea = courier.hang('ball', courier.body, '#fff3b8', [0.2, 0.2, 0.2], [0, 0.4, 0.42]);
	const plan = courier.hang('box', courier.body, ink.woodLight, [1.3, 0.09, 0.2], [0, 0.32, 0.36]);
	const gardener = crowd.person({
		skin: '#8d5a3b',
		hair: '#1c1614',
		top: '#cf6a57',
		legs: '#54493f',
		helmet: ink.woodLight
	});
	gardener.place(8.0, 0, 6.6, 0.9);
	gardener.hang('box', gardener.hands[1], ink.navy, [0.22, 0.24, 0.34], [0, -0.1, 0.1]);
	const bridgeReader = crowd.person({
		skin: '#f0c39c',
		hair: '#7a3f22',
		top: '#4a8f93',
		legs: '#33404a',
		long: true
	});
	bridgeReader.place(-2.6, 0, 7.3, 0.7).sit(0.12);
	for (const s of [0, 1] as const) {
		bridgeReader.hips[s].rotation.x = -2.1;
		bridgeReader.knees[s].rotation.x = 1.75;
	}
	bridgeReader.book(ink.navy);
	scene.add(crowd.build(people));

	// Light running down the river
	const glints = new InstancedMesh(
		new BoxGeometry(0.045, 0.012, 0.34),
		new MeshBasicMaterial({ color: '#d8f6f2' }),
		26
	);
	glints.frustumCulled = false;
	scene.add(glints);

	const dice = new Object3D();
	const die = new Batch();
	die.box(1.3, 1.3, 1.3, ink.wall, 0, -0.65, 0);
	const pips: Record<number, [number, number][]> = {
		1: [[0, 0]],
		2: [
			[-1, -1],
			[1, 1]
		],
		3: [
			[-1, -1],
			[0, 0],
			[1, 1]
		],
		4: [
			[-1, -1],
			[1, 1],
			[-1, 1],
			[1, -1]
		],
		5: [
			[-1, -1],
			[1, 1],
			[-1, 1],
			[1, -1],
			[0, 0]
		],
		6: [
			[-1, -1],
			[1, 1],
			[-1, 1],
			[1, -1],
			[-1, 0],
			[1, 0]
		]
	};
	const half = Math.PI / 2;
	const faces: [
		number,
		(u: number, v: number) => [number, number, number],
		[number, number, number]
	][] = [
		[5, (u, v) => [u, 0.65, v], [0, 0, 0]],
		[2, (u, v) => [u, -0.65, v], [0, 0, 0]],
		[3, (u, v) => [0.65, u, v], [0, 0, half]],
		[4, (u, v) => [-0.65, u, v], [0, 0, half]],
		[1, (u, v) => [u, v, 0.65], [half, 0, 0]],
		[6, (u, v) => [u, v, -0.65], [half, 0, 0]]
	];
	for (const [n, at, turn] of faces)
		for (const [u, v] of pips[n]) {
			const [x, y, z] = at(u * 0.34, v * 0.34);
			die.cyl(0.12, 0.12, 0.03, n === 1 ? ink.red : ink.dark, x, y - 0.015, z, 14, turn);
		}
	dice.add(die.build(solid));
	dice.position.copy(DICE).setY(0.66);
	dice.rotation.y = 0.35;
	scene.add(dice);

	// Invisible boxes that take the clicks
	const targets = (
		[
			['workshop', WORKSHOP, 10.4, 3.6, 8.4],
			['library', LIBRARY, 10.4, 4.4, 8.4],
			['dice', DICE, 2, 2, 2]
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
	const lamps = [WORKSHOP, LIBRARY].map((c) => {
		const l = new PointLight('#ffc27a', 0, 13, 1.6);
		l.position.set(c.x + 0.4, 2.7, c.z);
		return l;
	});
	scene.add(fill, sun, ...lamps);

	const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 200);
	const eye = { x: 0, y: 0, z: 0, scale: 1, cx: 0, cy: 0, turn: 0 };
	let place: Place = 'town';
	let hovered: string | null = null;
	let mood = 0;
	let dragged = 0;
	const open = { workshop: 0, library: 0 };
	const labels: Label[] = [];
	let width = 1;
	let height = 1;
	let running = false;
	let frame = 0;
	let last = 0;
	let clock = 2;
	let roll = 1;
	const rollFrom = new Quaternion();
	const rollTo = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.35);
	const scratch = {
		v: new Vector3(),
		q: new Quaternion(),
		mat: new Matrix4(),
		one: new Vector3(1, 1, 1),
		c: new Color(),
		up: new Vector3(0, 1, 0),
		z: new Vector3(0, 0, 1)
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
			scale: Math.min(w / view.w, h / view.h),
			cx: i.left + w / 2,
			cy: i.top + h / 2,
			turn: view.turn + dragged
		};
	};

	const aim = () => {
		const a = Math.PI / 4 + eye.turn;
		const flat = Math.sqrt(2) * 40;
		camera.position.set(eye.x + Math.sin(a) * flat, eye.y + 40, eye.z + Math.cos(a) * flat);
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
		const k = Math.min(1, Math.max(0, ((trip % 1) - 0.06) / 0.88));
		const along = back ? 1 - k : k;
		const p = walk.getPointAt(along);
		const dir = walk.getTangentAt(along);
		courier.place(p.x, walkHeight(p.x), p.z, Math.atan2(dir.x, dir.z) + (back ? Math.PI : 0));
		courier.stride(k > 0 && k < 1 ? t * 5 : 0, k > 0 && k < 1 ? 0.55 : 0);
		courier.reach(0, -0.75, -0.75);
		courier.reach(1, -0.75, -0.75);
		idea.scale.setScalar(back ? 0.0001 : 0.19 + Math.sin(t * 3) * 0.02);
		plan.scale.set(back ? 1.3 : 0.0001, 0.09, 0.2);

		const pour = Math.sin(t * 0.8);
		gardener.root.rotation.y = 0.9 + pour * 0.5;
		gardener.reach(1, -0.8, -0.5);
		gardener.reach(0, -0.2, -0.3);
		gardener.head.rotation.x = 0.25;

		for (let i = 0; i < glints.count; i++) {
			const u = (i / glints.count + t * 0.022) % 1;
			river.getPoint(u, scratch.v);
			const d = river.getTangent(u);
			scratch.v.x += Math.sin(i * 2.4) * 0.38;
			scratch.v.y = 0.035;
			scratch.q.setFromAxisAngle(scratch.up, Math.atan2(d.x, d.z));
			glints.setMatrixAt(i, scratch.mat.compose(scratch.v, scratch.q, scratch.one));
		}
		glints.instanceMatrix.needsUpdate = true;
		crowd.update();
	};

	const paint = (blend: number) => {
		const g = moods[mood];
		sky.lerp(scratch.c.set(g.sky), blend);
		sun.color.lerp(scratch.c.set(g.sun), blend);
		fill.color.lerp(scratch.c.set(g.fill), blend);
		sun.intensity += (g.sunPower - sun.intensity) * blend;
		fill.intensity += (g.fillPower - fill.intensity) * blend;
		for (const l of lamps) l.intensity += (g.lamps - l.intensity) * blend;
	};

	/** Moves everything `dt` seconds on and draws it. */
	const draw = (dt: number, snap = false) => {
		clock += o.calm ? 0 : dt;
		const blend = snap ? 1 : 1 - Math.exp(-dt * 4.5);
		const to = goal();
		for (const key of Object.keys(eye) as (keyof typeof eye)[])
			eye[key] += (to[key] - eye[key]) * blend;
		aim();
		paint(snap ? 1 : 1 - Math.exp(-dt * 3));
		for (const name of ['workshop', 'library'] as const) {
			const want = place === name ? 1 : hovered === name ? 0.8 : 0.5;
			open[name] += (want - open[name]) * blend;
		}
		shop.roof(open.workshop);
		books.roof(open.library);
		if (roll < 1) {
			roll = Math.min(1, roll + dt * 1.25);
			const ease = 1 - (1 - roll) ** 3;
			dice.quaternion.slerpQuaternions(rollFrom, rollTo, ease);
			dice.rotateX((1 - ease) * 11);
			dice.rotateZ((1 - ease) * 7);
			dice.position.y = 0.66 + Math.sin(roll * Math.PI) * 2.6;
		}
		animate(clock);
		renderer.render(scene, camera);
		for (const { el, at } of labels) {
			scratch.v.copy(at).project(camera);
			el.style.transform = `translate(${((scratch.v.x + 1) / 2) * width}px, ${((1 - scratch.v.y) / 2) * height}px)`;
		}
	};

	const tick = (now: number) => {
		if (!running) return;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		draw(dt);
		frame = requestAnimationFrame(tick);
	};
	/** With calm motion on, nothing moves by itself, so a frame is drawn only when something changed. */
	const refresh = () => {
		if (o.calm) draw(0, true);
	};
	const start = () => {
		if (running || o.calm) return refresh();
		running = true;
		last = performance.now();
		frame = requestAnimationFrame(tick);
	};
	const stop = () => {
		running = false;
		cancelAnimationFrame(frame);
	};

	const resize = () => {
		width = o.canvas.clientWidth || 1;
		height = o.canvas.clientHeight || 1;
		renderer.setSize(width, height, false);
		draw(0, true);
	};

	const ray = new Raycaster();
	const pointer = new Vector2();
	const hit = (e: PointerEvent) => {
		const box = o.canvas.getBoundingClientRect();
		pointer.set(((e.clientX - box.left) / width) * 2 - 1, 1 - ((e.clientY - box.top) / height) * 2);
		ray.setFromCamera(pointer, camera);
		return (ray.intersectObjects(targets)[0]?.object.name ?? null) as
			'workshop' | 'library' | 'dice' | null;
	};
	const hover = (name: string | null) => {
		if (name === hovered) return;
		hovered = name;
		o.canvas.style.cursor = name ? 'pointer' : 'grab';
		o.onHover(name);
		refresh();
	};
	let drag: { x: number; from: number; moved: boolean } | null = null;
	o.canvas.addEventListener('pointerdown', (e) => {
		drag = { x: e.clientX, from: dragged, moved: false };
		o.canvas.setPointerCapture(e.pointerId);
	});
	o.canvas.addEventListener('pointermove', (e) => {
		if (drag) {
			const by = e.clientX - drag.x;
			if (Math.abs(by) > 6) drag.moved = true;
			if (drag.moved) {
				// Far enough to feel solid, not so far that a back wall hides the rooms.
				dragged = Math.max(-0.5, Math.min(0.5, drag.from - by * 0.003));
				refresh();
			}
		} else if (e.pointerType === 'mouse') hover(hit(e));
	});
	o.canvas.addEventListener('pointerup', (e) => {
		const name = drag && !drag.moved ? hit(e) : null;
		drag = null;
		if (name) o.onPick(name);
	});
	o.canvas.addEventListener('pointercancel', () => (drag = null));
	o.canvas.addEventListener('pointerleave', () => hover(null));
	document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
	new ResizeObserver(resize).observe(o.canvas);
	resize();
	start();

	return {
		go(to: Place) {
			place = to;
			dragged = 0;
			refresh();
		},
		hover,
		roll() {
			mood = (mood + 1) % moods.length;
			rollFrom.copy(dice.quaternion);
			rollTo.multiply(
				new Quaternion().setFromAxisAngle(new Vector3(mood % 2, (mood + 1) % 2, 0), half)
			);
			roll = 0;
			if (o.calm) {
				dice.quaternion.copy(rollTo);
				roll = 1;
			}
			refresh();
			return moods[mood];
		},
		label(el: HTMLElement, at: [number, number, number]) {
			labels.push({ el, at: new Vector3(...at) });
			refresh();
		},
		signs: {
			workshop: [WORKSHOP.x, 5.6, WORKSHOP.z] as [number, number, number],
			library: [LIBRARY.x, 6.6, LIBRARY.z] as [number, number, number]
		},
		benches,
		/** For tests and pictures: stops the loop and draws one exact moment. */
		still(at: number) {
			stop();
			clock = at;
			draw(0, true);
			return { ...renderer.info.render };
		}
	};
}
