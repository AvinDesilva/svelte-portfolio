import {
	Color,
	MeshBasicMaterial,
	MeshLambertMaterial,
	Vector2,
	Vector3,
	type Material
} from 'three';
import { DIP, loads } from './map';
import { LONGEST } from './water';

interface Look {
	/** The dice turn its blues and greens to other colours. */
	hue?: boolean;
	/** Comes up out of the ground as the page opens. */
	grow?: boolean;
	/** Bends and flutters in the wind, as far as each corner allows. */
	sway?: boolean;
	/** Sinks under the walkers. */
	bridge?: boolean;
	/** Runs down and thins out into the air. Only for what `pour` in water.ts makes. */
	fall?: boolean;
	/** Turns see-through when it comes between you and a room. */
	clear?: boolean;
	/** Lit by a lamp: the one of the island this is part of, or whichever is nearest. */
	lamp?: 'own' | 'nearest';
}

/** Where the lamp of an island hangs, from its middle. */
export const LAMP = new Vector3(0.4, 2.5, 0.2);
/** Height from which `clear` makes things see-through, and how far out from the middle. */
const CLEAR = { y: 1.5, out: 4.4 };
/** Whether any of this three-cornered face can turn see-through. Only those have to be drawn blended, which is dearer. */
export function canClear(p: Float32Array, i: number) {
	let high = false;
	let out = false;
	for (let k = i; k < i + 9; k += 3) {
		high ||= p[k + 1] > CLEAR.y;
		out ||= Math.abs(p[k]) - 0.8 >= CLEAR.out || Math.abs(p[k + 2]) >= CLEAR.out;
	}
	return high && out;
}

/**
 * All materials of the islands. Every island uses these same ones, and each is measured from the middle
 * of its island, so another island needs no new shader.
 *
 * `lamps` holds one warm light for each island. A real light in three.js would be worked out for every
 * pixel on every island. Here an island is lit by its own, and whatever moves by the nearest, so a pixel only pays for one.
 */
