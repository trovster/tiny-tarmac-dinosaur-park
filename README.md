![Tiny Tarmac: Dinosaur Park, a red truck loaded with giant spotted eggs creeping past the electric fence round a sleeping T. rex](public/assets/img/og-image.jpg)

# Tiny Tarmac: Dinosaur Park

> **Don’t wake the big one.**

[![Play Tiny Tarmac: Dinosaur Park](play-the-game.svg)](https://tiny-tarmac-dinosaur-park.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/dinosaur-park/)

The truck from [Tiny Tarmac](https://games.trovster.com/tiny-tarmac/) has a new job, on an island with very good fences. There are eggs to fetch, mouths to feed and tourists to rescue. In the middle of it all, a T. rex is having a nap.

Follow the arrow: white means something to pick up, yellow means somewhere to take it. Stop in the yellow ring. There are three kinds of job.

- **Eggs.** Five giant ones are in nests around the park. Fetch them one at a time and take all five to the hatchery.
- **Lettuce.** Load five at the greenhouse, then drop one at each hungry dinosaur’s feeding station.
- **Tour cars.** Stop in front of a broken one, with your back to it, to hitch it up. Then tow it to the garage, tourists and all. It cuts the corners behind you, so take them wide.

**Keep the noise down.** Bumps, crashes and your own horn fill the noise meter, more so near the pen. Drive quietly and it empties again. Fill it, and she gets up. On the road you can outrun her, and she can’t get in to the visitor centre. If she catches you, that’s £1,000.

**Toot, once.** Herds of little ones stand in the road and won’t move for a nudge. A tap of the horn sends them running. Leaning on it wakes everybody.

**Mind the mud.** Grass and ferns slow you a bit. Wet mud slows you a lot, which is a bad place to be when she is up.

A hard knock throws off your top egg or lettuce, or breaks the tour car loose, and you have to go back for it. Whatever you flatten goes on the bill: a crate is £5, a sign £40, a photo board £60, a gate £75, a lamppost £250 and a dented tour car £500.

There are three stars a shift: finish it, beat the bot’s time, and never wake her. There are five shifts, and finishing one opens the next.

| Shift | Jobs |
| --- | --- |
| Opening Time | Eggs, first thing in the morning |
| Salad Days | Lettuce, then eggs |
| Breakdown | A tour car, lettuce and another tour car, at sunset |
| After Hours | Eggs, a tour car and lettuce, at night |
| Ice Age | Lettuce, a tour car, eggs and another tour car, in the snow |

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | Pads, bottom left (or a thumbstick, in the pause menu) |
| Drive / brake and reverse | ↑ ↓ or W S | Pedals, bottom right |
| Handbrake | Space | Pedal |
| Horn, to shift the herds | H, or hold the button or the road | The yellow button above the pedals, or hold the screen |
| Lights on or off | L | – |
| Reset to the nearest road | R | Button |
| Pause / mute | P or Escape / M | Buttons |

It plays on iPhones, iPads and desktops, and works offline once it has loaded.

## Development

```bash
npm install
npm run dev          # http://localhost:5173/
npm test             # the park, the truck, the three jobs, the herds, the noise, the T. rex, the traffic and the bot
npm run build
node tests/play.mjs  # the bot works every shift and reports its time
```

`?unlock` opens every shift, `?shift=3` starts one, and `?touch=1` shows the touch controls on a desktop.

Three.js, TypeScript and Vite; every model is built in code. The simulation draws nothing, so the tests replay whole shifts:

- `src/world/Park.ts` is the map, one character for each 10 m tile, with the hedges, fences, gateways, mud, bays, feeding stations, signs, photo boards and crates.
- `src/game/Shift.ts` has the shifts, the rules and the noise meter, `Rex.ts` the big one, `Herd.ts` the little ones, `Tow.ts` the tour cars behind the truck, `Traffic.ts` everyone else, and `Bot.ts` the driver who sets the times to beat and plays behind the title.
- `src/world/Scenery.ts` and `Buildings.ts` draw the park, `Dinos.ts` and `Critters.ts` the dinosaurs, and `src/models.ts` the truck, the traffic and what they carry.

Where the eggs are comes from each shift’s `seed`. After changing a seed or the map, run `node tests/play.mjs` and set the shift’s `par` a little above the bot’s time.

See `docs/artwork.md` to regenerate the icons, logo and launch images (`npm run artwork`).
