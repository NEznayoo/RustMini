import { parseArgs } from 'node:util'
import { randomInt } from 'node:crypto'
import fs from 'node:fs'
import { generate, configure } from './worldGen.js'
export function settings(
  root,
  args = process.argv.slice(2),
  env = process.env,
) {
  const { values: v } = parseArgs({
    args,
    options: {
      seed: { type: 'string' },
      size: { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  if (v.help) {
    console.log(
      'node server.js [--seed 0..4294967295] [--size 200..400]\nБез параметров — world_save.json, случайный сид, размер 200 м.',
    )
    process.exit(0)
  }
  const raw = v.seed ?? env.WORLD_SEED,
    dim = v.size ?? env.WORLD_SIZE
  const size = Number(dim ?? 200)
  if (!Number.isInteger(size) || size < 200 || size > 400)
    throw Error('Размер должен быть целым числом от 200 до 400 м')
  if (raw !== undefined && (!/^\d+$/.test(raw) || Number(raw) > 4294967295))
    throw Error('Сид должен быть целым числом от 0 до 4294967295')
  const seed = raw === undefined ? undefined : Number(raw)
  const file =
    env.SAVE_FILE ||
    root +
      (raw === undefined && dim === undefined
        ? 'world_save.json'
        : 'world_' + (seed ?? 'random') + '_' + size + '.json')
  const saved = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf8'))
    : null
  if (
    saved &&
    ((seed !== undefined && saved.seed !== seed) ||
      (dim !== undefined && (saved.size ?? 200) !== size))
  )
    throw Error(
      'Параметры не совпадают с сохранением. Выбери другой SAVE_FILE.',
    )
  const world = saved ?? generate(seed ?? randomInt(4294967296), size)
  world.size ??= 200
  configure(world.size, world.version)
  return { world, file }
}
