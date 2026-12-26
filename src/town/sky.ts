import {
	CanvasTexture,
	Color,
	Group,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	ShaderMaterial
} from 'three';
import { Batch, ink, seeded } from './kit';

/** The air behind everything: dark overhead, brighter towards the horizon below. */
export function backdrop(high: Color, low: Color) {
	const mesh = new Mesh(
		new PlaneGeometry(2, 2),
		new ShaderMaterial({
			uniforms: { high: { value: high }, low: { value: low } },
			vertexShader: `varying float up; void main() { up = uv.y; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
			// The grain is too fine to see, and keeps the gradient from showing as bands.
			fragmentShader: `uniform vec3 high; uniform vec3 low; varying float up;
				void main() {
					float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
					gl_FragColor = vec4(mix(low, high, smoothstep(-0.1, 0.92, up)), 1.0);
					#include <colorspace_fragment>
					gl_FragColor.rgb += grain / 200.0;
				}`,
			depthTest: false,
			depthWrite: false
		})
	);
	mesh.frustumCulled = false;
	mesh.renderOrder = -2;
	return mesh;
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

/** A few thin cirrus clouds, far below the islands. All of them share `color`. */
export function cirrus(color: Color) {
	const group = new Group();
	const maps = [wisp(3), wisp(8)];
	const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
	for (const [i, [x, z, w, d, turn]] of [
		[-19, -20, 26, 10, 0.75],
		[7, -27, 30, 11, 0.9],
		[25, -8, 24, 9, 0.7],
		[-16, 15, 24, 9, 0.85],
		[3, 5, 28, 10, 0.72],
		[27, 17, 26, 10, 0.95]
	].entries()) {
		const material = new MeshBasicMaterial({
			alphaMap: maps[i % 2],
			transparent: true,
			opacity: 0.8,
			depthWrite: false
		});
		material.color = color;
		const m = new Mesh(flat, material);
		m.position.set(x, -10 - i * 0.2, z);
		m.scale.set(w, 1, d);
		m.rotation.y = turn;
		m.renderOrder = -1;
		group.add(m);
	}
	return group;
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
