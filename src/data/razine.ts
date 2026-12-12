export const RAZINE = [
  { naziv: 'Znatiželjnik', min: 1 },
  { naziv: 'Šetač', min: 3 },
  { naziv: 'Istraživač', min: 6 },
  { naziv: 'Putopisac', min: 10 },
  { naziv: 'Hodočasnik baštine', min: 15 },
  { naziv: 'Karavandžija', min: 25 },
  { naziv: 'Svjetski putnik', min: 40 },
]

export function razina(znacke: number) {
  const trenutna = [...RAZINE].reverse().find((r) => znacke >= r.min)
  const sljedeca = RAZINE.find((r) => znacke < r.min)
  return { trenutna, sljedeca, naziv: trenutna?.naziv ?? 'Novi putnik' }
}
