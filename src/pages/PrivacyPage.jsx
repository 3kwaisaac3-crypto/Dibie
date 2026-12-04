import React from 'react'
import { useAppStore } from '../stores/appStore'
import '../styles/PrivacyPage.css'

// Page « Données personnelles » (sauvegarde en ligne, lot 0 ; spec
// docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.6).
// BROUILLON : à faire relire par un juriste (loi camerounaise de 2024 sur les
// données personnelles) avant le pilote.
const SECTIONS = [
  {
    fr: ['Ce qui est collecté', 'Seulement si le profil rejoint une classe : pseudonyme, niveau, classe et scores des parties. À la création d’une classe, l’enseignant indique l’école de la classe : nom, ville, région, département, arrondissement et type. Jamais de vrai nom, de photo, de numéro de téléphone ni d’adresse de l’enfant. Choisis un pseudonyme : n’écris pas ton vrai nom.'],
    en: ['What is collected', 'Only if the profile joins a class: nickname, level, class and game scores. When creating a class, the teacher gives the school of the class: name, town, region, division, subdivision and type. Never a real name, photo, phone number or home address of the child. Choose a nickname: do not write your real name.']
  },
  {
    fr: ['Qui le voit', 'L’enseignant de la classe ; le parent qui a reçu le code enfant ; Isaac (Dibiè), pour analyser le pilote. Personne d’autre. L’école de la classe n’est vue que par l’enseignant et Isaac. Toute personne à qui ce code est confié peut suivre l’enfant (10 téléphones au plus) : ne le donnez qu’aux parents.'],
    en: ['Who sees it', 'The class teacher; the parent who received the child code; Isaac (Dibiè), to analyse the pilot. Nobody else. The school of the class is seen only by the teacher and Isaac. Anyone given this code can follow the child (10 phones at most): give it only to the parents.']
  },
  {
    fr: ['Combien de temps', 'Les données sont gardées jusqu’à la fin de l’année scolaire 2026-2027, puis supprimées, sauf accord renouvelé de l’école.'],
    en: ['How long', 'Data is kept until the end of the 2026-2027 school year, then deleted, unless the school renews its agreement.']
  },
  {
    fr: ['Demander la suppression', 'Demandez à l’enseignant de retirer l’élève de sa classe : ses scores en ligne sont alors supprimés. Vous pouvez aussi écrire à isaac@dibie.cm. Le parent peut retirer l’enfant de son téléphone : il ne le suit alors plus.'],
    en: ['Asking for deletion', 'Ask the teacher to remove the pupil from the class: their online scores are then deleted. You can also write to isaac@dibie.cm. A parent can remove the child from their phone and then no longer follows them.']
  },
  {
    fr: ['Sans classe', 'Un profil qui ne rejoint aucune classe reste seulement sur ce téléphone : rien n’est envoyé.'],
    en: ['Without a class', 'A profile that joins no class stays only on this phone: nothing is sent.']
  }
]

export default function PrivacyPage() {
  const { language, closePrivacy } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)

  return (
    <div className="privacy">
      <div className="privacy__container">
        <h1>{t('Données personnelles', 'Personal data')}</h1>
        <p className="privacy__draft" role="note">
          {t('Brouillon à faire relire par un juriste.', 'Draft to be reviewed by a lawyer.')}
        </p>
        {SECTIONS.map(section => {
          const [title, text] = section[language === 'fr' ? 'fr' : 'en']
          return (
            <section key={section.fr[0]} className="privacy__section">
              <h2>{title}</h2>
              <p>{text}</p>
            </section>
          )
        })}
        <button className="privacy__back" onClick={closePrivacy}>{t('Retour', 'Back')}</button>
      </div>
    </div>
  )
}
