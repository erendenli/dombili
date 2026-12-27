// İki video vardır: "ornek" depoya girer, "gercek" yalnızca bu bilgisayarda (data/private/video) kalır.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
export const tur = process.argv.includes('--gercek') ? 'gercek' : 'ornek'
export const klasor = tur === 'gercek' ? resolve(import.meta.dirname, '../data/private/video') : import.meta.dirname
export const varlik = klasor + '/assets/'
mkdirSync(varlik, { recursive: true })
