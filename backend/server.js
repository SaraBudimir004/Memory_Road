// Memory Road · backend
// Izdaje soulbound NFT pečate i bodove nakon uspješnog check-ina i čita putovnicu s blockchaina.
// Gas plaća backend (relayer), pa turist ništa ne plaća i ne vidi kripto.
//
// Pokretanje: npm start   (zadano: lokalni Hardhat blockchain na http://127.0.0.1:8545)

import 'dotenv/config'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ethers } from 'ethers'
import { napraviDrustveno } from './drustveno.js'
import { pricaVodica, imaLLM } from './vodic.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const MREZA = process.env.MREZA || 'localhost'
const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545'
const PORT = Number(process.env.PORT || 3001)
const BODOVI_PO_PECATU = 10n
const MAX_LOKALITET = 1000 // ID-jevi lokaliteta (uint16 u ugovoru)

// Javno poznati Hardhat Account #0: SAMO za lokalni blockchain. Za testnet obavezno PRIVATE_KEY u .env.
const HARDHAT_ACCOUNT_0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
const PRIVATE_KEY = process.env.PRIVATE_KEY || (MREZA === 'localhost' ? HARDHAT_ACCOUNT_0 : null)
if (!PRIVATE_KEY) {
  console.error('Nedostaje PRIVATE_KEY u backend/.env za mrežu ' + MREZA)
  process.exit(1)
}

const EXPLORERI = {
  amoy: 'https://amoy.polygonscan.com/tx/',
  baseSepolia: 'https://sepolia.basescan.org/tx/',
}

const PECAT_ABI = [
  'function izdaj(address turist, uint16 lokalitetId) returns (uint256)',
  'function pecatTurista(address turist, uint16 lokalitetId) view returns (uint256)',
  'function posjet(uint256 tokenId) view returns (uint16 lokalitetId, uint64 vrijeme)',
  'function brojPecata(address turist) view returns (uint256)',
  'event PecatIzdan(address indexed turist, uint16 indexed lokalitetId, uint256 tokenId, uint64 vrijeme)',
  'error PecatVecPostoji(address turist, uint16 lokalitetId)',
]
const BODOVI_ABI = [
  'function dodijeli(address turist, uint256 iznos)',
  'function balanceOf(address) view returns (uint256)',
  'function nonces(address) view returns (uint256)',
  'function iskoristiPotpisom(address turist, address partner, uint256 iznos, string pogodnost, uint256 rok, bytes potpis)',
  'event BodoviIskoristeni(address indexed turist, address indexed partner, uint256 iznos, string pogodnost)',
  'function hasRole(bytes32 role, address account) view returns (bool)',
  'function PARTNER_ROLE() view returns (bytes32)',
  'function dodajPartnera(address partner, string naziv)',
  'error BonIstekao(uint256 rok)',
  'error NeispravanPotpis()',
  'error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)',
]

// Partneri i njihove pogodnosti (isti popis koristi aplikacija)
const PARTNERI = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'partneri.json'), 'utf8'))

function ucitajAdrese() {
  const p = path.join(__dirname, '..', 'contracts', 'deployments', `${MREZA}.json`)
  if (!fs.existsSync(p)) return null
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

const provider = new ethers.JsonRpcProvider(RPC_URL)
const novcanik = new ethers.NonceManager(new ethers.Wallet(PRIVATE_KEY, provider))

function ugovori() {
  // Adrese se čitaju pri svakom zahtjevu, pa novi deploy ne traži restart backenda.
  const a = ucitajAdrese()
  if (!a) throw Object.assign(new Error(`Ugovori nisu deployani na mrežu "${MREZA}". Pokrenite: npm run deploy:local u folderu contracts.`), { status: 503 })
  return {
    adrese: a,
    pecat: new ethers.Contract(a.MSPPecat, PECAT_ABI, novcanik),
    bodovi: new ethers.Contract(a.MSPBodovi, BODOVI_ABI, novcanik),
  }
}

// Jedan po jedan zahtjev za izdavanje (izbjegava sudare nonceova)
let red = Promise.resolve()
const uRedu = (fn) => (red = red.then(fn, fn))

const RUTE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'rute.json'), 'utf8'))
const drustveno = napraviDrustveno({
  dir: __dirname,
  ugovori,
  uRedu,
  rute: RUTE,
  explorer: (tx) => (EXPLORERI[MREZA] ? EXPLORERI[MREZA] + tx : null),
})

