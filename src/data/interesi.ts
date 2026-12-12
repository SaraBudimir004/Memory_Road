import { LOKALITETI, lokalitet, type Lokalitet, type Ruta } from './lokaliteti'
import { udaljenostKm } from './optimizacija'

export type Interes = 'povijest' | 'priroda' | 'umjetnost' | 'sakralno' | 'zanati'

export const INTERESI: { id: Interes; naziv: string; ikona: string }[] = [
  { id: 'povijest', naziv: 'Povijest', ikona: '🏛️' },
  { id: 'priroda', naziv: 'Priroda', ikona: '🌿' },
  { id: 'umjetnost', naziv: 'Umjetnost i arhitektura', ikona: '🎨' },
  { id: 'sakralno', naziv: 'Sakralna baština', ikona: '🕌' },
  { id: 'zanati', naziv: 'Zanati i okusi', ikona: '🛍️' },
]

// Kategorije svakog lokaliteta (prvi = glavna)
export const KATEGORIJE: Record<number, Interes[]> = {
  1: ['povijest', 'umjetnost'],
  2: ['sakralno', 'umjetnost'],
  3: ['zanati', 'povijest'],
  4: ['povijest', 'umjetnost'],
  5: ['umjetnost', 'povijest'],
  6: ['umjetnost', 'povijest'],
  7: ['sakralno', 'priroda', 'zanati'],
  8: ['povijest', 'umjetnost'],
  9: ['povijest', 'umjetnost'],
  10: ['priroda'],
  11: ['umjetnost', 'povijest', 'zanati'],
  12: ['povijest', 'umjetnost'],
  13: ['povijest'],
  14: ['povijest'],
  15: ['priroda'],
  16: ['umjetnost', 'povijest'],
  17: ['sakralno', 'zanati'],
  18: ['sakralno', 'povijest'],
  19: ['priroda'],
  20: ['zanati', 'povijest', 'sakralno'],
}

export const kategorije = (id: number) => KATEGORIJE[id] ?? []
export const ikonaInteresa = (i: Interes) => INTERESI.find((x) => x.id === i)?.ikona ?? ''

// Koliko lokalitet odgovara odabranim interesima (0 = ne odgovara)
export const podudaranje = (id: number, interesi: Interes[]) => kategorije(id).filter((k) => interesi.includes(k)).length

// Područje rute: grad (pješačka ruta) ili regija; "okolica" proširuje pješačku rutu
export function radijusRute(ruta: Ruta, okolica: boolean) {
  return ruta.nacin === 'pjesice' ? (okolica ? 40 : 4) : 70
}

export function sredisteRute(ruta: Ruta) {
  const t = ruta.lokaliteti.map(lokalitet)
  return { lat: t.reduce((s, x) => s + x.lat, 0) / t.length, lng: t.reduce((s, x) => s + x.lng, 0) / t.length }
}

// Lokaliteti u području rute koji odgovaraju interesima (najbolje podudaranje prvo)
export function rutaPoInteresima(ruta: Ruta, interesi: Interes[], okolica: boolean): Lokalitet[] {
  const s = sredisteRute(ruta)
  const r = radijusRute(ruta, okolica)
  return LOKALITETI.filter((l) => podudaranje(l.id, interesi) > 0 && udaljenostKm(s, l) <= r).sort(
    (a, b) => podudaranje(b.id, interesi) - podudaranje(a.id, interesi),
  )
}

const KLJUC = 'msp.interesi'
export function citajInterese(): Interes[] {
  try {
    return JSON.parse(localStorage.getItem(KLJUC) || '[]')
  } catch {
    return []
  }
}
export function spremiInterese(i: Interes[]) {
  try {
    localStorage.setItem(KLJUC, JSON.stringify(i))
  } catch {
    /* bez spremanja */
  }
}
