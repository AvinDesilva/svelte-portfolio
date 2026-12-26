import '@fontsource-variable/gabarito/wght.css';
import './style.css';
import type { Place } from './town';

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const root = document.documentElement;
const narrow = matchMedia('(max-width: 720px)');
const sections = [...document.querySelectorAll<HTMLElement>('main section')];

/** Reads the address: a room, or one of the projects inside it. */
function whereTo(): { place: Place; item: HTMLElement | null } {
	const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
	const section = target?.closest<HTMLElement>('main section');
	return {
		place: (section?.id as Place) ?? 'town',
		item: section && target !== section ? target : null
	};
}

async function open() {
	const probe = document.createElement('canvas').getContext('webgl2');
	// Without 3D graphics the page stays as it is: a heading and both lists.
	if (!probe) return;
	probe.getExtension('WEBGL_lose_context')?.loseContext();

	const { createTown } = await import('./town');
	root.classList.add('live');

	const town = createTown({
		canvas: $<HTMLCanvasElement>('#town'),
		stage: $('#stage'),
		corner: $('#dice'),
		heading: $('header'),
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
		onPick(what) {
			location.hash = what;
		},
		onHover(what) {
			for (const s of document.querySelectorAll<HTMLElement>('.sign'))
				s.classList.toggle('near', s.dataset.place === what);
		}
	});

	for (const sign of document.querySelectorAll<HTMLElement>('.sign')) {
		const name = sign.dataset.place as 'workshop' | 'library';
		town.sign(sign, name);
		sign.addEventListener('pointerenter', () => town.hover(name));
		sign.addEventListener('pointerleave', () => town.hover(null));
	}
	for (const tag of document.querySelectorAll<HTMLElement>('.tag'))
		town.label(tag, town.benches[tag.dataset.bench!]);

	function rollDice() {
		const mood = town.roll();
		root.style.setProperty('--sky', mood.sky);
		$<HTMLMetaElement>('meta[name=theme-color]').content = mood.sky;
		$('#mood').textContent = mood.name;
	}
	$('#dice').addEventListener('click', rollDice);

	let first = true;
	function route() {
		const { place, item } = whereTo();
		root.dataset.place = place;
		for (const s of sections) s.classList.toggle('open', s.id === place);
		town.go(place);
		window.scrollTo(0, 0);
		const section = sections.find((s) => s.id === place);
		if (section && item) section.scrollTo({ top: item.offsetTop - 16 });
		else section?.scrollTo({ top: 0 });
		if (!first) section?.focus({ preventScroll: true });
		first = false;
	}
	addEventListener('hashchange', route);
	addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && root.dataset.place !== 'town') location.hash = 'town-square';
		if (e.key === 'ArrowLeft') town.spin(-0.35);
		if (e.key === 'ArrowRight') town.spin(0.35);
	});
	route();
	// From here on panels may slide. Before this they would slide out of view as the page opens.
	requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('settled')));
	Object.assign(window, { mindPalace: town });
}

open();
