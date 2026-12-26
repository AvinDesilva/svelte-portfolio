import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DoubleSide,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Object3D,
	OrthographicCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	Texture,
	Vector2,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget
} from 'three';
import { Batch, ink } from './kit';
import { places } from './map';

/** Which way the wind blows. On the first view that is from left to right. */
const wind = new Vector3(1, 0, -1).normalize();
const across = new Vector3(1, 0, 1).normalize();

/**
 * The air behind everything: dark overhead with small stars, brighter towards the horizon below, with the
 * picture of the clouds laid over it.
 */
export function backdrop(high: Color, low: Color, cloud: Color, clouds: Texture) {
	const uniforms = {
		high: { value: high },
		low: { value: low },
		cloud: { value: cloud },
		clouds: { value: clouds },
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
				uniform vec3 high; uniform vec3 low; uniform vec3 cloud; uniform sampler2D clouds; uniform float time; uniform float turn;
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
					// How much cloud there is, how much of it is lit, and the light around the pointer
					vec3 c = texture2D(clouds, gl_FragCoord.xy / size).rgb;
					// Clouds can only climb so high. From low on the screen they slowly thin out, their soft
					// edges first, and above the ceiling the sky is clear.
					float climb = smoothstep(0.12, 0.76, up);
					float thick = max(0.0, c.r - climb * 0.6) / (1.0 - climb * 0.6) * (1.0 - climb);
					air += vec3(0.86, 0.93, 1.0) * light * stars * smoothstep(0.22, 0.75, up) * (1.0 - thick);
					// The folds take the colour of the horizon, and their edges are pale.
					air = mix(air, low * 1.25 + 0.03, thick * 0.6);
					air = mix(air, cloud, thick * (0.05 + 0.5 * c.g + 0.3 * c.b));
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

const size = new Vector2();
/** How far below the islands the clouds lie. */
const DEEP = -11;

/**
 * Clouds that flow in soft, curling bands far below the islands, drifting with the wind. They are drawn into a small
 * picture of their own, because they are too soft to need every pixel. `backdrop` lays it over the air.
 */
export function clouds() {
	const picture = new WebGLRenderTarget(1, 1, { depthBuffer: false });
	const uniforms = {
		time: { value: 0 },
		deep: { value: DEEP },
		/** From the screen to the world. */
		lens: { value: new Matrix4() },
		/** Where the pointer is on the screen, from -1 to 1, and how strongly the clouds light up there. */
		pointer: { value: new Vector2() },
		glow: { value: 0 },
		/** How much wider than high the screen is. */
		wide: { value: 1 }
	};
	const mesh = new Mesh(
		new PlaneGeometry(2, 2),
		new ShaderMaterial({
			uniforms,
			vertexShader: `
				uniform mat4 lens; uniform float deep;
				varying vec2 ground; varying vec2 screen;
				void main() {
					// The place on the layer of clouds that shows at this corner of the screen
					vec3 a = (lens * vec4(position.xy, -1.0, 1.0)).xyz;
					vec3 b = (lens * vec4(position.xy, 1.0, 1.0)).xyz;
					vec3 p = mix(a, b, (deep - a.y) / (b.y - a.y));
					ground = vec2(p.x - p.z, p.x + p.z) * 0.7071;
					screen = position.xy;
					gl_Position = vec4(position.xy, 0.0, 1.0);
				}`,
			fragmentShader: `
				uniform float time; uniform vec2 pointer; uniform float glow; uniform float wide;
				varying vec2 ground; varying vec2 screen;
				// How uneven the whirls are, from 0 to 1. At 0 they are all close to round.
				const float STRETCH = 1.0;
				float dice(vec2 p) {
					vec3 q = fract(vec3(p.xyx) * 0.1031);
					q += dot(q, q.yzx + 33.33);
					return fract((q.x + q.y) * q.z);
				}
				float noise(vec2 p) {
					vec2 i = floor(p);
					vec2 f = fract(p);
					f = f * f * (3.0 - 2.0 * f);
					return mix(
						mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x),
						mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x),
						f.y
					);
				}
				float billow(vec2 p) {
					return noise(p) * 0.68 + noise(p * 2.03 + 17.0) * 0.27;
				}
				// Winds the air up around one point in each box, some one way and some the other. No two are alike: STRETCH
				// says how far they may be pulled out of round. The last two numbers are how strong the whirl is here, and
				// where this is on its arm.
				vec4 whirl(vec2 p, vec2 box, float turns) {
					// Every other column is moved down by half, so that the whirls don't stand in rows.
					float down = mod(floor(p.x / box.x), 2.0) * box.y * 0.5;
					p.y += down;
					vec2 id = floor(p / box);
					float r = dice(id + 7.0);
					// How far this one is pulled out of round: some hardly, some a lot
					float pull = STRETCH * smoothstep(0.15, 0.85, dice(id + 3.0));
					float slant = (dice(id + 11.0) - 0.5) * 1.1 * pull;
					float loose = dice(id + 23.0);
					float way = r > 0.5 ? 1.0 : -1.0;
					vec2 eye = (id + 0.5) * box;
					// Long and flat, or nearly round
					vec2 wide = box * 0.5 * vec2(mix(0.62, 1.0, pull), mix(0.92, 0.5, pull) / (1.0 + abs(slant)));
					vec2 d = (p - eye) / wide;
					d.y += slant * d.x;
					float near = max(0.0, 1.0 - length(d));
					// Dents, which fade out towards the rim
					d += (0.2 + 0.45 * pull) * min(1.0, near * 2.0) * (vec2(noise(p * 0.17 + 5.0), noise(p * 0.17 + 53.0)) - 0.5);
					// One long arm that winds in to the middle and keeps turning
					float arm = atan(d.y, d.x) + way * (mix(9.0, 15.0, loose) * pow(length(d), 0.85) - time * 0.6) + r * 40.0;
					float a = near * near * way * turns;
					d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
					d.y -= slant * d.x;
					p = eye + d * wide;
					p.y -= down;
					// Some have no arm of their own and only bend the bands around them.
					float strong = smoothstep(0.0, 0.58, near) * smoothstep(0.1, 0.3, dice(id + 31.0));
					return vec4(p, strong, arm);
				}
				void main() {
					// Drifting with the wind
					vec2 p = ground - vec2(time * 0.8, 0.0);
					vec4 big = whirl(p + 8.0, vec2(27.0, 19.0), 6.0);
					p = whirl(big.xy, vec2(15.0, 10.0), 4.0).xy * vec2(0.05, 0.075);
					float n = billow(p + vec2(0.0, time * 0.012));
					float phase = p.x * 1.4 + p.y * 7.0 + n * 7.5 + time * 0.05;
					float band = 0.5 + 0.5 * mix(sin(phase), sin(big.w), big.z);
					float edge = 0.5 + 0.5 * mix(sin(phase + 0.75), sin(big.w + 0.6), big.z);
					// Clear air between banks of cloud
					float bank = max(smoothstep(0.24, 0.56, billow(p * 0.7 + 31.0)), big.z);
					float body = smoothstep(0.15, 0.95, band) * bank;
					// Each band is brightest along one side, like a fold that catches the moon.
					float crest = smoothstep(0.72, 1.0, edge) * body;
					float near = glow * exp(-4.0 * length((screen - pointer) * vec2(wide, 1.0)));
					gl_FragColor = vec4(body, crest, near, 1.0);
				}`,
			depthTest: false,
			depthWrite: false
		})
	);
	mesh.frustumCulled = false;
	const scene = new Scene();
	scene.add(mesh);
	return {
		scene,
		picture,
		uniforms,
		/** Draws them as `camera` sees them. `sunk` is how far they still have to rise. */
		draw(renderer: WebGLRenderer, camera: OrthographicCamera, t: number, sunk: number) {
			const { width, height } = renderer.getDrawingBufferSize(size);
			picture.setSize(Math.ceil(width / 3), Math.ceil(height / 3));
			uniforms.time.value = t;
			uniforms.deep.value = DEEP + sunk;
			uniforms.wide.value = width / height;
			uniforms.lens.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
			renderer.setRenderTarget(picture);
			renderer.render(scene, camera);
			renderer.setRenderTarget(null);
		}
	};
}
/** Fades to 0 at both ends of the drift. */
const fade = (along: number, reach: number, over: number) =>
	Math.min(1, Math.max(0, (reach - Math.abs(along)) / over));
const wrap = (n: number, reach: number) =>
	((((n + reach) % (reach * 2)) + reach * 2) % (reach * 2)) - reach;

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
		{ n: 5, over: new Vector3(), rx: 17, rz: 11, y: 6.2, speed: 0.16, from: 3.6 },
		{ n: 4, over: places.workshop, rx: 9.5, rz: 8, y: 9.4, speed: -0.25, from: 1 },
		{ n: 4, over: places.library, rx: 8.5, rz: 10.5, y: 10.6, speed: 0.22, from: 5 }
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
						f.over.x + Math.cos(a) * f.rx * out,
						f.over.y + f.y + Math.sin(t * 0.6 + k * 2) * 0.7 + Math.sin(t * 1.3 + n * 2) * 0.15,
						f.over.z + Math.sin(a) * f.rz * out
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
