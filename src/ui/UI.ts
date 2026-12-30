import { icons } from '../game/icons'
import type { Control, Input } from '../game/Input'
import { BILLS, SHIFTS } from '../game/Shift'
import type { Shift } from '../game/Shift'
import { loadBest, loadSteering, saveSteering } from '../game/Storage'
import type { Best, Steering } from '../game/Storage'
import { CAPACITY } from '../game/Vehicle'
import { EGGS, LEAVES } from '../models'
import type { Bill } from '../world/Park'
import { LOGO } from './logo'

export const clockTime = (s: number) => { const t = Math.floor(s * 10 + 1e-6); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}` }
const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`
export const billed = (b: Bill) => `${BILLS[b].why}: −${pounds(BILLS[b].cost)}`
/** ?unlock opens every shift. Never saved. */
export const unlocked = (i: number) => i === 0 || new URLSearchParams(globalThis.location?.search).has('unlock') || !!loadBest(SHIFTS[i - 1].id)
const BREAKS: Record<string, string> = { opening: 'Tea break', salad: 'Lunch break', breakdown: 'Hold very still', hours: 'Night, night', ice: 'Cocoa break' }
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
export interface Actions { start(i: number): void; resume(): void; restart(): void; menu(): void; pause(): void; mute(): void; preview(i: number): void }

const starRow = (stars: boolean[]) => `<span class="stars" aria-label="${stars.filter(Boolean).length} of 3 stars">${stars.map(s => `<i class="${s ? 'on' : ''}">${icons.star}</i>`).join('')}</span>`
const pad = (control: Control, label: string, icon: string, text = '') => `<button class="pad ${control}" data-control="${control}" aria-label="${label}">${icon}${text && `<span>${text}</span>`}</button>`

export class UI {
  readonly root = document.createElement('div')
  private $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!
  private clock = ''
  private load = ''
  private noise = ''
  private toastTimer = 0
  private steering: Steering = loadSteering()

  private actions: Actions
  constructor(parent: HTMLElement, input: Input, actions: Actions) {
    this.actions = actions
    this.root.className = 'ui'
    this.root.innerHTML = `
      <section class="title" aria-label="Title screen">
        <div class="lockup">${LOGO}</div>
        <div class="levels"></div>
        <p class="keys"><span><kbd>← → ↑ ↓</kbd> or <kbd>WASD</kbd> Drive</span><span><kbd>Space</kbd> Handbrake</span><span><kbd>H</kbd> Horn. Go easy</span><span><kbd>L</kbd> Lights</span><span><kbd>R</kbd> Reset</span></p>
      </section>
      <section class="hud" aria-label="Shift">
        <div class="card load"><div class="slots">${'<i></i>'.repeat(CAPACITY)}</div><i class="jeep">${icons.jeep}</i><span class="round"></span></div>
        <div class="card time"><b>0:00.0</b><span class="bill"></span></div>
        <div class="card noise" role="meter" aria-label="Noise" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span>Zzz</span><div><i></i></div></div>
        <div class="distance"></div>
        <div class="toast" role="status" aria-live="polite"></div>
      </section>
      <nav class="tools" aria-label="Game controls"><button class="mute"></button><button class="pause" aria-label="Pause">${icons.pause}</button></nav>
      <div class="touch-controls">
        <div class="steer">${pad('left', 'Steer left', icons.left)}${pad('right', 'Steer right', icons.right)}</div>
        <div class="stick" aria-label="Thumbstick: push the way you want to go"><i></i></div>
        <div class="pedals">${pad('handbrake', 'Handbrake', icons.handbrake)}${pad('brake', 'Brake and reverse', icons.down, 'Brake')}${pad('throttle', 'Drive', icons.up, 'Drive')}</div>
        ${pad('horn', 'Horn', icons.horn, 'Honk')}
        ${pad('reset', 'Reset the truck', icons.reset)}
      </div>
      <section class="sheet paused" aria-label="Paused" hidden><div>
        <h2></h2>
        <button class="big resume">${icons.play} Carry on</button>
        <button class="big plain restart">${icons.reset} Restart shift</button>
        <fieldset class="steering"><legend>Steering</legend>${(['buttons', 'stick'] as const).map(s => `<label><input type="radio" name="steering" value="${s}"><span>${s === 'stick' ? 'Thumbstick' : 'Buttons'}</span></label>`).join('')}</fieldset>
        <button class="link menu">Clock off</button>
      </div></section>
      <section class="sheet results" aria-label="Results" hidden><div>
        <h2></h2>
        <ol class="won"></ol>
        <dl></dl>
        <button class="big next"></button>
        <button class="big plain restart">${icons.reset} Work it again</button>
        <button class="link menu">Clock off</button>
      </div></section>`
    parent.append(this.root)
    this.root.querySelectorAll<HTMLElement>('[data-control]').forEach(el => input.bind(el, el.dataset.control as Control))
    input.bindStick(this.$('.stick'))
    const on = (s: string, f: () => void) => this.root.querySelectorAll(s).forEach(el => el.addEventListener('click', f))
    on('.resume', actions.resume); on('.restart', actions.restart); on('.menu', actions.menu); on('.pause', actions.pause); on('.mute', actions.mute)
    this.root.querySelectorAll<HTMLInputElement>('[name=steering]').forEach(el => { el.checked = el.value === this.steering; el.addEventListener('change', () => { this.steering = el.value as Steering; saveSteering(this.steering); this.applySteering() }) })
    this.applySteering()
    const touch = () => document.body.classList.add('touch')
    if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1') touch()
    addEventListener('touchstart', touch, { once: true, passive: true })
    this.root.addEventListener('contextmenu', e => e.preventDefault())
  }
  private applySteering() { document.body.classList.toggle('sticks', this.steering === 'stick') }

