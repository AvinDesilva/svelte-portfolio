// The dice's color pairs: a page background and a decorative accent. `dark` marks the backgrounds that need light text.
const pairs = [
	{ background: '#FF8B8B', accent: '#F9F8E6', dark: false }, // Riviera
	{ background: '#F9F7E8', accent: '#62BFAD', dark: false }, // Swan Dive
	{ background: '#61BFAD', accent: '#FFFFFF', dark: false }, // Radio Silence
	{ background: '#167C80', accent: '#FFFFFF', dark: true }, // Mr Business
	{ background: '#EFE8D8', accent: '#FF4552', dark: false }, // Wes Sanderson
	{ background: '#F3C9DD', accent: '#72AEC5', dark: false }, // Laundry Service
	{ background: '#371722', accent: '#BBAB9B', dark: true }, // Sanctuary
	{ background: '#E57066', accent: '#28292B', dark: false }, // Precious Ego
	{ background: '#3B465C', accent: '#E9E8D4', dark: true } // Dad's Wallet
];

let index = $state(0);

export const theme = {
	get current() {
		return pairs[index];
	},
	/** Picks another pair at random, never the one already showing. */
	roll() {
		index = (index + 1 + Math.floor(Math.random() * (pairs.length - 1))) % pairs.length;
	}
};
