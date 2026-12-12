import { CILJ } from '../data/lokaliteti'
import type { Stanje } from '../data/stanje'
import { useEffect, useState } from 'react'
import { PecatiMreza } from '../components/PecatiMreza'
import { useRacun } from '../data/racun'
import { razina } from '../data/razine'
import { citajPutovnicu, novcanikTurista, skrati, type PutovnicaNaLancu } from '../data/blockchain'


export function Putovnica({ stanje, demo, setDemo, ugradeno, onOtvoriLokalitet }: { stanje: Stanje; demo: boolean; setDemo: (v: boolean) => void; ugradeno?: boolean; onOtvoriLokalitet?: (id: number) => void }) {
  const adresa = novcanikTurista()
  const racun = useRacun()
  const [lanac, setLanac] = useState<PutovnicaNaLancu | null>(null)
  const [greskaLanca, setGreskaLanca] = useState<string | null>(null)
  const { sinkroniziraj } = stanje

  useEffect(() => {
    let aktivno = true
    citajPutovnicu(adresa)
      .then((p) => {
        if (!aktivno) return
        setLanac(p)
        setGreskaLanca(null)
        sinkroniziraj(p.pecati)
      })
      .catch((e: Error) => aktivno && setGreskaLanca(e.message))
    return () => {
      aktivno = false
    }
  }, [adresa, stanje.pecati.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const znacke = stanje.pecati.length + (stanje.pecati.length >= CILJ ? 1 : 0)
  const { trenutna, sljedeca } = razina(znacke)
  const xp = stanje.pecati.length * 10 + (stanje.pecati.length >= CILJ ? 100 : 0) + stanje.objave.filter((o) => !o.primjer).length * 5

  return (
    <div className={ugradeno ? 'putovnica-nova' : 'ekran putovnica-nova'}>
      <section className="razina-kartica">
        <div className="razina-vrh">
          <h2>Razina: {trenutna?.naziv ?? 'Novi putnik'}</h2>
          <span>{xp} XP</span>
        </div>
        {sljedeca && (
          <div className="napredak-traka"><div style={{ width: `${(znacke / sljedeca.min) * 100}%` }} /></div>
        )}
        <p>{sljedeca ? `Još ${sljedeca.min - znacke} do razine ${sljedeca.naziv}` : 'Najviša razina!'}</p>
      </section>

      <h2 className="naslov-sekcije">Pečati</h2>
      <PecatiMreza
        pecati={stanje.pecati.map((p) => ({ lokalitetId: p.lokalitetId, vrijeme: new Date(p.datum).getTime() }))}
        sviLokaliteti
        adresa={racun?.adresa}
        onOtvoriLokalitet={onOtvoriLokalitet}
      />

      <h2 className="naslov-sekcije">Regije</h2>
      <div className="pecati">
        <div className={`pecat regija-pecat ${stanje.pecati.length >= CILJ ? 'osvojen' : ''}`}>
          <b>HERCEGOVINA</b>
          <small>{Math.min(stanje.pecati.length, CILJ)}/{CILJ}</small>
        </div>
        <div className="pecat zakljucan"><b>BiH</b><small>0/5 gradova</small></div>
        <div className="pecat zakljucan"><b>EUROPA</b><small>0/5 država</small></div>
      </div>

      <section className="kartica lanac-kartica">
        <h2>Na blockchainu</h2>
        <p className="napomena">
          Novčanik: <code>{skrati(adresa)}</code> (kreiran automatski, bez seed fraze)
        </p>
        {lanac ? (
          <div className="lanac-brojke">
            <div><b>{lanac.pecati.length}</b><small>NFT pečata</small></div>
            <div><b>{lanac.bodovi}</b><small>bodova vjernosti</small></div>
            <div><b>{lanac.mreza}</b><small>mreža</small></div>
          </div>
        ) : (
          <p className="napomena">{greskaLanca ? `Blockchain nije dostupan: ${greskaLanca}` : 'Učitavam s blockchaina…'}</p>
        )}
      </section>

      <section className="kartica postavke">
        <label className="preklopnik">
          Demo način (pečat bez provjere GPS-a, za prezentaciju)
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
          <span aria-hidden="true" />
        </label>
        <button className="gumb" onClick={stanje.resetiraj}>Resetiraj lokalne pečate (blockchain ostaje)</button>
      </section>
    </div>
  )
}
