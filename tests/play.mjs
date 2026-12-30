// Lets the bot play whole shifts and prints how it got on: node tests/play.mjs
import { modules } from './harness.mjs'
const { server, result: [{ Shift, SHIFTS }, { Bot }] } = await modules(['game/Shift', 'game/Bot'])
const DT = 1 / 120
const only = process.argv.slice(2).map(Number)
for (const base of SHIFTS.filter((_, i) => !only.length || only.includes(i + 1))) for (const def of [base, { ...base, traffic: 0, herds: 0 }]) {
  const shift = new Shift(def), bot = new Bot(shift)
  let roll = 0, bumps = 0, honks = 0, herds = 0, wait = 0, noise = 0
  const jobs = [], hits = []
  while (!shift.done && shift.time < 1500) {
    shift.step(DT, bot.input(DT)); roll = Math.max(roll, Math.abs(shift.vehicle.lean)); noise = Math.max(noise, shift.noise)
    for (const e of shift.events.splice(0)) { if (e.type === 'bump' && e.power > 1.5) bumps++; if (e.type === 'honk') honks++; if (e.type === 'bill') hits.push(`${e.bill} ${e.at.x.toFixed(1)},${e.at.z.toFixed(1)}`); if (e.type === 'scatter') herds++; if (e.type === 'job' || e.type === 'done') jobs.push(`${def.jobs[jobs.length]} @${shift.time.toFixed(0)}`) }
    wait = Math.max(wait, ...shift.traffic.movers.map(m => m.blocked))
  }
  console.log(def.name.padEnd(12), `traffic ${def.traffic}`, shift.done ? 'done' : `STUCK at ${shift.vehicle.position.x.toFixed(0)},${shift.vehicle.position.z.toFixed(0)} for ${shift.target.kind} ${shift.target.x},${shift.target.z}`, `${shift.time.toFixed(1)}s`, `(${jobs.join(', ')})`, `lost ${shift.lost}`, `owed £${shift.owed} ${hits.join('; ')}`, `loudest ${noise.toFixed(2)}`, `woken ${shift.woken}`, `bumps ${bumps}`, `honks ${honks}`, `herds scattered ${herds}`, `lean ${(roll * 57.3).toFixed(1)}°`, `longest traffic wait ${wait.toFixed(0)}s`)
}
await server.close()
