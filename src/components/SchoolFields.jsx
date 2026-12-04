import React from 'react'
import { useAppStore } from '../stores/appStore'
import { REGIONS, departmentsOf, districtsOf } from '../data/cameroun'
import { SCHOOL_TYPES, DISTRICT_ABSENT } from '../sync/school'

export const EMPTY_SCHOOL = { name: '', town: '', region: '', department: '', district: '', type: '' }

const TYPE_LABELS = {
  francophone: ['Francophone', 'French-speaking'],
  anglophone: ['Anglophone', 'English-speaking'],
  bilingue: ['Bilingue', 'Bilingual']
}

// Champs de l'école d'une classe (enseignant seulement). Les listes
// s'enchaînent : changer la région vide le département et l'arrondissement.
// idPrefix distingue les formulaires présents en même temps.
export default function SchoolFields({ value, onChange, idPrefix }) {
  const { language } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const set = (changes) => onChange({ ...value, ...changes })
  const id = (champ) => `${idPrefix}-${champ}`
  const choisir = t('Choisir…', 'Choose…')

  return (
    <>
      <label htmlFor={id('name')}>{t('Nom de l’école', 'School name')}</label>
      <input id={id('name')} type="text" maxLength={80} value={value.name} onChange={e => set({ name: e.target.value })} required />

      <label htmlFor={id('town')}>{t('Ville ou village', 'Town or village')}</label>
      <input id={id('town')} type="text" maxLength={60} value={value.town} onChange={e => set({ town: e.target.value })} required />

      <label htmlFor={id('region')}>{t('Région', 'Region')}</label>
      <select id={id('region')} value={value.region} onChange={e => set({ region: e.target.value, department: '', district: '' })} required>
        <option value="">{choisir}</option>
        {REGIONS.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
      </select>

      <label htmlFor={id('department')}>{t('Département', 'Division')}</label>
      <select id={id('department')} value={value.department} onChange={e => set({ department: e.target.value, district: '' })} required disabled={!value.region}>
        <option value="">{choisir}</option>
        {departmentsOf(value.region).map(d => <option key={d} value={d}>{d}</option>)}
      </select>

      <label htmlFor={id('district')}>{t('Arrondissement', 'Subdivision')}</label>
      <select id={id('district')} value={value.district ?? DISTRICT_ABSENT} onChange={e => set({ district: e.target.value })} required disabled={!value.department}>
        <option value="">{choisir}</option>
        {districtsOf(value.region, value.department).map(a => <option key={a} value={a}>{a}</option>)}
        <option value={DISTRICT_ABSENT}>{t('Absent de la liste', 'Not in the list')}</option>
      </select>

      <label htmlFor={id('type')}>{t('Type d’école', 'School type')}</label>
      <select id={id('type')} value={value.type} onChange={e => set({ type: e.target.value })} required>
        <option value="">{choisir}</option>
        {SCHOOL_TYPES.map(type => <option key={type} value={type}>{t(...TYPE_LABELS[type])}</option>)}
      </select>
    </>
  )
}
