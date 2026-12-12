import { useEffect, useState } from 'react'
import { RUTE, lokalitet } from '../data/lokaliteti'
import { citajObjave, citajProfil, type ObjavaServer, type Profil } from '../data/drustveno'
import { razina } from '../data/razine'
import { klasaOkvira, klasaPozadine, titula } from '../data/trgovina'
import { Ikona } from '../components/Ikona'
import { PecatiMreza } from '../components/PecatiMreza'

const datum = (ms: number) => new Date(ms).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' })

// Profil prijatelja: pečati (s blockchaina), razina i putovanja
export function ProfilKorisnika({ adresa, onNatrag, onOtvoriSkupinu }: { adresa: string; onNatrag: () => void; onOtvoriSkupinu: (id: string) => void }) {
  const [p, setP] = useState<Profil | null>(null)
  const [greska, setGreska] = useState<string | null>(null)
  const [objave, setObjave] = useState<ObjavaServer[]>([])
  const [povecana, setPovecana] = useState<ObjavaServer | null>(null)

  useEffect(() => {
    citajProfil(adresa).then(setP).catch((e: Error) => setGreska(e.message))
    citajObjave({ autor: adresa }).then(setObjave).catch(() => {})
  }, [adresa])

  if (greska) return <div className="ekran"><button className="natrag" onClick={onNatrag}>‹ Natrag</button><p className="greska">{greska}</p></div>
  if (!p) return <div className="ekran"><p className="napomena">Učitavam profil…</p></div>

  const { naziv } = razina(p.pecati.length)
  // Putovanja: pečati i objave (fotografije) grupirani po danu, najnovije prvo
  const poDanu = new Map<string, { vrijeme: number; pecati: typeof p.pecati; objave: ObjavaServer[] }>()
  const dan = (ms: number) => {
    const d = datum(ms)
    if (!poDanu.has(d)) poDanu.set(d, { vrijeme: ms, pecati: [], objave: [] })
    const x = poDanu.get(d)!
    x.vrijeme = Math.max(x.vrijeme, ms)
    return x
  }
  for (const x of p.pecati) dan(x.vrijeme).pecati.push(x)
  for (const o of objave) dan(o.vrijeme).objave.push(o)
  const dani = [...poDanu].sort((a, b) => b[1].vrijeme - a[1].vrijeme)

  return (
    <div className="ekran">
      <button className="natrag" onClick={onNatrag}>‹ Natrag</button>
      <header className={`profil-zaglavlje ${klasaPozadine(p.korisnik.opremljeno)}`}>
        <span className={`avatar velik ${klasaOkvira(p.korisnik.opremljeno)}`}>{p.korisnik.avatar}</span>
        <div>
          <h1>{p.korisnik.ime}</h1>
          {titula(p.korisnik.opremljeno) && <span className="titula">{titula(p.korisnik.opremljeno)}</span>}
          <p>@{p.korisnik.korisnickoIme} · {naziv}</p>
        </div>
      </header>

      <div className="lanac-brojke">
        <div><b>{p.pecati.length}</b><small>NFT pečata</small></div>
        <div><b>{p.bodovi}</b><small>bodova</small></div>
        <div><b>{objave.length}</b><small>objava</small></div>
      </div>

      {p.pecati.length > 0 && (
        <>
          <h2 className="naslov-sekcije">Pečati</h2>
          <PecatiMreza pecati={p.pecati} adresa={p.korisnik.adresa} ime={p.korisnik.ime.split(' ')[0]} />
        </>
      )}

      <h2 className="naslov-sekcije">Putovanja</h2>
      {dani.length === 0 && <p className="napomena">Još nema putovanja.</p>}
      <ol className="vremenska-crta">
        {dani.map(([d, x]) => (
          <li key={d}>
            <strong>{d}</strong>
            <span className="mjesta">
              {[...new Set([...x.pecati.map((q) => q.lokalitetId), ...x.objave.map((o) => o.lokalitetId)].map((id) => lokalitet(id).mjesto))].join(', ')}
            </span>
            {x.pecati.length > 0 && (
              <div className="pecati-red">
                {x.pecati.map((q) => (
                  <span key={q.tx} className="mini-pecat" title={lokalitet(q.lokalitetId).naziv}>
                    <Ikona tip={lokalitet(q.lokalitetId).ikona} velicina={28} />
                    <small>{lokalitet(q.lokalitetId).naziv}</small>
                  </span>
                ))}
              </div>
            )}
            {x.objave.length > 0 && (
              <div className="profil-objave">
                {x.objave.map((o) => (
                  <button key={o.id} className="profil-objava" onClick={() => setPovecana(o)}>
                    {o.slika ? <img src={o.slika} alt={lokalitet(o.lokalitetId).naziv} /> : <span className="bez-slike">💬</span>}
                    <span>
                      <b>{lokalitet(o.lokalitetId).naziv}</b>
                      <small>{o.opis}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>

      {p.skupine.length > 0 && (
        <>
          <h2 className="naslov-sekcije">Skupine</h2>
          <ul className="korisnici">
            {p.skupine.map((s) => (
              <li key={s.id}>
                <button className="korisnik-red" onClick={() => onOtvoriSkupinu(s.id)}>
                  <span className="avatar">👥</span>
                  <span><strong>{s.naziv}</strong><small>{RUTE.find((r) => r.id === s.rutaId)?.naziv}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="napomena">Pečati su pročitani izravno s blockchaina: ne mogu se lažirati.</p>

      {povecana && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setPovecana(null)}>
          <div className="modal-sadrzaj objava-velika" onClick={(e) => e.stopPropagation()}>
            {povecana.slika && <img src={povecana.slika} alt={lokalitet(povecana.lokalitetId).naziv} />}
            <h2>{lokalitet(povecana.lokalitetId).naziv}</h2>
            <p>{povecana.opis}</p>
            <small className="napomena">{p.korisnik.avatar} {p.korisnik.ime} · {datum(povecana.vrijeme)}</small>
            <button className="gumb" onClick={() => setPovecana(null)}>Zatvori</button>
          </div>
        </div>
      )}
    </div>
  )
}
