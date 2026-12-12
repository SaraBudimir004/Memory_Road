// Demo podaci za prezentaciju: pečati (na blockchainu), objave sa slikama, demo prijatelji i skupina.
// Pokretanje (backend mora biti ZAUSTAVLJEN, blockchain pokrenut i ugovori deployani):
//   node scripts/demo-podaci.js <vaše korisničko ime>
// Slike u scripts/demo-slike/ su ilustracije (ne fotografije) i označene su kao demo.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ethers } from 'ethers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BACKEND = path.join(__dirname, '..')
const MREZA = process.env.MREZA || 'localhost'
const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545'
const HARDHAT_ACCOUNT_0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
const PRIVATE_KEY = process.env.PRIVATE_KEY || HARDHAT_ACCOUNT_0
const DEMO_LOZINKA = 'demo1234'

const korisnickoIme = (process.argv[2] || '').toLowerCase()
if (!korisnickoIme) {
  console.error('Upotreba: node scripts/demo-podaci.js <korisničko ime>')
  process.exit(1)
}

// Backend drži bazu u memoriji, pa mora biti zaustavljen dok skripta piše
try {
  await fetch('http://localhost:3001/api/status', { signal: AbortSignal.timeout(1500) })
  console.error('Backend je pokrenut. Zaustavite ga (Ctrl+C), pokrenite skriptu, pa ponovno npm start.')
  process.exit(1)
} catch {
  /* backend ne radi: u redu */
}

const putBaze = path.join(BACKEND, 'data', 'baza.json')
const putSlika = path.join(BACKEND, 'data', 'slike')
const baza = fs.existsSync(putBaze) ? JSON.parse(fs.readFileSync(putBaze, 'utf8')) : {}
baza.korisnici ??= {}
baza.zahtjevi ??= []
baza.skupine ??= {}
baza.objave ??= []

const ja = Object.values(baza.korisnici).find((u) => u.korisnickoIme === korisnickoIme)
if (!ja) {
  console.error(`Korisnik "${korisnickoIme}" ne postoji. Najprije se registrirajte u aplikaciji.`)
  process.exit(1)
}
const k = (a) => a.toLowerCase()

// ---------- Demo prijatelji (mogu se i prijaviti: lozinka demo1234) ----------
async function demoKorisnik(ki, ime, avatar) {
  const postojeci = Object.values(baza.korisnici).find((u) => u.korisnickoIme === ki)
  if (postojeci) return postojeci
  const w = ethers.Wallet.createRandom()
  const keystore = await ethers.encryptKeystoreJson({ address: w.address, privateKey: w.privateKey }, DEMO_LOZINKA, { scrypt: { N: 1 << 14 } })
  const sol = crypto.randomBytes(16).toString('hex')
  const u = {
    adresa: w.address,
    korisnickoIme: ki,
    ime,
    avatar,
    kreiran: Date.now(),
    demo: true,
    lozinka: { sol, sazetak: crypto.scryptSync(DEMO_LOZINKA, Buffer.from(sol, 'hex'), 32).toString('hex') },
    keystore,
  }
  baza.korisnici[k(w.address)] = u
  return u
}
const ana = await demoKorisnik('ana.demo', 'Ana Kovač (demo)', '🌉')
const marko = await demoKorisnik('marko.demo', 'Marko Marić (demo)', '🎒')

function prijatelji(a, b) {
  const [x, y] = [k(a.adresa), k(b.adresa)]
  const z = baza.zahtjevi.find((q) => (q.od === x && q.za === y) || (q.od === y && q.za === x))
  if (z) z.status = 'prihvacen'
  else baza.zahtjevi.push({ od: x, za: y, status: 'prihvacen', vrijeme: Date.now() })
}
prijatelji(ja, ana)
prijatelji(ja, marko)
prijatelji(ana, marko)

// ---------- Skupina (osnovana prije pečata, da se izazovi računaju) ----------
const sada = Date.now()
let skupina = Object.values(baza.skupine).find((s) => s.demo && s.clanovi.includes(k(ja.adresa)))
if (!skupina) {
  const id = crypto.randomUUID()
  skupina = baza.skupine[id] = {
    id, naziv: 'Ekipa za Mostar', rutaId: 'mostar', kreator: k(ja.adresa),
    clanovi: [k(ja.adresa), k(ana.adresa), k(marko.adresa)],
    kod: crypto.randomBytes(3).toString('hex').toUpperCase(), kreirana: sada - 3 * 3600_000, nagrade: {}, demo: true,
  }
}

