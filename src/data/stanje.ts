import { useEffect, useState } from 'react'

// Lokalno stanje (pečati, objave). Kasnije: pečati dolaze s blockchaina, objave iz Supabasea.

export interface Pecat {
  lokalitetId: number
  datum: string // ISO
  nacin: 'gps' | 'demo'
  tx?: string // hash transakcije na blockchainu
  explorer?: string | null // poveznica na block explorer (testnet)
}

export interface Objava {
  id: string
  lokalitetId: number
  autor: string
  datum: string
  opis: string
  slika?: string // data URL (samo lokalno u prototipu)
  primjer?: boolean
}

const KLJUC_PECATI = 'msp.pecati'
const KLJUC_OBJAVE = 'msp.objave'

function citaj<T>(kljuc: string, zadano: T): T {
  try {
    const v = localStorage.getItem(kljuc)
    return v ? (JSON.parse(v) as T) : zadano
  } catch {
    return zadano
  }
}

function spremi(kljuc: string, v: unknown) {
  try {
    localStorage.setItem(kljuc, JSON.stringify(v))
  } catch {
    /* npr. pun localStorage: prototip nastavlja bez spremanja */
  }
}

const PRIMJERI: Objava[] = [
  { id: 'p1', lokalitetId: 4, autor: 'Ana (primjer)', datum: '2026-11-28', opis: 'Skok s mosta uživo, nevjerojatno!', primjer: true },
  { id: 'p2', lokalitetId: 4, autor: 'Marko (primjer)', datum: '2026-11-15', opis: 'Dođite rano ujutro, nema gužve.', primjer: true },
  { id: 'p3', lokalitetId: 7, autor: 'Lejla (primjer)', datum: '2026-10-30', opis: 'Vrelo Bune je nestvarno plavo.', primjer: true },
  { id: 'p4', lokalitetId: 2, autor: 'Ivan (primjer)', datum: '2026-11-02', opis: 'Pogled s minareta je vrijedan svake stepenice.', primjer: true },
]

export function useStanje() {
  const [pecati, setPecati] = useState<Pecat[]>(() => citaj(KLJUC_PECATI, []))
  const [objave, setObjave] = useState<Objava[]>(() => citaj(KLJUC_OBJAVE, PRIMJERI))

  useEffect(() => {
    spremi(KLJUC_PECATI, pecati)
  }, [pecati])
  useEffect(() => {
    spremi(KLJUC_OBJAVE, objave)
  }, [objave])

  const imaPecat = (id: number) => pecati.some((p) => p.lokalitetId === id)

  const dodijeliPecat = (lokalitetId: number, nacin: Pecat['nacin']) => {
    if (imaPecat(lokalitetId)) return
    setPecati((p) => [...p, { lokalitetId, datum: new Date().toISOString(), nacin }])
  }

  const potvrdiNaLancu = (lokalitetId: number, tx: string, explorer?: string | null) =>
    setPecati((s) => s.map((p) => (p.lokalitetId === lokalitetId ? { ...p, tx, explorer } : p)))

  // Pečati s blockchaina su izvor istine: dodaj one kojih nema lokalno (npr. nakon brisanja preglednika)
  const sinkroniziraj = (naLancu: { lokalitetId: number; vrijeme: string; tx: string; explorer: string | null }[]) =>
    setPecati((s) => {
      const novi = [...s]
      for (const c of naLancu) {
        const i = novi.findIndex((p) => p.lokalitetId === c.lokalitetId)
        if (i === -1) novi.push({ lokalitetId: c.lokalitetId, datum: c.vrijeme, nacin: 'gps', tx: c.tx, explorer: c.explorer })
        else if (!novi[i].tx) novi[i] = { ...novi[i], tx: c.tx, explorer: c.explorer }
      }
      return novi.length === s.length && novi.every((p, i) => p === s[i]) ? s : novi
    })

  const objavi = (o: Omit<Objava, 'id' | 'datum'>) =>
    setObjave((s) => [{ ...o, id: crypto.randomUUID(), datum: new Date().toISOString() }, ...s])

  const resetiraj = () => setPecati([])

  return { pecati, objave, imaPecat, dodijeliPecat, potvrdiNaLancu, sinkroniziraj, objavi, resetiraj }
}

export type Stanje = ReturnType<typeof useStanje>

// Udaljenost u metrima (haversine)
export function udaljenost(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000
  const r = (x: number) => (x * Math.PI) / 180
  const dLat = r(b.lat - a.lat)
  const dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const RADIJUS_M = 150