async function checkIn({ adresa, lokalitetId }) {
  if (!ethers.isAddress(adresa)) throw Object.assign(new Error('Neispravna adresa novčanika'), { status: 400 })
  const id = Number(lokalitetId)
  if (!Number.isInteger(id) || id < 1 || id > MAX_LOKALITET) throw Object.assign(new Error('Neispravan lokalitet'), { status: 400 })

  // TODO: ovdje ide provjera GPS-a i AI prepoznavanje slike prije izdavanja.
  const { pecat, bodovi } = ugovori()
  const postojeci = await pecat.pecatTurista(adresa, id)
  if (postojeci !== 0n) return { vecPostoji: true, tokenId: postojeci.toString() }

  return uRedu(async () => {
    const tx = await pecat.izdaj(adresa, id)
    const rc = await tx.wait()
    const dogadaj = rc.logs.map((l) => { try { return pecat.interface.parseLog(l) } catch { return null } }).find((e) => e?.name === 'PecatIzdan')
    await (await bodovi.dodijeli(adresa, BODOVI_PO_PECATU)).wait()
    return {
      tx: rc.hash,
      tokenId: dogadaj?.args.tokenId.toString(),
      blok: rc.blockNumber,
      explorer: EXPLORERI[MREZA] ? EXPLORERI[MREZA] + rc.hash : null,
    }
  })
}

async function putovnica(adresa) {
  if (!ethers.isAddress(adresa)) throw Object.assign(new Error('Neispravna adresa novčanika'), { status: 400 })
  const { pecat, bodovi, adrese } = ugovori()
  const dogadaji = await pecat.queryFilter(pecat.filters.PecatIzdan(adresa), 0, 'latest')
  const pecati = dogadaji.map((e) => ({
    lokalitetId: Number(e.args.lokalitetId),
    tokenId: e.args.tokenId.toString(),
    vrijeme: new Date(Number(e.args.vrijeme) * 1000).toISOString(),
    tx: e.transactionHash,
    explorer: EXPLORERI[MREZA] ? EXPLORERI[MREZA] + e.transactionHash : null,
  }))
  return { mreza: MREZA, ugovor: adrese.MSPPecat, bodovi: (await bodovi.balanceOf(adresa)).toString(), pecati }
}

async function bonPodaci(adresa) {
  if (!ethers.isAddress(adresa)) throw Object.assign(new Error('Neispravna adresa novčanika'), { status: 400 })
  const { bodovi, adrese } = ugovori()
  const { chainId } = await provider.getNetwork()
  return {
    chainId: Number(chainId),
    ugovor: adrese.MSPBodovi,
    nonce: (await bodovi.nonces(adresa)).toString(),
    bodovi: (await bodovi.balanceOf(adresa)).toString(),
  }
}

// Relayer: turist je potpisao bon, backend ga šalje na blockchain i plaća gas
async function iskoristi({ bon, potpis }) {
  if (!bon || typeof potpis !== 'string') throw Object.assign(new Error('Nedostaje bon ili potpis'), { status: 400 })
  const partner = PARTNERI.find((p) => p.adresa.toLowerCase() === String(bon.partner).toLowerCase())
  const ponuda = partner?.pogodnosti.find((x) => x.opis === bon.pogodnost && Number(x.bodova) === Number(bon.iznos))
  if (!partner || !ponuda) throw Object.assign(new Error('Nepoznat partner ili pogodnost'), { status: 400 })

  const { bodovi } = ugovori()
  return uRedu(async () => {
    try {
      const tx = await bodovi.iskoristiPotpisom(bon.turist, partner.adresa, BigInt(bon.iznos), bon.pogodnost, BigInt(bon.rok), potpis)
      const rc = await tx.wait()
      return {
        tx: rc.hash,
        partner: partner.naziv,
        pogodnost: ponuda.opis,
        bodovi: (await bodovi.balanceOf(bon.turist)).toString(),
        explorer: EXPLORERI[MREZA] ? EXPLORERI[MREZA] + rc.hash : null,
      }
    } catch (e) {
      const ime = e.revert?.name || bodovi.interface.parseError(e.data ?? '0x')?.name
      const poruke = {
        NeispravanPotpis: 'Bon je već iskorišten ili potpis nije ispravan.',
        BonIstekao: 'Bon je istekao. Generirajte novi.',
        ERC20InsufficientBalance: 'Turist nema dovoljno bodova.',
      }
      throw Object.assign(new Error(poruke[ime] || e.shortMessage || e.message), { status: 400 })
    }
  })
}

