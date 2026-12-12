import { useCallback, useEffect, useMemo, useState } from 'react'
import { RUTE, lokalitet } from '../data/lokaliteti'
import { citajSkupinu, type SkupinaDetalji } from '../data/drustveno'
import { novcanikTurista, skrati } from '../data/blockchain'
import { KartaRute } from '../components/KartaRute'
import { klasaOkvira } from '../data/trgovina'

interface Props {
  id: string
  onNatrag: () => void
  onOtvoriLokalitet: (id: number) => void
  onOtvoriKorisnika: (adresa: string) => void
}

export function SkupinaEkran({ id, onNatrag, onOtvoriLokalitet, onOtvoriKorisnika }: Props) {
  const [s, setS] = useState<SkupinaDetalji | null>(null)
  const [greska, setGreska] = useState<string | null>(null)
  const [kopirano, setKopirano] = useState(false)
  const [osvjezi, setOsvjezi] = useState(0)

  useEffect(() => {
    let aktivno = true
    citajSkupinu(id)
      .then((x) => aktivno && (setS(x), setGreska(null)))
      .catch((e: Error) => aktivno && setGreska(e.message))
    return () => {
      aktivno = false
    }
  }, [id, osvjezi])

  const ruta = RUTE.find((r) => r.id === s?.rutaId)
  const tocke = useMemo(() => (ruta ? ruta.lokaliteti.map(lokalitet) : []), [ruta])
  const tkoJeBio = useMemo(() => {
    const m: Record<number, string[]> = {}
    for (const c of s?.clanovi ?? []) for (const l of c.pecati) (m[l] ??= []).push(c.avatar)
    return m
  }, [s])
  const imaPecat = useCallback((lid: number) => !!tkoJeBio[lid], [tkoJeBio])
  const ja = novcanikTurista().toLowerCase()

  async function kopiraj() {
    try {
      await navigator.clipboard.writeText(s!.kod)
      setKopirano(true)
      setTimeout(() => setKopirano(false), 1500)
    } catch {
      /* preglednik ne dopušta kopiranje */
    }
  }

  if (greska) return <div className="ekran"><button className="natrag" onClick={onNatrag}>‹ Natrag</button><p className="greska">{greska}</p></div>
  if (!s || !ruta) return <div className="ekran"><p className="napomena">Učitavam skupinu…</p></div>

  const rijeseno = s.izazovi.filter((i) => i.gotovo).length

  return (
    <div className="ekran ekran-ruta">
      <div className="ruta-zaglavlje">
        <button className="natrag" onClick={onNatrag}>‹ Natrag na skupine</button>
        <h1 className="ruta-naslov">{s.naziv.toUpperCase()}</h1>
        <p className="ruta-podnaslov">{ruta.naziv} · {s.clanovi.length} članova · {rijeseno}/{s.izazovi.length} izazova</p>
        <div className="kod-skupine">
          Kod za pridruživanje: <b>{s.kod}</b>
          <button className="gumb mali" onClick={kopiraj}>{kopirano ? 'Kopirano ✓' : 'Kopiraj'}</button>
        </div>
      </div>

      <div className="clanovi">
        {s.clanovi.map((c) => (
          <button key={c.adresa} className="clan" onClick={() => onOtvoriKorisnika(c.adresa)}>
            <span className={`avatar ${klasaOkvira(c.opremljeno)}`}>{c.avatar}</span>
            <strong>{c.adresa.toLowerCase() === ja ? 'Vi' : c.ime.split(' ')[0]}</strong>
            <small>{c.pecati.length}/{ruta.lokaliteti.length}</small>
          </button>
        ))}
      </div>

      <KartaRute tocke={tocke} oznake={ruta.oznake} isprekidano={ruta.nacin === 'autom'} imaPecat={imaPecat} onOdaberi={onOtvoriLokalitet} />

      <div className="ekran">
        <div className="naslov-red">
          <h2 className="naslov-sekcije">Zajednički izazovi</h2>
          <button className="gumb mali" onClick={() => setOsvjezi((x) => x + 1)}>↻ Osvježi</button>
        </div>
        {s.clanovi.length < 2 && <p className="napomena">Izazovi se rješavaju zajedno: pozovite barem jednog prijatelja (kod gore).</p>}
        <div className="izazovi">
          {s.izazovi.map((i) => (
            <section key={i.id} className={`kartica izazov ${i.gotovo ? 'gotov' : ''}`}>
              <div className="izazov-vrh">
                <strong>{i.gotovo ? '🏆 ' : ''}{i.naslov}</strong>
                <span className="izazov-nagrada">+{i.nagradaBodova} bod.</span>
              </div>
              <p>{i.opis}{i.lokalitetId ? ` (${lokalitet(i.lokalitetId).naziv})` : ''}</p>
              <div className="napredak-traka"><div style={{ width: `${(i.trenutno / i.cilj) * 100}%` }} /></div>
              <small>
                {i.trenutno}/{i.cilj}
                {i.nagrada?.tx && <> · ⛓ nagrada svakom članu {i.nagrada.explorer ? <a href={i.nagrada.explorer} target="_blank" rel="noreferrer">{skrati(i.nagrada.tx)}</a> : skrati(i.nagrada.tx)}</>}
              </small>
            </section>
          ))}
        </div>

        <h2 className="naslov-sekcije">Tko je gdje bio</h2>
        <ul className="popis tko-gdje">
          {tocke.map((l) => (
            <li key={l.id}>
              <button className="stavka" onClick={() => onOtvoriLokalitet(l.id)}>
                <span className="stavka-tekst"><strong>{l.naziv}</strong></span>
                <span className="avatari-mali">{tkoJeBio[l.id]?.join(' ') || '—'}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
