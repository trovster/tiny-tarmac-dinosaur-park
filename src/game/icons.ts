import { ArrowDown02Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUp02Icon, HandIcon, Megaphone01Icon, PauseIcon, PlayIcon, RefreshIcon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons'

type Icon = readonly (readonly [string, { readonly [key: string]: string | number }])[]
/** Hugeicons are `[tag, attributes][]` trees: render one to an inline SVG string that inherits `currentColor` and the font size. */
const svg = (icon: Icon) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" aria-hidden="true" focusable="false">${icon
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`

export const icons = {
  pause: svg(PauseIcon), play: svg(PlayIcon), sound: svg(VolumeHighIcon), muted: svg(VolumeMute02Icon), reset: svg(RefreshIcon),
  left: svg(ArrowLeft01Icon), right: svg(ArrowRight01Icon), up: svg(ArrowUp02Icon), down: svg(ArrowDown02Icon), handbrake: svg(HandIcon),
  star: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.5l-5.8 3.1 1.1-6.4-4.7-4.6 6.5-.9z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4" y="10.5" width="16" height="11" rx="2" fill="currentColor"/></svg>',
  horn: svg(Megaphone01Icon),
  // A giant egg, coloured by --c and --spot, a lettuce, coloured by --c, and a tour car.
  egg: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="var(--c)" d="M12 1c4.600 0 8.600 7 8.600 12.700 0 5.300-3.700 9.300-8.600 9.300s-8.600-4-8.600-9.300C3.400 8 7.400 1 12 1z"/><g fill="var(--spot, #2f8f8a)"><circle cx="9" cy="8.600" r="2"/><circle cx="15.300" cy="11.600" r="2.500"/><circle cx="8.300" cy="15.600" r="2.500"/><circle cx="14.600" cy="18.600" r="1.700"/><circle cx="13.300" cy="4.800" r="1.100"/></g></svg>',
  lettuce: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="var(--c)" d="M12 2.200c1.800-1.600 4.500-.7 5.200 1.300 2.300-.1 4 1.900 3.400 4.100 2.100 1.100 2.600 3.700 1 5.400 1 2.200-.4 4.700-2.700 5-.6 2.300-3.200 3.300-5.200 2.100-1 1.900-3.800 2-5 .1-2.200.9-4.700-.5-5-2.800-2.400-.6-3.400-3.300-2-5.300-1.200-2-.2-4.600 2.100-5.200.2-2.300 2.400-3.800 4.600-3 .7-1.500 2.400-2.400 3.600-1.700z"/><path fill="none" stroke="#26272d" stroke-opacity=".42" stroke-width="1.600" stroke-linecap="round" d="M12 19V8.500M12 15l-4-3.500M12 15l4-3.500M12 11 9.300 8M12 11l2.700-3"/></svg>',
  jeep: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M2.500 4.500h11.300l3 5.200 5 1.300c.8.200 1.200.8 1.200 1.500V17h-2.300a3.200 3.200 0 0 0-6.300 0H9.900a3.200 3.200 0 0 0-6.300 0H1v-6.500h1.500zm2 2v4h4v-4zm6 0v4h4l-2.300-4z"/><circle cx="6.750" cy="17.600" r="2.300" fill="currentColor"/><circle cx="17.550" cy="17.600" r="2.300" fill="currentColor"/></svg>',
}
