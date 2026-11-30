// Ceros a la izquierda en campos de número: al entrar a uno con 0, el 0 queda seleccionado y el
// primer dígito lo reemplaza, en vez de quedar "05". Se registra una sola vez en main.jsx y
// aplica a cualquier <input type="number"> o inputMode="decimal"/"numeric" de toda la app
// (cantidades, stock, días, CampoDinero...). Mismo patrón que el proyecto brangcol.
export function sinCerosALaIzquierda() {
  document.addEventListener('focusin', (evento) => {
    const campo = evento.target
    if (!(campo instanceof HTMLInputElement)) return
    const numerico = campo.type === 'number' || campo.inputMode === 'decimal' || campo.inputMode === 'numeric'
    if (numerico && esCero(campo.value)) {
      setTimeout(() => {
        if (document.activeElement === campo && esCero(campo.value)) campo.select()
      }, 0)
    }
  })

  // Los campos type="number" no se pueden seleccionar con setSelectionRange: al escribir se
  // quitan los ceros a la izquierda (030 pasa a 30). Va en captura para corregir el valor antes
  // de que el formulario lo lea.
  document.addEventListener(
    'input',
    (evento) => {
      const campo = evento.target
      if (campo instanceof HTMLInputElement && campo.type === 'number' && /^0\d/.test(campo.value)) {
        campo.value = campo.value.replace(/^0+(?=\d)/, '')
      }
    },
    true,
  )
}

function esCero(valor) {
  return valor !== '' && Number(valor.replace(/\./g, '').replace(',', '.')) === 0
}
