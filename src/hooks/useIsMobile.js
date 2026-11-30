import { useState, useEffect } from 'react'

// Mismo quiebre que el resto del panel (la barra lateral también colapsa en "lg", ver
// DashboardLayout) — así "móvil" significa lo mismo en todas partes, celular y tablet incluidos.
const QUERY = '(max-width: 1023px)'

// Para decidir qué JSX renderizar (tabla vs. lista), no para ocultar con CSS: un componente que
// solo se entera de si el viewport es angosto, así el que lo usa elige UNA sola estructura por
// vez en vez de montar las dos y esconder una con "hidden md:block".
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(QUERY).matches : false
  )

  useEffect(() => {
    const mql = window.matchMedia(QUERY)
    const onChange = (e) => setIsMobile(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return isMobile
}
