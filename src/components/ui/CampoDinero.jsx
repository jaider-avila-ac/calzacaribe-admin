import { useLayoutEffect, useRef } from 'react'

// "150000" se ve como "150.000"; con decimales=true, "150000.5" se ve "150.000,5" (la coma es el decimal).
function formatearEscrito(valor) {
  const texto = valor === null || valor === undefined ? '' : String(valor)
  if (texto === '') return ''
  const [entero, decimal] = texto.split('.')
  const conPuntos = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return decimal === undefined ? conPuntos : conPuntos + ',' + decimal
}

// Lo escrito ("150.000,5") vuelve al número sin formato ("150000.5"); la coma es el decimal.
function leerEscrito(texto, decimales) {
  let limpio = ''
  let conComa = false
  for (const c of texto) {
    if (c >= '0' && c <= '9') limpio += c
    else if (c === ',' && decimales && !conComa) { limpio += '.'; conComa = true }
  }
  // Sin ceros a la izquierda: 0150 pasa a 150, pero 0,5 se deja.
  return limpio.replace(/^0+(?=\d)/, '')
}

// Cuántos dígitos (y coma) hay antes de una posición, para dejar el cursor donde estaba.
function marcas(texto, hasta) {
  let n = 0
  for (let i = 0; i < hasta; i++) {
    if ((texto[i] >= '0' && texto[i] <= '9') || texto[i] === ',') n++
  }
  return n
}

function posicionDe(texto, cuantas) {
  let n = 0
  for (let i = 0; i < texto.length; i++) {
    if (n === cuantas) return i
    if ((texto[i] >= '0' && texto[i] <= '9') || texto[i] === ',') n++
  }
  return texto.length
}

// Campo de dinero (o cualquier valor con puntos de miles): mientras se escribe va poniendo los
// puntos de miles (150000 -> 150.000). Entrega el número sin formato en onChange, como
// e.target.value, así que reemplaza directo a <Input type="number"> en cualquier campo de COP.
// Mismo patrón que CampoDinero.jsx del proyecto brangcol (ahí además hay una variante conectada
// a react-hook-form — acá no hace falta porque los formularios de este admin usan useState).
export default function CampoDinero({ label, error, value, onChange, decimales = false, className = '', ...props }) {
  const campo = useRef(null)
  const cursor = useRef(null)
  const mostrado = formatearEscrito(value)

  useLayoutEffect(() => {
    if (cursor.current !== null && campo.current && document.activeElement === campo.current) {
      const pos = posicionDe(mostrado, cursor.current)
      campo.current.setSelectionRange(pos, pos)
    }
    cursor.current = null
  }, [mostrado])

  function cambiar(e) {
    const escrito = e.target.value
    cursor.current = marcas(escrito, e.target.selectionStart === null ? escrito.length : e.target.selectionStart)
    onChange({ target: { value: leerEscrito(escrito, decimales) } })
  }

  return (
    <div className={`w-full ${className}`}>
      {label && <label className="label-field">{label}</label>}
      <input
        ref={campo}
        type="text"
        inputMode={decimales ? 'decimal' : 'numeric'}
        value={mostrado}
        onChange={cambiar}
        className={`input-field ${error ? 'border-red-400 ring-1 ring-red-300' : ''}`}
        {...props}
      />
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  )
}
