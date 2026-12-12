import { useSyncExternalStore } from 'react'
import { postRacun, prijaviSe, type Korisnik } from './drustveno'
import { citajPutovnicu, novcanikTurista, sifrirajNovcanik, vratiNovcanik, zaboraviNovcanik } from './blockchain'

// Stanje prijave: gost dok se ne prijavi. Prijavljeni korisnik čuva se u pregledniku.
const KLJUC = 'msp.racun'
const slusaci = new Set<() => void>()

function citaj(): Korisnik | null {
  try {
    const v = localStorage.getItem(KLJUC)
    const k = v ? (JSON.parse(v) as Korisnik) : null
    // račun vrijedi samo uz novčanik kojem pripada
    return k && k.adresa.toLowerCase() === novcanikTurista().toLowerCase() ? k : null
  } catch {
    return null
  }
}

let trenutni = citaj()

function postavi(k: Korisnik | null) {
  trenutni = k
  try {
    if (k) localStorage.setItem(KLJUC, JSON.stringify(k))
    else localStorage.removeItem(KLJUC)
  } catch {
    /* bez spremanja */
  }
  slusaci.forEach((f) => f())
}

// Nakon kupnje/opremanja u trgovini: osvježi spremljene podatke računa
export function osvjeziRacun(k: Korisnik) {
  if (trenutni && k.adresa.toLowerCase() === trenutni.adresa.toLowerCase()) postavi(k)
}

export function useRacun() {
  return useSyncExternalStore(
    (f) => {
      slusaci.add(f)
      return () => slusaci.delete(f)
    },
    () => trenutni,
  )
}

// Registracija: trenutni (gostujući) novčanik postaje novčanik računa, pa pečati gosta ostaju.
export async function registriraj(podaci: { korisnickoIme: string; ime: string; avatar: string; lozinka: string }) {
  const keystore = await sifrirajNovcanik(podaci.lozinka)
  postavi(await postRacun({ ...podaci, keystore }))
}

// Prijava na postojeći račun: novčanik računa se dešifrira lozinkom i zamjenjuje gostujući.
export async function prijavi(korisnickoIme: string, lozinka: string) {
  const { korisnik, keystore } = await prijaviSe(korisnickoIme, lozinka)
  await vratiNovcanik(keystore, lozinka)
  ocistiLokalno()
  postavi(korisnik)
  location.reload() // svježe stanje s pečatima računa (čitaju se s blockchaina)
}

export function odjavi() {
  zaboraviNovcanik()
  ocistiLokalno()
  postavi(null)
  location.reload() // novi gost s novim novčanikom
}

function ocistiLokalno() {
  try {
    localStorage.removeItem('msp.pecati')
  } catch {
    /* ništa */
  }
}

export async function brojPecataGosta(): Promise<number> {
  try {
    return (await citajPutovnicu(novcanikTurista())).pecati.length
  } catch {
    return 0
  }
}
