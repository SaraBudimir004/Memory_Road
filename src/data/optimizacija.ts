import { LOKALITETI, lokalitet, type Lokalitet, type Ruta } from './lokaliteti'

export interface Tocka {
  lat: number
  lng: number
  naziv: string
}

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (x: number) => (x * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

const duzina = (start: Tocka, red: Lokalitet[]) =>
  red.reduce((s, l, i) => s + km(i === 0 ? start : red[i - 1], l), 0)

// Najkraći redoslijed obilaska od zadane početne točke (otvorena ruta, bez povratka):
// najprije "najbliži sljedeći", zatim poboljšanje zamjenom dijelova rute (2-opt).
export function optimiziraj(start: Tocka, tocke: Lokalitet[]): Lokalitet[] {
  if (tocke.length < 2) return tocke
  const ostalo = [...tocke]
  const red: Lokalitet[] = []
  let tu: { lat: number; lng: number } = start
  while (ostalo.length) {
    let i = 0
    for (let j = 1; j < ostalo.length; j++) if (km(tu, ostalo[j]) < km(tu, ostalo[i])) i = j
    tu = ostalo[i]
    red.push(...ostalo.splice(i, 1))
  }
  let bolje = true
  while (bolje) {
    bolje = false
    for (let i = 0; i < red.length - 1; i++) {
      for (let j = i + 1; j < red.length; j++) {
        const novi = [...red.slice(0, i), ...red.slice(i, j + 1).reverse(), ...red.slice(j + 1)]
        if (duzina(start, novi) + 1e-9 < duzina(start, red)) {
          red.splice(0, red.length, ...novi)
          bolje = true
        }
      }
    }
  }
  return red
}

export const ukupnoKm = (start: Tocka | null, red: Lokalitet[]) =>
  start ? duzina(start, red) : red.slice(1).reduce((s, l, i) => s + km(red[i], l), 0)

export const udaljenostKm = km

// ---- Izmjene ruta (dodani/uklonjeni lokaliteti), pamte se na ovom uređaju ----
const KLJUC = 'msp.mojeRute'

export function citajIzmjene(): Record<string, number[]> {
  try {
    return JSON.parse(localStorage.getItem(KLJUC) || '{}')
  } catch {
    return {}
  }
}

export function spremiIzmjene(izmjene: Record<string, number[]>) {
  try {
    localStorage.setItem(KLJUC, JSON.stringify(izmjene))
  } catch {
    /* bez spremanja */
  }
}

// Lokaliteti koji se mogu dodati u rutu, poredani po udaljenosti od rute
export function kandidati(ruta: Ruta, odabrani: number[]): { l: Lokalitet; km: number }[] {
  const u = odabrani.length ? odabrani.map(lokalitet) : ruta.lokaliteti.map(lokalitet)
  return LOKALITETI.filter((l) => !odabrani.includes(l.id))
    .map((l) => ({ l, km: Math.min(...u.map((x) => km(x, l))) }))
    .sort((a, b) => a.km - b.km)
}

// Demo početne točke (kad GPS nije dostupan, npr. u dvorani na prezentaciji)
export const DEMO_POCETAK: Record<string, Tocka> = {
  mostar: { lat: 43.3426, lng: 17.8079, naziv: 'Španski trg (demo)' },
  hercegovina: { lat: 43.3438, lng: 17.8078, naziv: 'Mostar, centar (demo)' },
}
