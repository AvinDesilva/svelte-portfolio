# Avin's islands

A portfolio drawn as two jungle islands in the sky where monkeys do the work. The workshop holds projects and the library holds notes.

```
npm install
npm run dev
npm run build    # type check, then a static site in build/
```

## Where things are

| Where                                | What                                                                                           |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `index.html`                         | All the words: the heading, each project and the library. It reads as a plain page without 3D. |
| `src/main.ts`                        | Panels, addresses such as `#workshop` or `#battle-review`, and the dice button.                |
| `src/gallery.ts`                     | Plays each project's clips and opens its pictures large.                                       |
| `src/town/index.ts`                  | Camera, light, clicks, the rise when the page opens and the drawing loop.                      |
| `src/town/land.ts`                   | Both islands, the rope bridges, stream and jungle, and the paths the walkers take.             |
| `src/town/sky.ts`                    | The sky's gradient and stars, the wind that moves the clouds and the boat, and the birds.      |
| `src/town/signs.ts`                  | The wooden name boards that hang on the cliffs.                                                |
| `src/town/platform.ts`               | The floor and short wall with gaps, shared by both rooms.                                      |
| `src/town/workshop.ts`, `library.ts` | What stands in each room and what its monkeys do.                                              |
| `src/town/people.ts`                 | One monkey, with joints, and the crowd that draws them all together.                           |
| `src/town/pelican.ts`                | The pelican that delivers books to the dock, and the monkey who takes them.                    |
| `src/town/walkers.ts`                | The monkeys that walk in and out and over the bridges.                                         |

The town is drawn with [three.js](https://threejs.org). Every shape is made in code, so there are no model files to
download. Shapes that don't move are merged into a few meshes per island, and all monkeys share a few instanced meshes.
Shadows are drawn once, the loop runs at half speed until something is touched, and a phone that can't keep up gets
fewer pixels. The loop stops while the tab is hidden, and nothing moves by itself when the visitor asks for reduced motion.

## Adding a project

1. Add an `<article id="my-project">` to the workshop in `index.html`, and a link to it in the `.list` above. Its pictures
   and silent MP4 clips go in `.shots`, with a `poster` picture for each clip.
2. Build its bench in `src/town/workshop.ts` and add it to `benches`: where its label
   floats, and the point the camera centres on.
3. Add a `.tag` link with `data-bench="my-project"` to `#stage` in `index.html`.
