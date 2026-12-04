// École d'une classe : nettoyage et validation de la saisie de l'enseignant
// (docs/superpowers/specs/2026-12-04-ecole-des-classes-design.md). Mêmes limites
// que les règles Firestore.
import { REGIONS, departmentsOf, districtsOf } from '../data/cameroun.js'

export const SCHOOL_TYPES = ['francophone', 'anglophone', 'bilingue']
// Valeur de la liste quand l'arrondissement n'y figure pas
export const DISTRICT_ABSENT = 'absent'

const texte = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
const refus = () => Object.assign(new Error('École incomplète'), { code: 'invalid-school' })

export function cleanSchool(input) {
  if (!input) throw refus()
  const school = {
    name: texte(input.name, 80),
    town: texte(input.town, 60),
    region: input.region,
    department: input.department,
    district: input.district && input.district !== DISTRICT_ABSENT ? input.district : null,
    type: input.type
  }
  const valide = school.name && school.town &&
    REGIONS.some(r => r.name === school.region) &&
    departmentsOf(school.region).includes(school.department) &&
    (school.district === null || districtsOf(school.region, school.department).includes(school.district)) &&
    SCHOOL_TYPES.includes(school.type)
  if (!valide) throw refus()
  return school
}
