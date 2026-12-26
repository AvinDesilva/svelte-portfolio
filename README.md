# Avin's islands

A portfolio drawn as two jungle islands in the sky where monkeys do the work. The workshop holds projects and the library holds notes.

```
npm install
npm run dev
npm run build    # type check, then a static site in build/
npm run budget   # weigh the islands and animals
npm run trial    # let every monkey try every spot, and play two hours of island life
```

## Where things are

| Where                                                                      | What                                                                                                                                                                     |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `index.html`                                                               | All the words: the heading, each project and the library. It reads as a plain page without 3D.                                                                           |
| `src/main.ts`                                                              | Panels, addresses such as `#workshop` or `#battle-review`, and the dice button.                                                                                          |
| `src/steer.ts`                                                             | The hand, which makes a drag pull the islands along, and the button that opens the see-through ones, which move, turn, zoom and recenter the islands, and the flat view. |
| `src/gallery.ts`                                                           | Plays each project's clips and opens its pictures large.                                                                                                                 |
| `src/town/islands/`                                                        | One file for each island, and the list of all of them in `index.ts`.                                                                                                     |
| `src/town/map.ts`                                                          | Where the islands, bridges and shared walking rounds are.                                                                                                                |
| `src/town/crowd.ts`                                                        | Draws all animals together. `Creature` is what every animal is built on.                                                                                                 |
| `src/town/banana.ts`                                                       | The shape of a banana, for animals (`who.banana`) and for the islands (`b.banana`).                                                                                      |
| `src/town/clothes.ts`                                                      | Shirts, sleeves and dungarees, each following the shape of the chest.                                                                                                    |
| `src/town/hats.ts`                                                         | The baseball cap and the hard hat.                                                                                                                                       |
| `src/town/props.ts`                                                        | Bigger things that animals hold: the toolbox and the watering can.                                                                                                       |
| `src/town/ease.ts`                                                         | Soft starts and stops (`smooth`, `spell`). Use them wherever an animal changes what it does.                                                                             |
| `src/town/monkey.ts`, `pelican.ts`                                         | The animals. `rider.ts` is the macaw in the corner with its own small picture.                                                                                           |
| `src/town/face.ts`                                                         | Models the monkey's face as one smooth skin, and finds the spot on it for eyes and mouth.                                                                                |
| `src/town/spots.ts`                                                        | Places where any monkey can do a job: the job, its tool, how it holds its tail, and the trails between them.                                                             |
| `src/town/life.ts`                                                         | What the monkeys of an island decide by themselves: where to go, when, and on which way they meet nobody.                                                                |
| `src/town/talk.ts`                                                         | How two monkeys talk with gestures, or give each other something: who does what, and when.                                                                               |
| `src/town/items.ts`                                                        | Books and bananas that monkeys take along, hand over, put back or eat.                                                                                                   |
| `src/town/walkers.ts`                                                      | Sends monkeys around their rounds, with stops to look at things. Where they are depends only on the time.                                                                |
| `src/town/gait.ts`                                                         | Turns the time a monkey has walked into how far it got, and back.                                                                                                        |
| `src/town/index.ts`                                                        | Puts it all together: light, clicks, the rise when the page opens and the drawing loop.                                                                                  |
| `src/town/controls.ts`                                                     | Turning, tilting and zooming by touch, mouse and wheel.                                                                                                                  |
| `src/town/looks.ts`, `moods.ts`                                            | The materials that everything shares, and the colours the dice switch between.                                                                                           |
| `src/town/kit.ts`                                                          | `Batch`, which merges many small shapes into one mesh, and the palette.                                                                                                  |
| `src/town/land.ts`, `plants.ts`, `furniture.ts`, `platform.ts`, `signs.ts` | Parts to build an island from.                                                                                                                                           |
| `src/town/sky.ts`                                                          | The gradient, stars, curling clouds and birds, and the wind that moves clouds and boat.                                                                                  |
| `src/town/water.ts`                                                        | Falling water: the shape of a stream, and the drops and foam around it.                                                                                                  |

## What keeps it fast