// ---------- Pečati na blockchainu ----------
const adrese = JSON.parse(fs.readFileSync(path.join(BACKEND, '..', 'contracts', 'deployments', `${MREZA}.json`), 'utf8'))
const provider = new ethers.JsonRpcProvider(RPC_URL)
const relayer = new ethers.NonceManager(new ethers.Wallet(PRIVATE_KEY, provider))
const pecat = new ethers.Contract(adrese.MSPPecat, [
  'function izdaj(address turist, uint16 lokalitetId) returns (uint256)',
  'function pecatTurista(address, uint16) view returns (uint256)',
], relayer)
const bodovi = new ethers.Contract(adrese.MSPBodovi, ['function dodijeli(address turist, uint256 iznos)'], relayer)

async function pecati(u, lista) {
  for (const id of lista) {
    if ((await pecat.pecatTurista(u.adresa, id)) !== 0n) continue
    await (await pecat.izdaj(u.adresa, id)).wait()
    await (await bodovi.dodijeli(u.adresa, 10)).wait()
    console.log(`  pečat ${id} → ${u.korisnickoIme}`)
  }
}
console.log('Izdajem pečate na blockchainu…')
await pecati(ja, [1, 2, 3, 4, 5, 7])
await pecati(ana, [4, 3, 9, 10])
await pecati(marko, [4, 1, 6])

// ---------- Objave sa slikama (vrijeme: danas, s razmakom, kao jedno putovanje) ----------
for (const o of baza.objave.filter((x) => x.demo && x.slika)) fs.rmSync(path.join(putSlika, o.slika), { force: true })
baza.objave = baza.objave.filter((o) => !o.demo)
fs.mkdirSync(putSlika, { recursive: true })

const ponoc = new Date(); ponoc.setHours(0, 0, 0, 0)
let minuta = 0
function objava(u, lokalitetId, opis, slika) {
  minuta += 25
  let datoteka = null
  if (slika) {
    datoteka = `${crypto.randomUUID()}.jpg`
    fs.copyFileSync(path.join(__dirname, 'demo-slike', slika), path.join(putSlika, datoteka))
  }
  // unutar današnjeg dana, ali ne u budućnosti
  const vrijeme = Math.max(ponoc.getTime() + 60_000, sada - (600 - minuta) * 60_000)
  baza.objave.push({ id: crypto.randomUUID(), autor: k(u.adresa), lokalitetId, opis, slika: datoteka, vrijeme, demo: true })
}
objava(ja, 1, 'Muzej u Muslibegovića kući: prelijepi izrezbareni stropovi.', 'l1_0.jpg')
objava(marko, 6, 'Bogdanovićevo spomen-groblje je pravo remek-djelo.', 'l6_1.jpg')
objava(ja, 2, 'Popeo sam se na minaret: najbolji pogled na Stari most!', 'l2_1.jpg')
objava(ana, 3, 'Majstor bakrorezac pokazao nam je kako nastaje fildžan.', 'l3_0.jpg')
objava(ja, 3, 'Kupio bakreni fildžan za uspomenu, uz popust za pečat.', null)
objava(ja, 4, 'Stari most u sumrak, nezaboravno.', 'l4_1.jpg')
objava(ana, 4, 'Gledali smo skok s mosta uživo!', 'l4_2.jpg')
objava(marko, 4, 'Dođite rano ujutro, nema gužve na mostu.', null)
objava(ja, 5, 'Kriva ćuprija, mirni kutak za kavu.', 'l5_0.jpg')
objava(ja, 7, 'Tekija uz vrelo Bune: mir i tišina, pastrva za ručak.', 'l7_1.jpg')
objava(ana, 9, 'Počitelj s kule: pogled na cijelu dolinu Neretve.', 'l9_2.jpg')
objava(ana, 10, 'Kravice izvan sezone: nikoga osim nas.', 'l10_0.jpg')

fs.mkdirSync(path.dirname(putBaze), { recursive: true })
fs.writeFileSync(putBaze, JSON.stringify(baza, null, 2))

console.log(`
Gotovo!
- ${ja.korisnickoIme}: 6 pečata, ${baza.objave.filter((o) => o.autor === k(ja.adresa)).length} objava
- demo prijatelji: ana.demo i marko.demo (lozinka: ${DEMO_LOZINKA})
- skupina "${skupina.naziv}" (kod ${skupina.kod})
Sada ponovno pokrenite backend: npm start`)