  private screen(name: 'title' | 'playing' | 'paused' | 'results') {
    document.body.dataset.screen = name
    this.$('.paused').hidden = name !== 'paused'; this.$('.results').hidden = name !== 'results'
    this.$('.title').inert = name !== 'title'
  }
  title() {
    this.screen('title')
    const list = this.$('.levels')
    list.innerHTML = SHIFTS.map((s, i) => {
      const best = loadBest(s.id), free = unlocked(i)
      return `<button class="level ${s.id}" ${free ? '' : 'disabled'}><b>${s.name}</b><small>${free ? best ? `best ${clockTime(best.time)}` : `beat ${clockTime(s.par)}` : `Finish ${SHIFTS[i - 1].name} first`}</small>${free ? starRow(best?.stars ?? [false, false, false]) : `<span class="lock">${icons.lock}</span>`}</button>`
    }).join('')
    list.querySelectorAll('button').forEach((el, i) => {
      el.addEventListener('click', () => this.actions.start(i))
      if (!el.disabled) for (const type of ['pointerenter', 'focus']) el.addEventListener(type, () => this.actions.preview(i))
    })
  }
  play(shift: Shift) { this.load = ''; this.update(shift, shift.onboard, null); this.screen('playing'); this.toast(''); if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }
  pause() { this.$('.paused h2').textContent = BREAKS[document.body.dataset.mood ?? ''] ?? 'Tea break'; this.screen('paused'); this.$('.resume').focus({ preventScroll: true }) }
  results(index: number, shift: Shift, stars: boolean[], best: Best, record: boolean, onStar: (i: number) => void) {
    this.screen('results')
    const def = shift.def, next = index + 1 < SHIFTS.length, el = this.$('.results')
    el.querySelector('h2')!.textContent = stars.every(Boolean) && !shift.owed ? 'Not a peep!' : shift.hits.rex ? 'Mostly intact!' : 'Job done!'
    el.querySelector('.won')!.innerHTML = ['Shift worked', `Under ${clockTime(def.par)}`, 'She never woke'].map((t, i) => `<li class="${stars[i] ? 'on' : ''}" style="--i:${i}"><i>${icons.star}</i>${t}</li>`).join('')
    el.querySelector('dl')!.innerHTML = [
      ['Time', `${clockTime(shift.time)}${record ? ' <mark>New best</mark>' : ''}`], ...(record || best.time === shift.time ? [] : [['Best', clockTime(best.time)]]), ['Dropped or broken loose', shift.lost], ['Times you woke her', shift.woken],
      ...(Object.keys(BILLS) as Bill[]).filter(b => shift.hits[b]).map(b => [BILLS[b].why, `${shift.hits[b]} hit${shift.hits[b] > 1 ? 's' : ''} · ${pounds(shift.hits[b] * BILLS[b].cost)}`]),
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    const button = el.querySelector<HTMLButtonElement>('.next')!
    button.hidden = !next
    button.innerHTML = next ? `${icons.play} ${SHIFTS[index + 1].name}` : ''
    button.onclick = () => this.actions.start(index + 1)
    stars.forEach((s, i) => { if (s) setTimeout(() => { if (document.body.dataset.screen === 'results') onStar(i) }, 350 + i * 260) })
    el.querySelector<HTMLElement>(next ? '.next' : '.restart')!.focus({ preventScroll: true })
  }
  muted(on: boolean) { const b = this.$('.mute'); b.innerHTML = on ? icons.muted : icons.sound; b.setAttribute('aria-label', on ? 'Unmute' : 'Mute') }
  toast(text: string, warn = false) {
    const el = this.$('.toast')
    clearTimeout(this.toastTimer)
    el.className = 'toast'; void el.offsetWidth
    el.textContent = text; if (!text) return
    el.classList.add('show'); el.classList.toggle('warn', warn)
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), 2600)
  }
  /** Called every frame; only touches the page when something has changed. */
  update(shift: Shift, shown: number, label: { x: number; y: number; metres: number } | null) {
    const time = clockTime(shift.time)
    if (time !== this.clock) this.$('.time b').textContent = this.clock = time
    // What is on board, in its own colours.
    const { kind, stack, job, def, towing } = shift, load = `${kind}${job}${towing}${shown}${stack.map(i => i.kind[0] + i.look).join()}`
    if (load !== this.load) {
      this.load = load
      const card = this.$('.load'), tow = kind === 'tour'
      card.classList.toggle('tow', tow); card.classList.toggle('towing', towing); card.classList.toggle('full', shown === CAPACITY)
      card.querySelectorAll<HTMLElement>('.slots i').forEach((el, i) => {
        const item = i < shown ? stack[i] : undefined, egg = (item?.kind ?? (kind === 'eggs' ? 'egg' : 'lettuce')) === 'egg'
        el.innerHTML = egg ? icons.egg : icons.lettuce
        el.classList.toggle('on', !!item)
        el.style.setProperty('--c', item ? hex(egg ? EGGS[item.look][0] : LEAVES[item.look]) : '#8f949c'); el.style.setProperty('--spot', item && egg ? hex(EGGS[item.look][1]) : '#5b5e68')
      })
      this.$('.round').textContent = def.jobs.length > 1 ? `Job ${Math.min(job + 1, def.jobs.length)}/${def.jobs.length}` : ''
    }
    this.root.classList.toggle('herd', !!shift.ahead)
    // She sleeps through a bit of noise, but not a lot.
    const { rex, noise } = shift, level = Math.round((rex.awake ? 1 : noise) * 100), mood = rex.awake ? rex.state === 'leaving' ? 'Phew' : 'Run!' : noise > 0.6 ? 'Shhh!' : 'Zzz'
    if (`${level}${mood}` !== this.noise) {
      this.noise = `${level}${mood}`
      const el = this.$('.noise')
      el.style.setProperty('--n', `${level}%`); el.setAttribute('aria-valuenow', String(level)); el.querySelector('span')!.textContent = mood
      el.classList.toggle('loud', noise > 0.6 && !rex.awake); el.classList.toggle('awake', rex.awake && rex.state !== 'leaving')
    }
    const bill = [shift.lost && `${shift.lost} lost`, shift.owed && `−${pounds(shift.owed)}`].filter(Boolean).join(' · ')
    if (this.$('.bill').textContent !== bill) this.$('.bill').textContent = bill
    const d = this.$('.distance')
    d.style.opacity = label ? '1' : '0'
    if (label) { d.style.translate = `calc(${label.x}px - 50%) calc(${label.y}px - 50%)`; const m = `${label.metres} m`; if (d.textContent !== m) d.textContent = m }
  }
}
