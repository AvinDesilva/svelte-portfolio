# Avin's mind palace

A portfolio drawn as a small jungle island where monkeys do the work. The workshop holds projects and the library holds notes.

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
| `src/town/index.ts`                  | Camera, light, clicks and the drawing loop.                                                    |
| `src/town/land.ts`                   | The island, river, bridge, trees and mountains.                                                |
| `src/town/building.ts`               | Walls and glass roofs, shared by both buildings.                                               |
| `src/town/workshop.ts`, `library.ts` | What is inside each building and what its people do.                                           |
| `src/town/people.ts`                 | One small person, with joints, and the crowd that draws them all together.                     |

The town is drawn with [three.js](https://threejs.org). Every shape is made in code, so there are no model files to
download. Shapes that don't move are merged into one mesh per building, and all people share a few instanced meshes.
Shadows are drawn once, the loop runs at half speed until something is touched, and a phone that can't keep up gets
fewer pixels. The loop stops while the tab is hidden, and nothing moves by itself when the visitor asks for reduced motion.

## Adding a project

1. Add an `<article id="my-project">` to the workshop in `index.html`.
2. Build its bench in `src/town/workshop.ts` and add the bench's position to `benches`.
3. Add a `.tag` link with `data-bench="my-project"` to `#signs` in `index.html`.
