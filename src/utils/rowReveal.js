// Delay para el efecto de carga escalonada (ver .row-reveal en index.css): cada fila entra un
// poco después que la anterior, pero se tapa en MAX_DELAY_ROWS para que una lista larga no tarde
// segundos en terminar de aparecer — de ahí para adelante todas entran juntas.
const STEP_MS = 30
const MAX_DELAY_ROWS = 12

export function rowRevealStyle(index) {
  return { animationDelay: `${Math.min(index, MAX_DELAY_ROWS) * STEP_MS}ms` }
}
