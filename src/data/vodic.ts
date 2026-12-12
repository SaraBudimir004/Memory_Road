import type { Lokalitet } from './lokaliteti'

// Audio vodič: tekst priče (s backenda, kasnije iz LLM-a) + čitanje naglas glasom uređaja (Web Speech API).

export async function pricaZa(l: Lokalitet, nacin: 'voznja' | 'tura', udaljenostKm?: number): Promise<string> {
  try {
    const r = await fetch('/api/vodic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ naziv: l.naziv, mjesto: l.mjesto, povijest: l.povijest, savjet: l.savjet, nacin, udaljenostKm }),
    })
    if (!r.ok) throw new Error()
    return (await r.json()).tekst as string
  } catch {
    // bez backenda: lokalni tekst
    const uvod = nacin === 'voznja' && udaljenostKm != null && udaljenostKm >= 0.3 ? `Za otprilike ${udaljenostKm.toFixed(1).replace('.', ',')} kilometara nailazite na ` : ''
    return `${uvod}${l.naziv}, ${l.mjesto}. ${l.povijest} Savjet za posjet: ${l.savjet}`
  }
}

export const govorPodrzan = () => typeof window !== 'undefined' && 'speechSynthesis' in window

// Najbolji dostupni glas: hrvatski, pa srodni jezici, pa zadani
function glas(): SpeechSynthesisVoice | undefined {
  const glasovi = window.speechSynthesis.getVoices()
  for (const jezik of ['hr', 'bs', 'sr', 'sl']) {
    const g = glasovi.find((v) => v.lang.toLowerCase().startsWith(jezik))
    if (g) return g
  }
  return undefined
}

export function imaHrvatskiGlas() {
  return govorPodrzan() && window.speechSynthesis.getVoices().some((v) => /^(hr|bs|sr)/i.test(v.lang))
}

export function govori(tekst: string, onKraj?: () => void) {
  if (!govorPodrzan()) return onKraj?.()
  const s = window.speechSynthesis
  s.cancel()
  const u = new SpeechSynthesisUtterance(tekst)
  const g = glas()
  if (g) u.voice = g
  u.lang = g?.lang ?? 'hr-HR'
  u.rate = 0.98
  u.onend = () => onKraj?.()
  u.onerror = () => onKraj?.()
  s.speak(u)
}

export function utisaj() {
  if (govorPodrzan()) window.speechSynthesis.cancel()
}

// Chrome učitava popis glasova s odgodom
if (govorPodrzan()) window.speechSynthesis.getVoices()
