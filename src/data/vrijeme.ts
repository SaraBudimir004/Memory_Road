import type { Lokalitet } from './lokaliteti'

// Okvirno trajanje posjeta (minute) i važnost lokaliteta (3 = obavezno, 1 = ako stignete).
// Koristi se kad korisnik ima ograničeno vrijeme ("imam 3 sata").
export const POSJET: Record<number, { min: number; prioritet: 1 | 2 | 3 }> = {
  1: { min: 40, prioritet: 2 },
  2: { min: 30, prioritet: 2 },
  3: { min: 45, prioritet: 3 },
  4: { min: 30, prioritet: 3 },
  5: { min: 15, prioritet: 1 },
  6: { min: 40, prioritet: 1 },
  7: { min: 75, prioritet: 3 },
  8: { min: 30, prioritet: 2 },
  9: { min: 75, prioritet: 3 },
  10: { min: 120, prioritet: 2 },
  11: { min: 20, prioritet: 2 },
  12: { min: 90, prioritet: 2 },
  13: { min: 45, prioritet: 2 },
  14: { min: 40, prioritet: 1 },
  15: { min: 120, prioritet: 1 },
  16: { min: 20, prioritet: 2 },
  17: { min: 40, prioritet: 2 },
  18: { min: 30, prioritet: 1 },
  19: { min: 90, prioritet: 1 },
  20: { min: 90, prioritet: 3 },
}

export const posjetMin = (id: number) => POSJET[id]?.min ?? 30

export interface Budzet {
  id: string
  naziv: string
  minuta: number | null // null = bez ograničenja
  dana: number
}

export const BUDZETI: Budzet[] = [
  { id: 'sve', naziv: 'Sve', minuta: null, dana: 1 },
  { id: '1h', naziv: '1 h', minuta: 60, dana: 1 },
  { id: '2h', naziv: '2 h', minuta: 120, dana: 1 },
  { id: '3h', naziv: '3 h', minuta: 180, dana: 1 },
  { id: '5h', naziv: '5 h', minuta: 300, dana: 1 },
  { id: '1d', naziv: '1 dan', minuta: 8 * 60, dana: 1 },
  { id: '2d', naziv: '2 dana', minuta: 2 * 8 * 60, dana: 2 },
]

