import { Wallet, decryptKeystoreJson, encryptKeystoreJson } from 'ethers'

// Pojednostavljeni "embedded wallet": novčanik se kreira u pozadini i čuva u pregledniku.
// Turist ne vidi seed frazu ni kripto. U produkciji: servis za embedded wallete (prijava e-mailom/Googleom).
const KLJUC = 'msp.novcanik'

let rezervni: Wallet | null = null

function wallet(): Wallet {
  try {
    let pk = localStorage.getItem(KLJUC)
    if (!pk) {
      pk = Wallet.createRandom().privateKey
      localStorage.setItem(KLJUC, pk)
    }
    return new Wallet(pk)
  } catch {
    // bez spremanja (privatni način preglednika): novčanik vrijedi do zatvaranja stranice
    rezervni ??= new Wallet(Wallet.createRandom().privateKey)
    return rezervni
  }
}

export function novcanikTurista(): string {
  return wallet().address
}

// Šifriranje novčanika lozinkom (keystore, kao kod embedded walleta). Lozinka nikad ne napušta uređaj u čistom obliku
// osim za provjeru na backendu; privatni ključ se šalje samo šifriran.
export async function sifrirajNovcanik(lozinka: string): Promise<string> {
  const w = wallet()
  return encryptKeystoreJson({ address: w.address, privateKey: w.privateKey }, lozinka, { scrypt: { N: 1 << 14 } })
}

export async function vratiNovcanik(keystore: string, lozinka: string): Promise<void> {
  const r = await decryptKeystoreJson(keystore, lozinka)
  localStorage.setItem(KLJUC, r.privateKey)
}

export function zaboraviNovcanik() {
  try {
    localStorage.removeItem(KLJUC)
  } catch {
    /* ništa */
  }
}

export interface CheckInOdgovor {
  tx?: string
  tokenId?: string
  explorer?: string | null
  vecPostoji?: boolean
}

export interface PecatNaLancu {
  lokalitetId: number
  tokenId: string
  vrijeme: string
  tx: string
  explorer: string | null
}

export interface PutovnicaNaLancu {
  mreza: string
  ugovor: string
  bodovi: string
  pecati: PecatNaLancu[]
}

export async function zahtjev<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init)
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.greska || `Greška ${r.status}`)
  return d as T
}

export const izdajPecatNaLancu = (adresa: string, lokalitetId: number) =>
  zahtjev<CheckInOdgovor>('/api/checkin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adresa, lokalitetId }),
  })

export const citajPutovnicu = (adresa: string) => zahtjev<PutovnicaNaLancu>(`/api/putovnica/${adresa}`)

export const skrati = (s: string) => `${s.slice(0, 6)}…${s.slice(-4)}`

// ---- Bonovi za pogodnosti (EIP-712 potpis, bez naknada za turista) ----

export interface Bon {
  turist: string
  partner: string
  iznos: number
  pogodnost: string
  rok: number
}

export interface PotpisaniBon {
  bon: Bon
  potpis: string
}

const TIPOVI = {
  Bon: [
    { name: 'turist', type: 'address' },
    { name: 'partner', type: 'address' },
    { name: 'iznos', type: 'uint256' },
    { name: 'pogodnost', type: 'string' },
    { name: 'nonce', type: 'uint256' },
    { name: 'rok', type: 'uint256' },
  ],
}

export async function potpisiBon(partner: string, iznos: number, pogodnost: string): Promise<PotpisaniBon> {
  const w = wallet()
  const d = await zahtjev<{ chainId: number; ugovor: string; nonce: string; bodovi: string }>(`/api/bon-podaci/${w.address}`)
  if (Number(d.bodovi) < iznos) throw new Error(`Nemate dovoljno bodova (imate ${d.bodovi}, treba ${iznos}).`)
  const rok = Math.floor(Date.now() / 1000) + 30 * 60 // bon vrijedi 30 minuta
  const bon: Bon = { turist: w.address, partner, iznos, pogodnost, rok }
  const potpis = await w.signTypedData(
    { name: 'Memory Road Bodovi', version: '1', chainId: d.chainId, verifyingContract: d.ugovor },
    TIPOVI,
    { ...bon, nonce: BigInt(d.nonce) },
  )
  return { bon, potpis }
}

export interface IskoristenjeOdgovor {
  tx: string
  partner: string
  pogodnost: string
  bodovi: string
  explorer: string | null
}

export const iskoristiBon = (b: PotpisaniBon) =>
  zahtjev<IskoristenjeOdgovor>('/api/iskoristi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(b),
  })

export interface Iskoristenje {
  partner: string
  iznos: string
  pogodnost: string
  tx: string
  explorer: string | null
}

export const citajIskoristenja = (adresa: string) => zahtjev<Iskoristenje[]>(`/api/iskoristeno/${adresa}`)

// Bon u URL-u (za QR): ?bon=<base64url(JSON)>
export function bonUUrl(b: PotpisaniBon): string {
  const json = new TextEncoder().encode(JSON.stringify(b))
  const b64 = btoa(String.fromCharCode(...json)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${location.origin}${location.pathname}?bon=${b64}`
}

export function bonIzUrla(): PotpisaniBon | null {
  try {
    const v = new URLSearchParams(location.search).get('bon')
    if (!v) return null
    const bin = atob(v.replace(/-/g, '+').replace(/_/g, '/'))
    const b = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
    return b?.bon && typeof b.potpis === 'string' ? (b as PotpisaniBon) : null
  } catch {
    return null
  }
}

// ---- Potpisani zahtjevi (prijava bez lozinke, princip Sign-In with Ethereum) ----
export interface Auth {
  adresa: string
  vrijeme: number
  potpis: string
}

export async function potpisiRadnju(radnja: string): Promise<Auth> {
  const w = wallet()
  const vrijeme = Date.now()
  const poruka = `Memory Road\nRadnja: ${radnja}\nAdresa: ${w.address}\nVrijeme: ${vrijeme}`
  return { adresa: w.address, vrijeme, potpis: await w.signMessage(poruka) }
}