The islands are drawn with [three.js](https://threejs.org). Every shape is made in code, so there are no model files to
download.

- **Nothing on an island is its own mesh.** Whatever stands still goes into one of the four batches in `Parts`, so an
  island costs about six draws however full it is.
- **Animals cost no draws.** They are joints with shapes from `crowd.ts` hung on them, and each kind of shape is drawn
  once for all animals. Fireflies, smoke and light on the water are drawn the same way.
- **What you can't see doesn't move.** An island's animals stop while it is off screen.
- **One lamp per island, one per pixel.** Use `pools` for more lamplight. Never add a light from three.js: every pixel
  on every island would pay for it.
- **No new materials.** Take one from `looks.ts`. Each new one is another shader to prepare while the page opens.
- **Clouds are drawn small.** They are soft, so they are worked out for one pixel in nine and stretched.
- **Nothing is made anew on each frame.** Work things out once, outside the function that moves an animal.

Shadows are drawn once and kept. The loop runs at half speed until something is touched, stops while the tab is hidden
or a picture covers the islands, and draws fewer pixels on a phone that can't keep up. Islands are built one at a time,
so the page still answers while it opens. Nothing moves by itself when the visitor asks for reduced motion.

`npm run budget` weighs every island and animal, and fails when one is too heavy. GitHub runs it on every pull request.

## Adding an island

1. Give it a place in `places` in `src/town/map.ts`, about 22 from its neighbours, and a bridge in `bridges`. To send
   the shared walkers there, lead `rounds` over the bridge.
2. Copy `src/town/islands/workshop.ts`, change what is on it, and add it to the list in `src/town/islands/index.ts`.
   Widen `overview`, `upright`, `tall` and `level` there until all islands fit, and give it a height in `share` in
   `src/town/map.ts`: on a tall phone the islands float at different heights (`STAGGER` in `src/town/index.ts`).
3. Add a `<section>` with the same id to `<main>` in `index.html`, and a link to it in the `<nav>`.
4. Run `npm run budget`.

Signs, clicks, camera, lamp, shadows, fireflies and the rise from the clouds follow by themselves.

## Adding an animal

A monkey is `new Monkey(crew, { fur: '#8c5230', top: ink.red })` in the `furnish` part of its island, moved in the
function that part returns. `stroll` in `walkers.ts` sends it around a round.
`look` opens and shuts its mouth and eyes, and pricks up or lowers its ears. Blinking, twitching and bouncing ears happen by
themselves. `grab` puts a hand on something it holds. `work` takes angles for arms at a bench.

For another kind of animal, make a `Creature`, add joints with `joint` and hang shapes on them with `hang`, as
`pelican.ts` does. Only joints can move. An animal that flies between islands belongs with the `roamers` in
`src/town/index.ts`, and in `scripts/budget.mjs`.

## Adding a plant

Plants are in `src/town/plants.ts`, and are put together from the trunks, leaves and leaf clouds in `src/town/foliage.ts`.
A plant grows into one `Growth` and takes its random numbers from `own(rand)`, so that no two are alike and a change to
one never moves the others. `done` takes how far the wind bends the plant at each height, and `Batch.swaying` moves loose
parts such as fruit along with it. Whatever a monkey sits on or hangs from has to stay still. To let it grow wild, add it to `kinds` in `jungle` in `src/town/land.ts`. Nothing may hang off an island: `keepOn` in
`src/town/roots.ts` moves low plants away from the edge, and `rootedAt` gives a tree near it roots that hug the cliff.

## Adding a project

1. Add an `<article id="my-project">` to the workshop in `index.html`, and a link to it in the `.list` above. Its pictures
   and silent MP4 clips go in `.shots`, with a `poster` picture for each clip. The link gets a small
   picture of its own, 352 by 256, because it loads with the page.
2. Build its bench in `src/town/islands/workshop.ts` and add it to `benches`: where its label floats, and the point the
   camera centres on.
3. Add a `.tag` link with `data-bench="my-project"` to `#stage` in `index.html`.

## Publishing

`.github/workflows/site.yml` checks every pull request, and publishes `main` to GitHub Pages. In the repository's
settings, under Pages, the source has to be "GitHub Actions".