const DAN_MIN = 8 * 60
const POCETAK_DANA = 9 * 60 // 9:00

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (x: number) => (x * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// Vrijeme puta između dva lokaliteta: pješice ~4,5 km/h, autom ~50 km/h (+30 % za zavoje i ulice)
export function putMin(a: { lat: number; lng: number }, b: { lat: number; lng: number }, nacin: 'pjesice' | 'autom') {
  const d = km(a, b) * 1.3
  // u istom mjestu se hoda i kad se putuje autom; dalje od 3 km i pješačka ruta ide autom/busom
  if (d < 1.5 || (nacin === 'pjesice' && d <= 3)) return Math.round((d / 4.5) * 60)
  return Math.round((d / 50) * 60) + 10 // +10 min parkiranje
}

export interface Stavka {
  lokalitet: Lokalitet
  dan: number
  dolazak: number // minute od ponoći
  odlazak: number
  putDoMin: number
}

export interface Raspored {
  stavke: Stavka[]
  izostavljeni: Lokalitet[]
  ukupnoMin: number
}

type Mjesto = { lat: number; lng: number }

function trajanje(lista: Lokalitet[], nacin: 'pjesice' | 'autom', dodatno: (l: Lokalitet) => number, pocetak?: Mjesto | null) {
  let t = 0
  lista.forEach((l, i) => {
    t += posjetMin(l.id) + dodatno(l)
    if (i > 0) t += putMin(lista[i - 1], l, nacin)
    else if (pocetak) t += putMin(pocetak, l, nacin)
  })
  return t
}

// Odabir lokaliteta koji stanu u zadano vrijeme: redoslijed rute ostaje, a izbacuju se
// najmanje važni (kod iste važnosti oni koji traju najdulje) dok se ne uklopi.
// `dodatno` = dodatne minute po lokalitetu (npr. skretanje s ceste u planeru).
export function napraviRaspored(
  tocke: Lokalitet[],
  nacin: 'pjesice' | 'autom',
  budzet: Budzet,
  dodatno: (l: Lokalitet) => number = () => 0,
  budzetMinuta: number | null = budzet.minuta,
  pocetak: Mjesto | null = null, // npr. trenutna lokacija korisnika
): Raspored {
  let lista = [...tocke]
  const izostavljeni: Lokalitet[] = []
  if (budzetMinuta !== null) {
    while (lista.length > 0 && trajanje(lista, nacin, dodatno, pocetak) > budzetMinuta) {
      const za = [...lista].sort(
        (a, b) => (POSJET[a.id]?.prioritet ?? 1) - (POSJET[b.id]?.prioritet ?? 1) || posjetMin(b.id) - posjetMin(a.id),
      )[0]
      lista = lista.filter((l) => l !== za)
      izostavljeni.push(za)
    }
    // Vrati ono što ipak stane (najvažnije prvo), na izvorno mjesto u ruti
    for (const l of [...izostavljeni].sort((a, b) => (POSJET[b.id]?.prioritet ?? 1) - (POSJET[a.id]?.prioritet ?? 1) || posjetMin(a.id) - posjetMin(b.id))) {
      const proba = tocke.filter((t) => lista.includes(t) || t === l)
      if (trajanje(proba, nacin, dodatno, pocetak) <= budzetMinuta) {
        lista = proba
        izostavljeni.splice(izostavljeni.indexOf(l), 1)
      }
    }
  }

  // Raspored po danima (od 9:00, najviše 8 h dnevno kad je zadano više dana)
  const stavke: Stavka[] = []
  let dan = 1
  let sat = POCETAK_DANA
  let upotrijebljeno = 0
  lista.forEach((l, i) => {
    let put = i > 0 ? putMin(lista[i - 1], l, nacin) : pocetak ? putMin(pocetak, l, nacin) : 0
    const posjet = posjetMin(l.id) + dodatno(l)
    if (budzet.dana > 1 && upotrijebljeno + put + posjet > DAN_MIN && dan < budzet.dana) {
      dan++
      sat = POCETAK_DANA
      upotrijebljeno = 0
      put = 0
    }
    sat += put
    stavke.push({ lokalitet: l, dan, dolazak: sat, odlazak: sat + posjet, putDoMin: put })
    sat += posjet
    upotrijebljeno += put + posjet
  })
  return { stavke, izostavljeni: tocke.filter((t) => izostavljeni.includes(t)), ukupnoMin: trajanje(lista, nacin, dodatno, pocetak) }
}

export const sat = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`
export const trajanjeTekst = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${Math.round(min % 60)} min` : ''}` : `${Math.round(min)} min`

// Planer (od grada do grada): vožnja je već u ukupnom vremenu rute, pa se računa
// samo posjet + skretanje s ceste; dolazak ovisi o tome koliko je lokalitet daleko od polaska.
export function rasporedUzPut(
  mjesta: { lokalitet: Lokalitet; odPolaskaKm: number; odCesteKm: number }[],
  voznjaMin: number,
  ukupnoKm: number,
  budzet: Budzet,
): Raspored {
  const skretanje = (m: { odCesteKm: number }) => (m.odCesteKm >= 1 ? Math.round(((2 * m.odCesteKm) / 40) * 60) : 0)
  const cijena = (m: (typeof mjesta)[number]) => posjetMin(m.lokalitet.id) + skretanje(m)
  let lista = [...mjesta]
  const izostavljeni: Lokalitet[] = []
  if (budzet.minuta !== null) {
    const zaPosjete = budzet.minuta - voznjaMin
    while (lista.length > 0 && lista.reduce((t, m) => t + cijena(m), 0) > zaPosjete) {
      const za = [...lista].sort(
        (a, b) => (POSJET[a.lokalitet.id]?.prioritet ?? 1) - (POSJET[b.lokalitet.id]?.prioritet ?? 1) || cijena(b) - cijena(a),
      )[0]
      lista = lista.filter((m) => m !== za)
      izostavljeni.push(za.lokalitet)
    }
  }
  const stavke: Stavka[] = []
  let dan = 1
  let pomakDana = 0 // minute "potrošene" u prethodnim danima
  let zastoji = 0
  let prethodniDolazak = POCETAK_DANA
  for (const m of lista) {
    const voznja = ukupnoKm > 0 ? (m.odPolaskaKm / ukupnoKm) * voznjaMin : 0
    let dolazak = POCETAK_DANA + voznja + zastoji - pomakDana
    if (budzet.dana > 1 && dolazak + cijena(m) > POCETAK_DANA + DAN_MIN && dan < budzet.dana) {
      dan++
      pomakDana += dolazak - POCETAK_DANA
      dolazak = POCETAK_DANA
    }
    const putDo = Math.max(0, Math.round(dolazak - prethodniDolazak))
    stavke.push({ lokalitet: m.lokalitet, dan, dolazak, odlazak: dolazak + cijena(m), putDoMin: stavke.length ? putDo : 0 })
    prethodniDolazak = dolazak + cijena(m)
    zastoji += cijena(m)
  }
  return { stavke, izostavljeni, ukupnoMin: voznjaMin + zastoji }
}