export function createLooks(lamps: Vector3[]) {
	const uniforms = {
		hue: { value: 0 },
		/** Seconds, for the wind and the water that falls. */
		time: { value: 0 },
		/** How strong the wind is. */
		wind: { value: 1 },
		/** Seconds since things began to come up out of the ground. */
		grown: { value: 0 },
		/** The direction of the camera, seen from above. */
		towards: { value: new Vector2() },
		loads: { value: loads.spots },
		lamps: { value: lamps },
		lampLight: { value: new Color() }
	};

	/** Small additions to three's own materials. */
	const dress = <T extends Material>(material: T, look: Look) => {
		material.customProgramCacheKey = () => JSON.stringify(look);
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			const shared = `
				${look.clear ? 'varying vec3 place;' : ''}
				${look.fall ? 'varying vec3 flow;' : ''}
				${look.lamp ? 'varying vec3 toLamp;' : ''}
				${look.bridge ? 'varying float reach;' : ''}`;
			let move = '';
			// Gusts travel over the islands the same way as the clouds in `sky.ts`. A plant leans with a gust and
			// swings back, and its leaves flutter. All of it depends only on the place, so that nothing tears.
			if (look.sway)
				move += `
				if (color.a < 1.0) {
					float both = floor((1.0 - color.a) * 65535.0 + 0.5);
					float bend = floor(both / 256.0) / 255.0;
					float loose = mod(both, 256.0) / 255.0;
					vec2 here = (modelMatrix * vec4(position, 1.0)).xz;
					const vec2 way = vec2(0.7071, -0.7071);
					float along = dot(here, way) * 0.3 + dot(here, way.yx) * 0.07;
					float gust = 0.5 + 0.3 * sin(time * 0.55 - along) + 0.2 * sin(time * 0.93 - along * 1.7 + 2.0);
					float swing = sin(time * 1.6 - along * 2.0) * (0.25 + 0.4 * gust);
					float aside = sin(time * 1.15 - along * 1.6 + 1.0) * 0.22;
					transformed.xz += (way * (gust * 0.7 - 0.2 + swing) + way.yx * aside) * bend * 0.3 * wind;
					vec3 beat = time * vec3(3.4, 2.9, 3.9) + position.zxy * 4.0 + position.yzx * 2.5;
					transformed += sin(beat) * loose * (0.015 + 0.035 * gust) * wind;
				}`;
			// Whatever stands on the ground comes up out of it, from the middle of each island outwards.
			if (look.grow)
				move += `
				if (transformed.y > 0.06) {
					float k = clamp((grown - length(position.xz) * 0.1) / 0.9, 0.0, 1.0) - 1.0;
					float under = 2.0 * k * k * k + k * k;
					transformed.y = max(-0.3, transformed.y + under * 7.0);
					// Still inside the island until then, so nothing sticks out over the cliff.
					transformed.xz *= 1.0 - max(0.0, -under) * 0.3;
				}`;
			if (look.bridge)
				move += `
				vec2 here = (modelMatrix * vec4(position, 1.0)).xz;
				float weight = 0.0;
				for (int i = 0; i < ${loads.spots.length}; i++) {
					vec2 away = here - loads[i].xz;
					weight += exp(-dot(away, away) / 1.6);
				}
				transformed.y -= min(weight, 1.6) * ${DIP.toFixed(2)} * give;`;
			if (look.clear) move += `\nplace = position;`;
			// Swells run down with the water.
			if (look.fall)
				move += `
				flow = normal;
				float fallen = ${LONGEST.toFixed(1)} * normal.y / length(normal.xz);
				transformed.xz += normalize(normal.xz) * sin(fallen * 5.0 - time * 8.5) * 0.05 * clamp(fallen, 0.0, 2.0);`;
			shader.vertexShader = shader.vertexShader
				.replace(
					'#include <common>',
					`#include <common>
					uniform float grown;
					uniform float time;
					uniform float wind;
					uniform vec3 loads[${loads.spots.length}];
					uniform vec3 lamps[${lamps.length}];
					${look.bridge ? 'attribute float give;' : ''}
					${shared}`
				)
				.replace('#include <begin_vertex>', `#include <begin_vertex>\n${move}`);
			if (look.lamp === 'own')
				shader.vertexShader = shader.vertexShader.replace(
					'#include <project_vertex>',
					`#include <project_vertex>
					toLamp = mat3(viewMatrix) * (vec3(${LAMP.toArray().join(', ')}) - transformed);`
				);
			if (look.lamp === 'nearest')
				shader.vertexShader = shader.vertexShader.replace(
					'#include <project_vertex>',
					`#include <project_vertex>
					{
						vec4 at = vec4(transformed, 1.0);
						#ifdef USE_INSTANCING
							at = instanceMatrix * at;
							// All of a shape has to pick the same lamp.
							vec3 middle = (modelMatrix * instanceMatrix[3]).xyz;
						#endif
						at = modelMatrix * at;
						#ifndef USE_INSTANCING
							vec3 middle = at.xyz;
						#endif
						vec3 lamp = lamps[0];
						for (int i = 1; i < ${lamps.length}; i++)
							if (distance(lamps[i], middle) < distance(lamp, middle)) lamp = lamps[i];
						toLamp = mat3(viewMatrix) * (lamp - at.xyz);
						// Out before the middle of a bridge, where one lamp hands over to the other
						${look.bridge ? 'reach = smoothstep(0.0, 4.0, 11.0 - distance(lamp, at.xyz));' : ''}
					}`
				);
			let fragment = shader.fragmentShader.replace(
				'#include <common>',
				`#include <common>
				uniform float hue;
				uniform float time;
				uniform vec2 towards;
				uniform vec3 lampLight;
				${shared}`
			);
			// Turns only the blues and greens around the colour wheel, so wood, fruit and lamps keep their warmth.
			if (look.hue)
				fragment = fragment.replace(
					'#include <color_fragment>',
					`#include <color_fragment>
					{
						vec3 c = diffuseColor.rgb;
						vec3 k = vec3(0.57735);
						// Leaves go only a little way towards yellow, or the jungle would look dried up.
						float turn = hue * mix(hue < 0.0 ? 0.25 : 1.0, 1.0, smoothstep(0.4, 1.0, c.b / max(c.g, 0.001)));
						vec3 t = c * cos(turn) + cross(k, c) * sin(turn) + k * dot(k, c) * (1.0 - cos(turn));
						diffuseColor.rgb = mix(c, max(t, 0.0), smoothstep(0.0, 0.04, max(c.g, c.b) - c.r));
					}`
				);
			// Streaks of foam, each on its own strand. They get longer and faster on the way down, because
			// they are spaced by how long the water has fallen and not by how far.
			if (look.fall)
				fragment = fragment.replace(
					'#include <color_fragment>',
					`#include <color_fragment>
					float fallen = ${LONGEST.toFixed(1)} * flow.y / length(flow.xz);
					vec2 side = normalize(flow.xz);
					float strand = (side.x - side.y) * 4.5;
					float own = fract(sin(floor(strand) * 12.9898) * 43758.5453);
					{
						float run = fract(fallen * 0.9 - time * 1.53 + own);
						float foam = smoothstep(0.0, 0.1, (run - 0.4) * 0.85 - abs(fract(strand) - 0.5)) *
							(1.0 - smoothstep(0.93, 0.98, run));
						float swell = smoothstep(0.2, 1.0, sin(fallen * 5.0 - time * 8.5)) * 0.35;
						diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.92, 0.97), max(foam, swell));
					}`
				);
			// The same sum as a point light in three.js that reaches 12 far.
			if (look.lamp)
				fragment = fragment.replace(
					'#include <lights_fragment_begin>',
					`#include <lights_fragment_begin>
					{
						float far = length(toLamp);
						float fade = clamp(1.0 - pow4(far / 12.0), 0.0, 1.0);
						reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor) * lampLight *
							saturate(dot(geometryNormal, toLamp / far)) * fade * fade / max(pow(far, 1.5), 0.01)${look.bridge ? ' * reach' : ''};
					}`
				);
			// Treetops turn see-through when they come between you and a room, so every side has a view.
			if (look.clear)
				fragment = fragment.replace(
					'#include <opaque_fragment>',
					`#include <opaque_fragment>
					float near = smoothstep(0.55, 0.8, dot(normalize(place.xz), towards));
					gl_FragColor.a = 1.0 - 0.78 * near * smoothstep(${CLEAR.y.toFixed(1)}, 2.2, place.y) *
						step(${CLEAR.out.toFixed(1)}, max(abs(place.x) - 0.8, abs(place.z)));`
				);
			if (look.fall)
				fragment = fragment.replace(
					'#include <opaque_fragment>',
					`#include <opaque_fragment>
					gl_FragColor.a = 1.0 - smoothstep(0.58, 0.95, fallen / ${LONGEST.toFixed(1)} + (own - 0.5) * 0.1);`
				);
			shader.fragmentShader = fragment;
		};
		return material;
	};
	const lit = (look: Look) => dress(new MeshLambertMaterial({ vertexColors: true }), look);
	const bright = (look: Look) => dress(new MeshBasicMaterial({ vertexColors: true }), look);

	const treetops = lit({ lamp: 'own', hue: true, grow: true, sway: true, clear: true });
	const water = bright({ hue: true, fall: true });
	treetops.transparent = water.transparent = true;
	return {
		uniforms,
		land: lit({ lamp: 'own', hue: true, grow: true, sway: true }),
		treetops,
		room: lit({ lamp: 'own', grow: true, sway: true }),
		glow: bright({ grow: true }),
		water,
		planks: lit({ lamp: 'nearest', bridge: true }),
		strays: lit({ hue: true, sway: true }),
		balloon: lit({}),
		/** For animals, whose colours come with each shape. */
		fur: dress(new MeshLambertMaterial(), { lamp: 'nearest' })
	};
}
