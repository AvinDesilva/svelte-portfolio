import {
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	Color,
	DoubleSide,
	Group,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Object3D,
	PlaneGeometry,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { Batch, ink, seeded } from './kit';

/** Which way the wind blows. On the first view that is from left to right. */
const wind = new Vector3(1, 0, -1).normalize();
const across = new Vector3(1, 0, 1).normalize();

/** The air behind everything: dark overhead with small stars, brighter towards the horizon below. */
export function backdrop(high: Color, low: Color) {
	const uniforms = {
		high: { value: high },
		low: { value: low },
		time: { value: 0 },
		/** How far the view is turned, in full circles. */
		turn: { value: 0 },
		/** Pixels on the screen for each pixel of the page. */
		sharp: { value: 1 },
		/** How bright the stars are. */
		stars: { value: 1 },
		size: { value: new Vector2(1, 1) }
	};
	const mesh = new Mesh(
		new PlaneGeometry(2, 2),
		new ShaderMaterial({
			uniforms,
			vertexShader: `varying float up; void main() { up = uv.y; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
			fragmentShader: `
				uniform vec3 high; uniform vec3 low; uniform float time; uniform float turn;
				uniform float sharp; uniform float stars; uniform vec2 size;
				varying float up;
				vec3 dice(vec2 p) {
					vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
					q += dot(q, q.yxz + 33.33);
					return fract((q.xxy + q.yzz) * q.zyx);
				}
				// At most one star in each square. The squares come round again after a full turn.
				float star(vec2 p, float cell, float round) {
					vec2 id = floor(p / cell);
					vec3 r = dice(vec2(mod(id.x, round), id.y) + cell);
					vec3 q = dice(vec2(mod(id.x, round), id.y) + cell * 3.0);
					vec2 at = (id + 0.15 + 0.7 * r.xy) * cell;
					float big = 0.6 + q.x * q.x * 1.1;
					float glint = 0.55 + 0.45 * sin(time * (0.7 + q.y * 2.2) + q.z * 6.28);
					return step(0.55, r.z) * glint * (0.45 + 0.55 * q.x) * (1.0 - smoothstep(big * 0.5, big * 1.35, distance(p, at)));
				}
				void main() {
					vec3 air = mix(low, high, smoothstep(-0.1, 0.92, up));
					vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / sharp;
					float light = star(p + vec2(turn * 40.0 * 58.0, 0.0), 58.0, 40.0)
						+ 0.7 * star(p + vec2(turn * 60.0 * 37.0, 0.0), 37.0, 60.0);
					air += vec3(0.86, 0.93, 1.0) * light * stars * smoothstep(0.22, 0.75, up);
					// The grain is too fine to see, and keeps the gradient from showing as bands.
					float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
					gl_FragColor = vec4(air, 1.0);
					#include <colorspace_fragment>
					gl_FragColor.rgb += grain / 200.0;
				}`,
			depthTest: false,
			depthWrite: false
		})
	);
	mesh.frustumCulled = false;
	mesh.renderOrder = -2;
	return { mesh, uniforms };
}

/** Brushes one cirrus cloud in white on black, to use as its transparency: fine hairs that start together and curl away at one end. */
function wisp(seed: number) {
	const rand = seeded(seed);
	const c = document.createElement('canvas');
	c.width = 1024;
	c.height = 256;
	const g = c.getContext('2d')!;
	g.fillRect(0, 0, 1024, 256);
	g.lineCap = 'round';
	for (let strand = 0; strand < 5; strand++) {
		const y0 = 128 + (rand() - 0.5) * 70;
		const x0 = 60 + rand() * 260;
		const long = 380 + rand() * 300;
		const curl = -30 - rand() * 60;
		for (let i = 0; i < 60; i++) {
			const off = (rand() + rand() - 1) * 22;
			const from = x0 + rand() * long * 0.5;
			const to = Math.min(1000, from + long * (0.25 + rand() * 0.5));
			const y = (x: number) => {
				const t = (x - x0) / long;
				return y0 + off * (0.4 + t) + curl * t * t + Math.sin(t * 5 + strand) * 7;
			};
			const fade = g.createLinearGradient(from, 0, to, 0);
			const strong = 0.03 + rand() * 0.09;
			fade.addColorStop(0, 'rgba(255,255,255,0)');
			fade.addColorStop(0.35, `rgba(255,255,255,${strong})`);
			fade.addColorStop(1, 'rgba(255,255,255,0)');
			g.strokeStyle = fade;
			g.lineWidth = 1 + rand() * 7;
			g.beginPath();
			g.moveTo(from, y(from));
			for (let k = 1; k <= 12; k++) {
				const x = from + ((to - from) * k) / 12;
				g.lineTo(x, y(x));
			}
			g.stroke();
		}
	}
	const map = new CanvasTexture(c);
	map.anisotropy = 4;
	return map;
}

/** How far a cloud drifts, from the middle to where it fades out. */
const REACH = 42;
/** Fades to 0 at both ends of the drift. */
const fade = (along: number, reach: number, over: number) =>
	Math.min(1, Math.max(0, (reach - Math.abs(along)) / over));
const wrap = (n: number, reach: number) =>
	((((n + reach) % (reach * 2)) + reach * 2) % (reach * 2)) - reach;

/** Thin cirrus clouds far below the islands, all drifting with the wind. They share `color`. */
export function cirrus(color: Color) {
	const group = new Group();
	const maps = [wisp(3), wisp(8), wisp(21)];
	const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
	const clouds = [
		// Along the wind, across it, length, width, speed
		[-34, -31, 30, 11, 0.95],
		[4, -26, 26, 9, 0.8],
		[30, -20, 30, 11, 0.9],
		[-16, -13, 24, 9, 0.7],
		[20, -7, 26, 9, 0.85],
		[-30, -1, 28, 10, 0.75],
		[10, 5, 24, 8, 0.65],
		[-6, 12, 30, 10, 0.8],
		[33, 14, 26, 10, 0.7],
		[-24, 21, 28, 10, 0.9],
		[14, 25, 30, 11, 0.75]
	].map(([along, side, long, wide, speed], i) => {
		const material = new MeshBasicMaterial({
			alphaMap: maps[i % 3],
			transparent: true,
			depthWrite: false
		});
		material.color = color;
		const mesh = new Mesh(flat, material);
		mesh.scale.set(long, 1, wide);
		mesh.rotation.y = Math.PI / 4 + ((i * 7) % 5) * 0.04 - 0.08;
		mesh.renderOrder = -1;
		group.add(mesh);
		return { mesh, material, along, side, speed, y: -10 - i * 0.15 };
	});
	return {
		group,
		drift(t: number) {
			for (const c of clouds) {
				const along = wrap(c.along + t * c.speed, REACH);
				c.mesh.position
					.copy(wind)
					.multiplyScalar(along)
					.addScaledVector(across, c.side)
					.setY(c.y + Math.sin(t * 0.3 + c.side) * 0.25);
				c.material.opacity = 0.8 * fade(along, REACH, 12);
			}
		}
	};
}

const SAIL = 32;
/** Puts the canoe on its way: with the wind, through the gap between the islands and over the bridges. */
export function sail(boat: Object3D, t: number) {
	const along = wrap(t * 0.85 - 17, SAIL);
	const side = -5.6 * Math.tanh(along / 8);
	const slope = (-5.6 / 8) * (1 - Math.tanh(along / 8) ** 2);
	boat.position
		.copy(wind)
		.multiplyScalar(along)
		.addScaledVector(across, side)
		.setY(2.9 + Math.sin(t * 0.7) * 0.3);
	boat.rotation.set(
		0,
		Math.atan2(wind.x + across.x * slope, wind.z + across.z * slope),
		Math.sin(t * 1.1) * 0.05
	);
	boat.scale.setScalar(Math.max(0.0001, fade(along, SAIL, 3)));
}

/** Small birds in three loose flocks, circling over the islands. */
export function birds() {
	// Half a bird: half its body and one wing, bent in the middle. The other half is its mirror image.
	const half = new BufferGeometry();
	const p = [
		[0, 0, 0.3],
		[0.07, 0, 0],
		[0, 0, -0.26],
		[0.07, 0, 0.1],
		[0.34, 0.07, 0.07],
		[0.05, 0, -0.09],
		[0.34, 0.07, 0.07],
		[0.68, 0, -0.14],
		[0.3, 0.06, -0.07],
		[0.05, 0, -0.09],
		[0.34, 0.07, 0.07],
		[0.3, 0.06, -0.07]
	];
	half.setAttribute('position', new BufferAttribute(new Float32Array(p.flat()), 3));
	const flocks = [
		{ n: 5, x: 0, z: 0, rx: 17, rz: 11, y: 6.2, speed: 0.16, from: 3.6 },
		{ n: 4, x: -11.3, z: 1, rx: 9.5, rz: 8, y: 9.4, speed: -0.25, from: 1 },
		{ n: 4, x: 11.3, z: -1, rx: 8.5, rz: 10.5, y: 10.6, speed: 0.22, from: 5 }
	];
	const count = flocks.reduce((sum, f) => sum + f.n, 0);
	const mesh = new InstancedMesh(
		half,
		new MeshBasicMaterial({ color: '#e6f4f8', side: DoubleSide }),
		count * 2
	);
	mesh.frustumCulled = false;
	const bird = new Object3D();
	const wing = new Matrix4();
	const roll = new Matrix4();
	return {
		mesh,
		fly(t: number, size: number) {
			let i = 0;
			for (const [k, f] of flocks.entries())
				for (let n = 0; n < f.n; n++) {
					// The first leads, and the rest follow in a loose V.
					const row = Math.ceil(n / 2);
					const flank = n % 2 ? 1 : -1;
					const way = Math.sign(f.speed);
					const a = f.from + t * f.speed - way * row * 0.1;
					const out = 1 + flank * row * 0.075 + Math.sin(t * 0.5 + n) * 0.012;
					bird.position.set(
						f.x + Math.cos(a) * f.rx * out,
						f.y + Math.sin(t * 0.6 + k * 2) * 0.7 + Math.sin(t * 1.3 + n * 2) * 0.15,
						f.z + Math.sin(a) * f.rz * out
					);
					bird.rotation.set(0, Math.atan2(-Math.sin(a) * f.rx * way, Math.cos(a) * f.rz * way), 0);
					bird.scale.setScalar(size);
					bird.updateMatrix();
					// A few beats, then a glide
					const glide = Math.max(0, Math.sin(t * 0.8 + n * 1.3 + k));
					const flap = Math.sin(t * 11 + n * 1.9) * (1 - glide * 0.85) * 0.7 + 0.18;
					for (const s of [1, -1]) {
						roll.makeRotationZ(flap);
						wing.makeScale(s, 1, 1).multiply(roll).premultiply(bird.matrix);
						mesh.setMatrixAt(i++, wing);
					}
				}
			mesh.instanceMatrix.needsUpdate = true;
		}
	};
}

/** The balloon that carries the canoe. The canoe hangs at the origin. */
export function balloon(b: Batch) {
	const colors = [ink.red, ink.paper, ink.orange, ink.paper];
	const gores = 16;
	const rows = 9;
	const at = (i: number, k: number): [number, number, number] => {
		const a = (i / gores) * Math.PI * 2;
		const t = (k / rows) * Math.PI * 0.93;
		// Round on top, drawn in towards the mouth
		const r = Math.sin(t) * 1.35 * (1 - Math.max(0, t - 1.6) * 0.18);
		return [Math.sin(a) * r, 3.75 + Math.cos(t) * 1.55, Math.cos(a) * r];
	};
	for (let i = 0; i < gores; i++)
		for (let k = 0; k < rows; k++)
			b.quad(at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), at(i, k), colors[i % 4]);
	for (const [x, z] of [
		[0.3, 0.7],
		[-0.3, 0.7],
		[0.3, -0.7],
		[-0.3, -0.7]
	])
		b.rod([x, 0.2, z], [x * 0.9, 2.45, z * 0.4], 0.016, ink.sandLight, 4);
	for (const s of [-1, 1]) {
		b.ball(0.14, ink.sandLight, s * 0.44, 0.02, 0.45, 1);
		b.ball(0.14, ink.sand, s * 0.44, 0.02, -0.4, 1);
	}
	return b;
}
