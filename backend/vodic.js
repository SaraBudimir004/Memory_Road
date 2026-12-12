// Audio vodič: tekst koji aplikacija čita naglas dok vozite ili hodate.
// POČETNA IMPLEMENTACIJA: ako je u backend/.env postavljen LLM_API_KEY, priču piše jezični model
// (zadano: Anthropic Claude API). Bez ključa vraća se tekst sastavljen iz podataka o lokalitetu.
//
// .env primjer:
//   LLM_API_KEY=sk-ant-...
//   LLM_MODEL=claude-sonnet-5-5

const KLJUC = process.env.LLM_API_KEY
const MODEL = process.env.LLM_MODEL || 'claude-sonnet-5-5'
const predmemorija = new Map() // ista priča se ne generira dvaput

const greska = (poruka, status = 400) => Object.assign(new Error(poruka), { status })
const ocisti = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

function uvod(nacin, udaljenostKm) {
  if (nacin !== 'voznja' || udaljenostKm == null) return ''
  if (udaljenostKm < 0.3) return 'Upravo ste stigli do mjesta: '
  return `Za otprilike ${udaljenostKm.toFixed(1).replace('.', ',')} kilometara nailazite na `
}

// Bez LLM-a: jednostavna, ali prirodna priča iz postojećih podataka
function predlozak({ naziv, mjesto, povijest, savjet, nacin, udaljenostKm }) {
  return `${uvod(nacin, udaljenostKm)}${naziv}, ${mjesto}. ${povijest} Savjet za posjet: ${savjet}`
}

async function izLLM(p) {
  const sustav =
    'Ti si topao i duhovit lokalni turistički vodič u Hercegovini. Pišeš tekst koji će se čitati naglas ' +
    'putnicima u autu ili u šetnji. Piši na hrvatskom, u 4 do 6 kratkih rečenica, bez nabrajanja i bez emotikona. ' +
    'Drži se činjenica iz zadanih podataka i ne izmišljaj godine, imena ni brojke. Završi jednim praktičnim savjetom.'
  const korisnik =
    `Lokalitet: ${p.naziv} (${p.mjesto})\nPodaci: ${p.povijest}\nSavjet: ${p.savjet}\n` +
    (p.nacin === 'voznja' && p.udaljenostKm != null
      ? `Putnici se voze i lokalitet je udaljen oko ${p.udaljenostKm.toFixed(1)} km. Počni najavom da se približavaju.`
      : 'Putnici upravo stoje ispred lokaliteta.')
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KLJUC, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: 500, system: sustav, messages: [{ role: 'user', content: korisnik }] }),
    signal: AbortSignal.timeout(20000),
  })
  if (!r.ok) throw new Error(`LLM greška ${r.status}`)
  const j = await r.json()
  return j.content?.map((c) => c.text ?? '').join('').trim()
}

export async function pricaVodica(tijelo) {
  const p = {
    naziv: ocisti(tijelo.naziv, 80),
    mjesto: ocisti(tijelo.mjesto, 60),
    povijest: ocisti(tijelo.povijest, 1500),
    savjet: ocisti(tijelo.savjet, 300),
    nacin: tijelo.nacin === 'voznja' ? 'voznja' : 'tura',
    udaljenostKm: Number.isFinite(Number(tijelo.udaljenostKm)) ? Number(tijelo.udaljenostKm) : null,
  }
  if (!p.naziv || !p.povijest) throw greska('Nedostaju podaci o lokalitetu')
  if (!KLJUC) return { tekst: predlozak(p), izvor: 'predlozak' }

  // udaljenost se zaokružuje da predmemorija ima smisla
  const kljuc = JSON.stringify({ ...p, udaljenostKm: p.udaljenostKm == null ? null : Math.round(p.udaljenostKm) })
  if (predmemorija.has(kljuc)) return { tekst: predmemorija.get(kljuc), izvor: 'llm' }
  try {
    const tekst = await izLLM(p)
    if (!tekst) throw new Error('Prazan odgovor')
    predmemorija.set(kljuc, tekst)
    return { tekst, izvor: 'llm' }
  } catch (e) {
    console.error('Audio vodič: LLM nije dostupan, koristim predložak.', e.message)
    return { tekst: predlozak(p), izvor: 'predlozak' }
  }
}

export const imaLLM = () => Boolean(KLJUC)
