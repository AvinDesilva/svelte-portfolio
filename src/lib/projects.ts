import battleReview from './assets/battle-review.webp';
import tupCalculator from './assets/tup-calculator.webp';

export interface Project {
	slug: string;
	name: string;
	/** One line, for the card on the home page. */
	summary: string;
	details: string;
	image: string;
	imageAlt: string;
	site: string;
	code: string;
}

export const projects: Project[] = [
	{
		slug: 'battle-review',
		name: 'Battle Review',
		summary: 'Replays your Pokémon TCG Live games and shows which turns had a better play.',
		details:
			'Paste a battle log and it rebuilds the game turn by turn, estimates your Prize cards, and rates each of your turns Best, Good, Inaccuracy or Mistake, like a chess review.',
		image: battleReview,
		imageAlt: 'A turn from the sample game, with the board on the left and its rating on the right',
		site: 'https://rotomreview.app',
		code: 'https://github.com/AvinDesilva/pokemon-ai-agent'
	},
	{
		slug: 'tup-calculator',
		name: 'TUP Calculator',
		summary: 'Works out how many years a growth stock takes to earn back its price.',
		details:
			'Automating my favorite way of evaluating growth stocks: calculating the time until payback.',
		image: tupCalculator,
		imageAlt: 'A sample result of nine years until payback, beside a price chart',
		site: 'https://tupcalculator.org',
		code: 'https://github.com/AvinDesilva/tup-calculator'
	}
];