async function povijestIskoristenja(adresa) {
  if (!ethers.isAddress(adresa)) throw Object.assign(new Error('Neispravna adresa novčanika'), { status: 400 })
  const { bodovi } = ugovori()
  const dogadaji = await bodovi.queryFilter(bodovi.filters.BodoviIskoristeni(adresa), 0, 'latest')
  return dogadaji.reverse().map((e) => ({
    partner: PARTNERI.find((p) => p.adresa.toLowerCase() === e.args.partner.toLowerCase())?.naziv || e.args.partner,
    iznos: e.args.iznos.toString(),
    pogodnost: e.args.pogodnost,
    tx: e.transactionHash,
    explorer: EXPLORERI[MREZA] ? EXPLORERI[MREZA] + e.transactionHash : null,
  }))
}

async function status() {
  const a = ucitajAdrese()
  const blok = await provider.getBlockNumber()
  return { mreza: MREZA, blok, ugovori: a ? { MSPPecat: a.MSPPecat, MSPBodovi: a.MSPBodovi } : null }
}

function posalji(res, kod, tijelo) {
  res.writeHead(kod, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end(JSON.stringify(tijelo))
}

function citajTijelo(req) {
  // objave nose sliku (smanjenu u pregledniku), ostalo su mali JSON-ovi
  const max = req.url.startsWith('/api/objave') ? 2_000_000 : 10_000
  return new Promise((ok, ne) => {
    let d = ''
    req.on('data', (c) => {
      d += c
      if (d.length > max) {
        ne(Object.assign(new Error('Zahtjev je prevelik'), { status: 413 }))
        req.destroy()
      }
    })
    req.on('end', () => {
      try { ok(d ? JSON.parse(d) : {}) } catch { ne(Object.assign(new Error('Neispravan JSON'), { status: 400 })) }
    })
  })
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return posalji(res, 204, {})
  const url = new URL(req.url, 'http://x')
  try {
    // Slike iz objava
    const sl = url.pathname.match(/^\/api\/slike\/([0-9a-f-]{36}\.jpg)$/)
    if (req.method === 'GET' && sl) {
      const put = path.join(__dirname, 'data', 'slike', sl[1])
      if (!fs.existsSync(put)) return posalji(res, 404, { greska: 'Nema slike' })
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' })
      return fs.createReadStream(put).pipe(res)
    }
    if (req.method === 'GET' && url.pathname === '/api/status') return posalji(res, 200, await status())
    if (req.method === 'POST' && url.pathname === '/api/vodic') return posalji(res, 200, await pricaVodica(await citajTijelo(req)))
    if (req.method === 'POST' && url.pathname === '/api/checkin') return posalji(res, 200, await checkIn(await citajTijelo(req)))
    if (req.method === 'POST' && url.pathname === '/api/iskoristi') return posalji(res, 200, await iskoristi(await citajTijelo(req)))
    const m = url.pathname.match(/^\/api\/(putovnica|bon-podaci|iskoristeno)\/(0x[0-9a-fA-F]{40})$/)
    if (req.method === 'GET' && m?.[1] === 'putovnica') return posalji(res, 200, await putovnica(m[2]))
    if (req.method === 'GET' && m?.[1] === 'bon-podaci') return posalji(res, 200, await bonPodaci(m[2]))
    if (req.method === 'GET' && m?.[1] === 'iskoristeno') return posalji(res, 200, await povijestIskoristenja(m[2]))
    const r = await drustveno(req.method, url.pathname, url.searchParams, () => citajTijelo(req))
    if (r !== undefined) return posalji(res, 200, r)
    posalji(res, 404, { greska: 'Nepoznata ruta' })
  } catch (e) {
    const poruka = e.shortMessage || e.message
    if (!e.status || e.status >= 500) console.error('Greška:', poruka)
    posalji(res, e.status || (e.code === 'ECONNREFUSED' ? 503 : 500), {
      greska: e.code === 'ECONNREFUSED' ? 'Blockchain nije dostupan. Je li pokrenut "npm run node"?' : poruka,
    })
  }
})

server.listen(PORT, () => {
  console.log(`Memory Road backend: http://localhost:${PORT}  (mreža: ${MREZA}, RPC: ${RPC_URL})`)
  console.log(`Relayer novčanik (plaća gas): ${new ethers.Wallet(PRIVATE_KEY).address}`)
  console.log(`Audio vodič: ${imaLLM() ? 'LLM uključen' : 'bez LLM ključa (čita se tekst iz baze)'}`)
})
