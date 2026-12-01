// Codes de classe et codes enfant (sauvegarde en ligne ; spec
// docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.2).
// Alphabet sans signes ambigus à recopier : ni 0/O, ni 1/I/L.
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CLASS_CODE_LENGTH = 6
export const CHILD_CODE_LENGTH = 8

// Code au hasard ; random injectable (tests), valeurs dans [0, 1)
export function generateCode(length, random = Math.random) {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]
  }
  return code
}

// Saisie d'un enfant ou d'un parent : majuscules, sans espaces ni tirets
export const normalizeCode = (input) => String(input ?? '').toUpperCase().replace(/[\s-]/g, '')

export const isValidCode = (code, length) =>
  typeof code === 'string' && code.length === length && [...code].every(c => CODE_ALPHABET.includes(c))
