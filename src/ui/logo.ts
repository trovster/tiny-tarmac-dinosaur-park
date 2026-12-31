/** The truck's load: two giant eggs, and somebody who couldn't wait. */
const EGGS = `
    <path fill="#2f8f8a" d="M88 96q-10-44 4-66q12-24 40-24h26q18 2 18 18t-18 16h-20q-8 22 2 56z"/><path stroke="none" fill="#1f5f68" d="M86 58q8 8 20 6l1 9q-12 3-22-4zM87 78q10 8 24 5l1 9q-14 3-24-4zM100 14q8 6 8 16l-9 3q-1-10-7-13z"/>
    <circle cx="126" cy="20" r="8" fill="#fff" stroke-width="4"/><circle cx="128" cy="20" r="3" stroke="none" fill="#1d1e23"/><path fill="none" stroke-width="4" stroke-linecap="round" d="M144 29h26"/>
    <path fill="#bfe3ea" d="M38 46c20 0 33 24 33 42 0 20-14 30-33 30S5 108 5 88c0-18 13-42 33-42z"/><g stroke="none" fill="#3f7fb8"><circle cx="30" cy="66" r="6"/><circle cx="50" cy="80" r="8"/><circle cx="24" cy="92" r="8"/><circle cx="44" cy="106" r="5"/></g>
    <path fill="#fff3d6" d="M70 74l14 12 14-15 13 15 13-15 13 15 12-11q3 8 3 16 0 27-41 27T67 91q0-9 3-17z"/><g stroke="none" fill="#f0a02e"><circle cx="86" cy="100" r="6"/><circle cx="110" cy="96" r="5"/><circle cx="130" cy="104" r="7"/><circle cx="106" cy="111" r="4"/></g>`
const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
/** The truck seen from the side, about 250 × 175, wheels on y = 175. */
const truck = (load: string) => `
  <g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round">
    ${load}
    <path fill="#df3b30" d="M4 118h148V52q0-12 12-12h38q12 0 18 10l22 40q4 7 4 16v38H4z"/>
    <path fill="#9fd0d8" d="M174 58h24q7 0 10 6l14 26h-48z"/>
    <path fill="#fff" stroke-width="5" d="M234 108h12v16h-12z"/><path fill="none" stroke-width="5" d="M8 131h142"/>
    <circle cx="48" cy="148" r="24" fill="#2f3138"/><circle cx="196" cy="148" r="24" fill="#2f3138"/><circle cx="48" cy="148" r="8" fill="#f3ead6"/><circle cx="196" cy="148" r="8" fill="#f3ead6"/>
  </g>`
/** The app icons: the loaded truck, about 250 × 196, from y = -20: the truck is where Tiny Tarmac's icon has it, and a tall load goes over the top. */
export const ICON = truck(EGGS)
/** The tagline, and again with a narrower outline: the wide one alone leaves see-through specks inside letters like o. */
const outlined = (text: string) => text + text.replace('stroke-width="14"', 'stroke-width="7"')
/** The title lockup: road-sign slabs, the truck, and a plate for the game's name, in the yellow of TINY. All but the truck's load and the words is the same on every Odd Job. */
export const LOGO = `<svg class="logo-art" viewBox="0 -20 1000 620" role="img" aria-label="Tiny Tarmac: Dinosaur Park">
  <g transform="rotate(-3 500 300)">
    <g fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"><path d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/><g transform="translate(560 27)"><path d="M2 40 30-12h70l54 50 50-2 46 66v60H4z"/></g><path d="M196 414h610l-14 102H182z"/></g>
    <path fill="#26272d" d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/>
    <path fill="#34353d" d="M66 372h880l-8 52H18l4-24z"/>
    <g fill="#f3ead6"><path d="M66 387h70l-2 12H64zM186 387h70l-2 12h-70zM306 387h70l-2 12h-70zM426 387h70l-2 12h-70zM546 387h70l-2 12h-70zM666 387h70l-2 12h-70zM786 387h70l-2 12h-70z"/></g>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <text x="58" y="364" font-size="216" fill="#fff" textLength="872" lengthAdjust="spacingAndGlyphs">TARMAC</text>
    </g>
    <g transform="translate(562 26)">${truck(EGGS)}</g>
    <path fill="#ffbe3d" stroke="#26272d" stroke-width="10" stroke-linejoin="round" d="M196 416h610l-14 100H182z"/>
    <text x="494" y="497" text-anchor="middle" ${FONT} font-size="90" fill="#26272d" textLength="546" lengthAdjust="spacingAndGlyphs">DINOSAUR PARK</text>
    ${outlined(`<text x="494" y="578" text-anchor="middle" ${FONT} font-size="44" fill="#fff6e4" stroke="#26272d" stroke-width="14" stroke-linejoin="round" paint-order="stroke">Don’t wake the big one.</text>`)}
  </g></svg>`
