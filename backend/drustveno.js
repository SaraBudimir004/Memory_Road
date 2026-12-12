// Društveni dio: računi, prijatelji, skupine i zajednički izazovi.
// Podaci se čuvaju u backend/data/baza.json (za hakaton; u produkciji prava baza, npr. Supabase).
// Prijava bez lozinke: svaki zahtjev koji nešto mijenja potpisan je novčanikom turista (princip Sign-In with Ethereum).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { ethers } from 'ethers'

const AVATARI = ['🧭', '🏔️', '🌉', '🕌', '⛪', '🏛️', '🌊', '🍇', '☕', '📷', '🎒', '🚲']
const NAGRADA_IZAZOVA = 20n
const VALJANOST_POTPISA_MS = 5 * 60 * 1000

const greska = (poruka, status = 400) => Object.assign(new Error(poruka), { status })

export function porukaZaPotpis(radnja, adresa, vrijeme) {
  return `Memory Road\nRadnja: ${radnja}\nAdresa: ${adresa}\nVrijeme: ${vrijeme}`
}

export function napraviDrustveno({ dir, ugovori, uRedu, explorer, rute }) {
  const putBaze = path.join(dir, 'data', 'baza.json')
  let baza = { korisnici: {}, zahtjevi: [], skupine: {}, objave: [] }
  try {
    baza = { ...baza, ...JSON.parse(fs.readFileSync(putBaze, 'utf8')) }
  } catch {
    /* nova baza */
  }
  function spremi() {
    fs.mkdirSync(path.dirname(putBaze), { recursive: true })
    fs.writeFileSync(putBaze + '.tmp', JSON.stringify(baza, null, 2))
    fs.renameSync(putBaze + '.tmp', putBaze)
  }

  const k = (a) => String(a).toLowerCase()
  const javno = (adresa) => {
    const u = baza.korisnici[k(adresa)]
    return u ? { adresa: u.adresa, korisnickoIme: u.korisnickoIme, ime: u.ime, avatar: u.avatar, opremljeno: u.opremljeno ?? {} } : null
  }

  // Provjera potpisa: tko šalje zahtjev (bez lozinke)
  function provjeri(auth, radnja) {
    if (!auth || !ethers.isAddress(auth.adresa)) throw greska('Nedostaje potpis novčanika', 401)
    if (Math.abs(Date.now() - Number(auth.vrijeme)) > VALJANOST_POTPISA_MS) throw greska('Potpis je istekao, pokušajte ponovno', 401)
    const potpisnik = ethers.verifyMessage(porukaZaPotpis(radnja, auth.adresa, auth.vrijeme), auth.potpis)
    if (k(potpisnik) !== k(auth.adresa)) throw greska('Neispravan potpis', 401)
    return k(auth.adresa)
  }
  const trebaRacun = (a) => {
    if (!baza.korisnici[a]) throw greska('Najprije napravite račun', 403)
  }

  async function pecatiOd(adresa) {
    const { pecat } = ugovori()
    const d = await pecat.queryFilter(pecat.filters.PecatIzdan(adresa), 0, 'latest')
    return d.map((e) => ({
      lokalitetId: Number(e.args.lokalitetId),
      vrijeme: Number(e.args.vrijeme) * 1000,
      tx: e.transactionHash,
    }))
  }

  const suPrijatelji = (a, b) =>
    baza.zahtjevi.some((z) => z.status === 'prihvacen' && ((z.od === a && z.za === b) || (z.od === b && z.za === a)))

  // ---------- Računi ----------
  // Lozinka se ne čuva: samo njezin scrypt sažetak sa solju
  const sazetak = (lozinka, sol) => crypto.scryptSync(String(lozinka), Buffer.from(sol, 'hex'), 32).toString('hex')
  function lozinkaOk(u, lozinka) {
    if (!u?.lozinka) return false
    const a = Buffer.from(sazetak(lozinka, u.lozinka.sol), 'hex')
    const b = Buffer.from(u.lozinka.sazetak, 'hex')
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  }

  // Registracija: potpis dokazuje vlasništvo nad novčanikom; novčanik je šifriran lozinkom
  // u pregledniku (keystore) i čuva se ovdje da bi se korisnik mogao prijaviti s drugog uređaja.
  function napraviRacun({ auth, korisnickoIme, ime, avatar, lozinka, keystore }) {
    const a = provjeri(auth, 'racun')
    const ki = String(korisnickoIme || '').trim().toLowerCase()
    if (!/^[a-z0-9_.]{3,20}$/.test(ki)) throw greska('Korisničko ime: 3–20 znakova (mala slova, brojke, _ i .)')
    const zauzeto = Object.values(baza.korisnici).some((u) => u.korisnickoIme === ki && k(u.adresa) !== a)
    if (zauzeto) throw greska('To korisničko ime je zauzeto')
    const imeOk = String(ime || '').trim().slice(0, 40)
    if (!imeOk) throw greska('Upišite ime')
    if (String(lozinka || '').length < 6) throw greska('Lozinka mora imati barem 6 znakova')
    let ks
    try {
      ks = JSON.parse(keystore)
    } catch {
      throw greska('Neispravan šifrirani novčanik')
    }
    if (k('0x' + String(ks.address || '').replace(/^0x/, '')) !== a) throw greska('Šifrirani novčanik ne odgovara adresi')
    const postojeci = baza.korisnici[a]
    if (postojeci?.lozinka) throw greska('Ovaj uređaj već ima račun. Prijavite se.')
    const sol = crypto.randomBytes(16).toString('hex')
    baza.korisnici[a] = {
      adresa: ethers.getAddress(a),
      korisnickoIme: ki,
      ime: imeOk,
      avatar: AVATARI.includes(avatar) ? avatar : AVATARI[0],
      kreiran: postojeci?.kreiran ?? Date.now(),
      lozinka: { sol, sazetak: sazetak(lozinka, sol) },
      keystore,
    }
    spremi()
    return javno(a)
  }

  async function prijava({ korisnickoIme, lozinka }) {
    const u = Object.values(baza.korisnici).find((x) => x.korisnickoIme === String(korisnickoIme || '').trim().toLowerCase())
    if (!u || !lozinkaOk(u, lozinka)) {
      await new Promise((r) => setTimeout(r, 400)) // usporava pogađanje lozinki
      throw greska('Pogrešno korisničko ime ili lozinka', 401)
    }
    return { korisnik: javno(u.adresa), keystore: u.keystore }
  }

  function trazi(q, tko) {
    const upit = String(q || '').trim().toLowerCase().replace(/^@/, '')
    if (upit.length < 2) return []
    return Object.values(baza.korisnici)
      .filter((u) => k(u.adresa) !== k(tko || '') && (u.korisnickoIme.includes(upit) || u.ime.toLowerCase().includes(upit)))
      .slice(0, 10)
      .map((u) => javno(u.adresa))
  }

  // ---------- Prijatelji ----------
  function prijatelji(adresa) {
    const a = k(adresa)
    const prij = [], dolazni = [], poslani = []
    for (const z of baza.zahtjevi) {
      if (z.status === 'prihvacen' && (z.od === a || z.za === a)) prij.push(javno(z.od === a ? z.za : z.od))
      else if (z.status === 'ceka' && z.za === a) dolazni.push(javno(z.od))
      else if (z.status === 'ceka' && z.od === a) poslani.push(javno(z.za))
    }
    return { prijatelji: prij.filter(Boolean), dolazni: dolazni.filter(Boolean), poslani: poslani.filter(Boolean) }
  }

  function posaljiZahtjev({ auth, za }) {
    const a = provjeri(auth, 'prijatelj')
    trebaRacun(a)
    const b = k(za)
    if (!baza.korisnici[b]) throw greska('Korisnik ne postoji')
    if (a === b) throw greska('Ne možete dodati sami sebe')
    if (suPrijatelji(a, b)) return prijatelji(a)
    const obrnuti = baza.zahtjevi.find((z) => z.od === b && z.za === a && z.status === 'ceka')
    if (obrnuti) obrnuti.status = 'prihvacen' // oboje su se htjeli dodati
    else if (!baza.zahtjevi.some((z) => z.od === a && z.za === b)) baza.zahtjevi.push({ od: a, za: b, status: 'ceka', vrijeme: Date.now() })
    spremi()
    return prijatelji(a)
  }

  function prihvati({ auth, od }) {
    const a = provjeri(auth, 'prihvati')
    const z = baza.zahtjevi.find((x) => x.od === k(od) && x.za === a && x.status === 'ceka')
    if (!z) throw greska('Nema takvog zahtjeva')
    z.status = 'prihvacen'
    spremi()
    return prijatelji(a)
  }

  // ---------- Profil (vidljiv svima, za hakaton) ----------
  async function profil(adresa) {
    const a = k(adresa)
    const korisnik = javno(a)
    if (!korisnik) throw greska('Korisnik nema račun', 404)
    const { bodovi } = ugovori()
    const pecati = await pecatiOd(korisnik.adresa)
    return {
      korisnik,
      pecati,
      bodovi: (await bodovi.balanceOf(korisnik.adresa)).toString(),
      brojPrijatelja: prijatelji(a).prijatelji.length,
      skupine: Object.values(baza.skupine)
        .filter((s) => s.clanovi.includes(a))
        .map((s) => ({ id: s.id, naziv: s.naziv, rutaId: s.rutaId })),
    }
  }

  // ---------- Skupine i zajednički izazovi ----------
  function noviKod() {
    let kod
    do kod = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase()
    while (Object.values(baza.skupine).some((s) => s.kod === kod))
    return kod
  }

  function napraviSkupinu({ auth, naziv, rutaId, pozvani = [] }) {
    const a = provjeri(auth, 'skupina')
    trebaRacun(a)
    if (!rute.some((r) => r.id === rutaId)) throw greska('Nepoznata ruta')
    const n = String(naziv || '').trim().slice(0, 40)
    if (!n) throw greska('Upišite naziv skupine')
    // Izravno se mogu dodati samo prijatelji; ostali se pridružuju kodom
    const clanovi = [a, ...pozvani.map(k).filter((p) => p !== a && suPrijatelji(a, p))]
    const id = crypto.randomUUID()
    baza.skupine[id] = { id, naziv: n, rutaId, kreator: a, clanovi: [...new Set(clanovi)], kod: noviKod(), kreirana: Date.now(), nagrade: {} }
    spremi()
    return { id }
  }

  function pridruzi({ auth, kod }) {
    const a = provjeri(auth, 'pridruzi')
    trebaRacun(a)
    const s = Object.values(baza.skupine).find((x) => x.kod === String(kod || '').trim().toUpperCase())
    if (!s) throw greska('Nema skupine s tim kodom')
    if (!s.clanovi.includes(a)) s.clanovi.push(a)
    spremi()
    return { id: s.id }
  }

  function mojeSkupine(adresa) {
    const a = k(adresa)
    return Object.values(baza.skupine)
      .filter((s) => s.clanovi.includes(a))
      .sort((x, y) => y.kreirana - x.kreirana)
      .map((s) => ({ id: s.id, naziv: s.naziv, rutaId: s.rutaId, brojClanova: s.clanovi.length }))
  }

  function izracunajIzazove(s, ruta, pecatiNaRuti) {
    const L = ruta.lokaliteti
    const clanovi = s.clanovi
    const unija = new Set(clanovi.flatMap((c) => pecatiNaRuti[c]))
    const n = clanovi.length
    const zajedno = n >= 2 // izazovi su zajednički: potrebna su barem 2 člana
    const defs = [
      { id: 'zajednicki-start', naslov: 'Zajednički početak', opis: 'Svi članovi posjetite prvi lokalitet rute.', lokalitetId: L[0],
        trenutno: clanovi.filter((c) => pecatiNaRuti[c].includes(L[0])).length, cilj: n },
      { id: 'pola-rute', naslov: 'Pola puta', opis: 'Zajedno pokrijte barem pola lokaliteta rute.',
        trenutno: unija.size, cilj: Math.ceil(L.length / 2) },
      { id: 'nitko-ne-zaostaje', naslov: 'Nitko ne zaostaje', opis: 'Svaki član skupi barem 2 pečata na ruti.',
        trenutno: clanovi.filter((c) => pecatiNaRuti[c].length >= 2).length, cilj: n },
      { id: 'cijela-ruta', naslov: 'Cijela ruta', opis: 'Zajedno obiđite sve lokalitete rute.',
        trenutno: unija.size, cilj: L.length },
    ]
    return defs.map((d) => ({
      ...d,
      trenutno: Math.min(d.trenutno, d.cilj),
      gotovo: zajedno && d.trenutno >= d.cilj,
      nagradaBodova: Number(NAGRADA_IZAZOVA),
      nagrada: s.nagrade[d.id] ?? null,
    }))
  }

  async function dodijeliNagrade(s, izazovi) {
    const novi = izazovi.filter((i) => i.gotovo && !s.nagrade[i.id])
    if (!novi.length) return
    for (const i of novi) s.nagrade[i.id] = { status: 'u tijeku' }
    spremi()
    const { bodovi } = ugovori()
    for (const i of novi) {
      try {
        const txovi = await uRedu(async () => {
          const out = []
          for (const c of s.clanovi) {
            const rc = await (await bodovi.dodijeli(baza.korisnici[c].adresa, NAGRADA_IZAZOVA)).wait()
            out.push(rc.hash)
          }
          return out
        })
        s.nagrade[i.id] = { status: 'dodijeljeno', tx: txovi[0], explorer: explorer(txovi[0]), vrijeme: Date.now() }
      } catch (e) {
        delete s.nagrade[i.id] // pokušat će se ponovno pri sljedećem otvaranju
        console.error('Nagrada nije dodijeljena:', e.shortMessage || e.message)
      }
    }
    spremi()
  }

  async function skupina(id, tko) {
    const s = baza.skupine[id]
    if (!s) throw greska('Skupina ne postoji', 404)
    if (tko && !s.clanovi.includes(k(tko))) throw greska('Niste član ove skupine', 403)
    const ruta = rute.find((r) => r.id === s.rutaId)
    const pecatiNaRuti = {}
    const clanovi = []
    for (const c of s.clanovi) {
      const svi = await pecatiOd(baza.korisnici[c].adresa)
      // broje se pečati na ruti skupljeni nakon osnivanja skupine
      pecatiNaRuti[c] = [...new Set(svi.filter((p) => p.vrijeme >= s.kreirana - 60_000 && ruta.lokaliteti.includes(p.lokalitetId)).map((p) => p.lokalitetId))]
      clanovi.push({ ...javno(c), pecati: pecatiNaRuti[c], ukupnoPecata: svi.length })
    }
    let izazovi = izracunajIzazove(s, ruta, pecatiNaRuti)
    await dodijeliNagrade(s, izazovi)
    izazovi = izracunajIzazove(s, ruta, pecatiNaRuti)
    return { id: s.id, naziv: s.naziv, rutaId: s.rutaId, kod: s.kod, kreator: javno(s.kreator), kreirana: s.kreirana, clanovi, izazovi }
  }

  // ---------- Objave (slike i opisi s lokaliteta) ----------
  const putSlika = path.join(dir, 'data', 'slike')
  const javnaObjava = (o) => ({
    id: o.id,
    lokalitetId: o.lokalitetId,
    opis: o.opis,
    slika: o.slika ? `/api/slike/${o.slika}` : null,
    vrijeme: o.vrijeme,
    autor: javno(o.autor),
  })

  async function objavi({ auth, lokalitetId, opis, slika }) {
    const a = provjeri(auth, 'objava')
    trebaRacun(a)
    const id = Number(lokalitetId)
    if (!Number.isInteger(id) || id < 1 || id > 1000) throw greska('Neispravan lokalitet')
    const tekst = String(opis || '').trim().slice(0, 200)
    if (!tekst) throw greska('Upišite kratki opis')
    // Objavljivati mogu samo provjereni posjetitelji: pečat lokaliteta na blockchainu
    const { pecat } = ugovori()
    if ((await pecat.pecatTurista(baza.korisnici[a].adresa, id)) === 0n) throw greska('Objaviti mogu samo posjetitelji s pečatom ovog lokaliteta', 403)
    let datoteka = null
    if (slika) {
      const m = String(slika).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)
      if (!m) throw greska('Slika mora biti JPEG')
      const bajtovi = Buffer.from(m[1], 'base64')
      if (bajtovi.length > 1_200_000) throw greska('Slika je prevelika')
      if (bajtovi[0] !== 0xff || bajtovi[1] !== 0xd8) throw greska('Neispravna slika')
      fs.mkdirSync(putSlika, { recursive: true })
      datoteka = `${crypto.randomUUID()}.jpg`
      fs.writeFileSync(path.join(putSlika, datoteka), bajtovi)
    }
    const o = { id: crypto.randomUUID(), autor: a, lokalitetId: id, opis: tekst, slika: datoteka, vrijeme: Date.now() }
    baza.objave.push(o)
    spremi()
    return javnaObjava(o)
  }

  function objave(upit) {
    const lok = upit.get('lokalitet')
    const autor = upit.get('autor')
    return baza.objave
      .filter((o) => (!lok || o.lokalitetId === Number(lok)) && (!autor || o.autor === k(autor)) && baza.korisnici[o.autor])
      .sort((x, y) => y.vrijeme - x.vrijeme)
      .slice(0, 100)
      .map(javnaObjava)
  }

  function obrisiObjavu({ auth, id }) {
    const a = provjeri(auth, 'obrisi-objavu')
    const i = baza.objave.findIndex((o) => o.id === id && o.autor === a)
    if (i === -1) throw greska('Objava ne postoji', 404)
    const [o] = baza.objave.splice(i, 1)
    if (o.slika) fs.rmSync(path.join(putSlika, o.slika), { force: true })
    spremi()
    return { ok: true }
  }

  // ---------- Trgovina za profil: okviri, pozadine i titule za bodove ----------
  const TRGOVINA = JSON.parse(fs.readFileSync(path.join(dir, '..', 'src', 'data', 'trgovina.json'), 'utf8'))
  const opisKupnje = (p) => `Trgovina: ${p.naziv}`

  function mojaTrgovina(adresa) {
    const u = baza.korisnici[k(adresa)]
    return { kupljeno: u?.kupljeno ?? [], opremljeno: u?.opremljeno ?? {} }
  }

  // Turist je potpisao bon (EIP-712) za iznos = cijena; backend ga šalje na blockchain (bodovi se spaljuju)
  async function kupi({ auth, predmetId, bon, potpis }) {
    const a = provjeri(auth, 'kupi')
    trebaRacun(a)
    const u = baza.korisnici[a]
    const p = TRGOVINA.predmeti.find((x) => x.id === predmetId)
    if (!p) throw greska('Nepoznat predmet')
    if ((u.kupljeno ?? []).includes(p.id)) throw greska('Već imate ovaj predmet')
    if (!bon || k(bon.turist) !== a || k(bon.partner) !== k(TRGOVINA.adresa) || Number(bon.iznos) !== p.cijena || bon.pogodnost !== opisKupnje(p))
      throw greska('Bon ne odgovara predmetu')
    const { bodovi } = ugovori()
    await uRedu(async () => {
      // trgovina je "partner" programa vjernosti; registrira se automatski pri prvoj kupnji
      if (!(await bodovi.hasRole(await bodovi.PARTNER_ROLE(), TRGOVINA.adresa))) {
        await (await bodovi.dodajPartnera(TRGOVINA.adresa, TRGOVINA.naziv)).wait()
      }
    })
    const tx = await uRedu(async () => {
      try {
        const rc = await (await bodovi.iskoristiPotpisom(u.adresa, TRGOVINA.adresa, BigInt(p.cijena), bon.pogodnost, BigInt(bon.rok), potpis)).wait()
        return rc.hash
      } catch (e) {
        const ime = e.revert?.name
        throw greska(ime === 'ERC20InsufficientBalance' ? 'Nemate dovoljno bodova' : ime === 'NeispravanPotpis' ? 'Bon nije ispravan ili je već iskorišten' : e.shortMessage || e.message)
      }
    })
    u.kupljeno = [...(u.kupljeno ?? []), p.id]
    u.opremljeno = { ...(u.opremljeno ?? {}), [p.vrsta]: p.id } // novi predmet se odmah oprema
    spremi()
    return { korisnik: javno(a), ...mojaTrgovina(a), tx, explorer: explorer(tx) }
  }

  function opremi({ auth, vrsta, predmetId }) {
    const a = provjeri(auth, 'opremi')
    trebaRacun(a)
    const u = baza.korisnici[a]
    if (!['okvir', 'pozadina', 'titula'].includes(vrsta)) throw greska('Nepoznata vrsta')
    if (predmetId && !(u.kupljeno ?? []).includes(predmetId)) throw greska('Najprije kupite predmet')
    u.opremljeno = { ...(u.opremljeno ?? {}), [vrsta]: predmetId || null }
    spremi()
    return { korisnik: javno(a), ...mojaTrgovina(a) }
  }

  // ---------- Usmjeravanje ----------
  return async function obradi(metoda, put, upit, tijelo) {
    let m
    if (metoda === 'GET' && (m = put.match(/^\/api\/racun\/(0x[0-9a-fA-F]{40})$/))) {
      const u = javno(m[1])
      if (!u) throw greska('Nema računa', 404)
      return u
    }
    if (metoda === 'POST' && put === '/api/racun') return napraviRacun(await tijelo())
    if (metoda === 'POST' && put === '/api/prijava') return prijava(await tijelo())
    if (metoda === 'GET' && put === '/api/korisnici') return trazi(upit.get('q'), upit.get('ja'))
    if (metoda === 'GET' && (m = put.match(/^\/api\/prijatelji\/(0x[0-9a-fA-F]{40})$/))) return prijatelji(m[1])
    if (metoda === 'POST' && put === '/api/prijatelji/zahtjev') return posaljiZahtjev(await tijelo())
    if (metoda === 'POST' && put === '/api/prijatelji/prihvati') return prihvati(await tijelo())
    if (metoda === 'GET' && (m = put.match(/^\/api\/profil\/(0x[0-9a-fA-F]{40})$/))) return profil(m[1])
    if (metoda === 'POST' && put === '/api/skupine') return napraviSkupinu(await tijelo())
    if (metoda === 'POST' && put === '/api/skupine/pridruzi') return pridruzi(await tijelo())
    if (metoda === 'GET' && put === '/api/skupine') return mojeSkupine(upit.get('clan') || '')
    if (metoda === 'GET' && (m = put.match(/^\/api\/skupine\/([0-9a-f-]{36})$/))) return skupina(m[1], upit.get('ja'))
    if (metoda === 'GET' && (m = put.match(/^\/api\/trgovina\/(0x[0-9a-fA-F]{40})$/))) return mojaTrgovina(m[1])
    if (metoda === 'POST' && put === '/api/trgovina/kupi') return kupi(await tijelo())
    if (metoda === 'POST' && put === '/api/trgovina/opremi') return opremi(await tijelo())
    if (metoda === 'POST' && put === '/api/objave') return objavi(await tijelo())
    if (metoda === 'GET' && put === '/api/objave') return objave(upit)
    if (metoda === 'POST' && put === '/api/objave/obrisi') return obrisiObjavu(await tijelo())
    return undefined
  }
}

export { AVATARI }
