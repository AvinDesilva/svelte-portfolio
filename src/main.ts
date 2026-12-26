import '@fontsource-variable/gabarito/wght.css';
import './style.css';
import { gallery } from './gallery';
import { steer } from './steer';

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const root = document.documentElement;
const narrow = matchMedia('(max-width: 720px)');
const doors = [...document.querySelectorAll<HTMLAnchorElement>('header nav a')];
const sections = [...document.querySelectorAll<HTMLElement>('main section')];

/** Reads the address: a room, or one of the projects inside it. */
function whereTo(): { place: string; item: HTMLElement | null } {
	const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
	const section = target?.closest<HTMLElement>('main section');
	return {
		place: section?.id ?? 'town',
		item: section && target !== section ? target : null
	};
}

/** Set once the islands can be drawn. They rest while a picture covers them. */
let rest = (_: boolean) => {};

async function open() {
	const probe = document.createElement('canvas').getContext('webgl2');
	// Without 3D graphics the page stays as it is: a heading, both lists and every project.
	if (!probe) return root.classList.remove('opening');
	probe.getExtension('WEBGL_lose_context')?.loseContext();

	const { createTown } = await import('./town');
	root.classList.add('live');

	const town = await createTown({
		canvas: $<HTMLCanvasElement>('#town'),
		stage: $('#stage'),
		corner: $('#dice'),
		calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
		insets() {
			const panel = sections.find((s) => s.classList.contains('open'));
			if (narrow.matches)
				return panel
					? { top: 40, right: 8, bottom: panel.offsetHeight + 8, left: 8 }
					: { top: 116, right: 0, bottom: 28, left: 0 };
			return panel
				? { top: 70, right: panel.offsetWidth + 16, bottom: 40, left: 16 }
				: { top: 16, right: 16, bottom: 8, left: 16 };
		},
		onRisen() {
			root.classList.add('risen');
		},
		onFlat(flat) {
			$('#flat').textContent = flat ? 'Tilted' : 'Flat';
			$('#flat').title = flat ? 'Tilted view' : 'Flat view';
		},
		onPick(what) {
			location.hash = what;
		},
		onHover(what) {
			for (const a of doors) a.classList.toggle('near', a.hash === `#${what}`);
		}
	});

	for (const a of doors) {
		a.addEventListener('pointerenter', () => town.hover(a.hash.slice(1)));
		a.addEventListener('pointerleave', () => town.hover(null));
	}
	for (const tag of document.querySelectorAll<HTMLElement>('.tag'))
		town.label(tag, tag.dataset.bench!);
	const panels = new ResizeObserver(() => town.refit());
	for (const s of sections) panels.observe(s);

	function rollDice() {
		const mood = town.roll();
		root.style.setProperty('--sky', mood.sky);
		$<HTMLMetaElement>('meta[name=theme-color]').content = mood.sky;
		$('#mood').textContent = mood.name;
	}
	$('#dice').addEventListener('click', rollDice);

	steer(town);

	let first = true;
	let before: HTMLElement | null = null;
	function route() {
		const { place, item } = whereTo();
		root.dataset.place = place;
		root.classList.toggle('inside', place !== 'town');
		// Only the labels of this island show.
		for (const tag of document.querySelectorAll<HTMLElement>('.tag'))
			tag.classList.toggle(
				'here',
				!!document.getElementById(tag.dataset.bench!)?.closest(`#${place}`)
			);
		root.classList.toggle('close-up', !!item);
		for (const s of sections) {
			s.classList.toggle('open', s.id === place);
			for (const a of s.querySelectorAll('article')) a.classList.toggle('shown', a === item);
		}
		town.go(place, item?.id);
		window.scrollTo(0, 0);
		const section = sections.find((s) => s.id === place);
		section?.scrollTo({ top: 0 });
		// Back in the list, the keyboard goes on from the item that was open.
		const from = before && section?.querySelector<HTMLElement>(`.list a[href="#${before.id}"]`);
		if (!first) (item ?? from ?? section)?.focus({ preventScroll: true });
		before = item;
		first = false;
	}
	addEventListener('hashchange', route);
	rest = town.rest;
	addEventListener('keydown', (e) => {
		if (document.querySelector('dialog[open]')) return;
		if (e.key === 'Escape') {
			const { place, item } = whereTo();
			if (place !== 'town') location.hash = item ? place : 'town-square';
		}
		if (e.key === 'ArrowLeft') town.spin(-0.35);
		if (e.key === 'ArrowRight') town.spin(0.35);
	});
	route();
	// From here on panels may slide. Before this they would slide out of view as the page opens.
	requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('settled')));
	Object.assign(window, { mindPalace: town });
}

gallery((covered) => rest(covered));
open().catch((e) => {
	root.classList.remove('opening');
	throw e;
});
