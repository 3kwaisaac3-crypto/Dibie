// Élèves d'une classe : lecture pour le tableau de bord de l'enseignant et
// suppression d'un élève (sauvegarde en ligne, lot 3 ; spec §5.6 et §5.8).
// Chaque fonction reçoit ctx = { auth, db, fb } (loadFirebase, ou un faux dans
// les tests) : aucun import de Firebase ici.
import { NETWORK_TIMEOUT_MS, withTimeout } from './teacherService.js'

// Élèves de la classe, par pseudonyme. Un seul document par élève : le résumé
// (`stats`) évite de lire tous les scores. Lecture depuis le serveur.
export async function listStudents(ctx, classId, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const snap = await withTimeout(fb.getDocsFromServer(fb.collection(db, 'classes', classId, 'students')), timeoutMs)
  return snap.docs
    .map(d => {
      const v = d.data()
      return {
        id: d.id, pseudonym: v.pseudonym, level: v.level, class: v.class ?? null, subsystem: v.subsystem,
        childCode: v.childCode, createdAt: v.createdAt ?? null, stats: v.stats ?? null
      }
    })
    .sort((a, b) => String(a.pseudonym).localeCompare(String(b.pseudonym), 'fr', { sensitivity: 'base' }))
}

// Supprime un élève : ses scores d'abord, par lots, puis dans un dernier lot
// atomique son code enfant et lui-même. Interrompue, elle se relance : les
// scores restants sont relus, et l'élève n'est jamais supprimé sans son code
// enfant ni l'inverse.
export async function deleteStudent(ctx, classId, student, { timeoutMs = NETWORK_TIMEOUT_MS, batchSize = 400 } = {}) {
  const { db, fb } = ctx
  const snap = await withTimeout(fb.getDocsFromServer(fb.collection(db, 'classes', classId, 'students', student.id, 'scores')), timeoutMs)
  for (let i = 0; i < snap.docs.length; i += batchSize) {
    const lot = fb.writeBatch(db)
    for (const d of snap.docs.slice(i, i + batchSize)) lot.delete(d.ref)
    await withTimeout(lot.commit(), timeoutMs)
  }
  const final = fb.writeBatch(db)
  final.delete(fb.doc(db, 'childCodes', student.childCode))
  final.delete(fb.doc(db, 'classes', classId, 'students', student.id))
  await withTimeout(final.commit(), timeoutMs)
  return { deletedScores: snap.docs.length }
}
