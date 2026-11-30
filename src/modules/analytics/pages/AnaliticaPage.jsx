import { useState, useEffect, useCallback, useId } from 'react'
import { Navigate } from 'react-router-dom'
import { Eye, Users, UserCheck, UserX } from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import { reportService } from '../../../services/reportService'
import { authService } from '../../../services/authService'
import { formatNumber } from '../../../utils/format'

// Sabe si el panel está en modo oscuro (clase "dark" en <html>, ver themeService.js) y se
// mantiene al día si la persona cambia de tema sin recargar la página. Recharts dibuja su propio
// SVG con colores que le pasamos por props de JS, no clases de Tailwind — a diferencia del resto
// del admin (que sí se repinta solo vía los overrides ".dark .clase" de index.css), así que la
// gráfica necesita saber el tema para elegir sus propios colores de línea/grilla/texto.
function useEsModoOscuro() {
  const [esOscuro, setEsOscuro] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const obs = new MutationObserver(() => {
      setEsOscuro(document.documentElement.classList.contains('dark'))
    })
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => obs.disconnect()
  }, [])
  return esOscuro
}

function diaLabel(fecha) {
  return fecha.slice(8, 10) // "2026-09-21" -> "21"
}

function aYYYYMMDD(fecha) {
  return fecha.toISOString().slice(0, 10)
}

// Rango por defecto: todo el mes en curso (del día 1 al último día), en vez de sin fecha
// seleccionada — así la página nunca carga "vacía" a propósito.
function primerDiaDelMes() {
  const hoy = new Date()
  return aYYYYMMDD(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

function ultimoDiaDelMes() {
  const hoy = new Date()
  return aYYYYMMDD(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0))
}

// Gráfico de línea reutilizado para "visitas por día" y "horarios de tráfico" — ambos son una
// tendencia a lo largo de una secuencia (días, horas), el tipo de dato donde una línea se lee de
// un vistazo. Con Recharts en vez de un <svg> hecho a mano: el tamaño responsive, la curva, el
// tooltip con mouse/dedo y qué tanto espaciar las etiquetas del eje sin que se amontonen ya
// vienen resueltos por la librería — a mano eso había salido mal más de una vez (un <circle>
// deformado en óvalo por usar X/Y a escalas distintas, etiquetas pegadas unas con otras).
function LineaTiempo({ datos, valueKey, labelKey, formatLabel = (v) => v }) {
  const esOscuro = useEsModoOscuro()
  const gradientId = useId()
  const colorLinea = 'var(--admin-accent)'
  const colorGrilla = esOscuro ? '#263244' : '#e5e7eb'
  const colorTexto = esOscuro ? '#9ca3af' : '#9ca3af'
  const colorFondo = esOscuro ? '#111827' : '#ffffff'
  const n = datos.length

  return (
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={datos} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={colorLinea} stopOpacity={0.35} />
            <stop offset="95%" stopColor={colorLinea} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid horizontal vertical={false} stroke={colorGrilla} />
        <XAxis
          dataKey={labelKey}
          tickFormatter={formatLabel}
          tick={{ fontSize: 11, fill: colorTexto }}
          axisLine={{ stroke: colorGrilla }}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          tickFormatter={formatNumber}
          tick={{ fontSize: 11, fill: colorTexto }}
          axisLine={false}
          tickLine={false}
          width={42}
          allowDecimals={false}
        />
        <Tooltip
          formatter={(value) => [formatNumber(value), 'Cantidad']}
          labelFormatter={formatLabel}
          contentStyle={{ background: colorFondo, border: `1px solid ${colorGrilla}`, borderRadius: 0, fontSize: 12 }}
          labelStyle={{ color: esOscuro ? '#f9fafb' : '#000000', fontWeight: 600 }}
          itemStyle={{ color: esOscuro ? '#f9fafb' : '#000000' }}
          cursor={{ stroke: colorGrilla }}
        />
        <Area
          type="monotone"
          dataKey={valueKey}
          stroke={colorLinea}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          dot={(props) => {
            if (props.index !== n - 1) return null
            return <circle key="punto-final" cx={props.cx} cy={props.cy} r={4} fill={colorLinea} stroke={colorFondo} strokeWidth={2} />
          }}
          activeDot={{ r: 4, fill: colorLinea, stroke: colorFondo, strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function FunnelRow({ label, valor, pct, destacar }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-gray-500 w-40 flex-shrink-0">{label}</span>
      <div className="flex-1 bg-gray-100 h-2.5 overflow-hidden">
        <div
          className={`h-full transition-all ${destacar ? 'bg-admin-accent' : 'bg-black'}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      <span className="text-xs font-bold text-black w-24 text-right flex-shrink-0">
        {formatNumber(valor)} {pct != null && <span className="text-gray-400 font-normal">({pct}%)</span>}
      </span>
    </div>
  )
}

export default function AnaliticaPage() {
  const [desde, setDesde] = useState(primerDiaDelMes)
  const [hasta, setHasta] = useState(ultimoDiaDelMes)
  const [resumen, setResumen] = useState(null)
  const [porHora, setPorHora] = useState([])
  const [masVistos, setMasVistos] = useState([])
  const [embudo, setEmbudo] = useState(null)
  const [productoSel, setProductoSel] = useState(null)
  const [horaProducto, setHoraProducto] = useState([])
  const [loading, setLoading] = useState(true)

  const cargar = useCallback(() => {
    setLoading(true)
    Promise.all([
      reportService.visitasResumen(desde, hasta),
      reportService.visitasPorHora(desde, hasta),
      reportService.productosMasVistos(desde, hasta, 10),
      reportService.embudoCarrito(desde, hasta),
    ])
      .then(([res, hora, productos, emb]) => {
        setResumen(res)
        setPorHora(Array.isArray(hora) ? hora : [])
        setMasVistos(Array.isArray(productos) ? productos : [])
        setEmbudo(emb)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [desde, hasta])

  useEffect(() => { cargar() }, [cargar])

  useEffect(() => {
    if (!productoSel) { setHoraProducto([]); return }
    reportService.vistasPorHoraDeProducto(productoSel.producto_id, desde, hasta)
      .then((d) => setHoraProducto(Array.isArray(d) ? d : []))
      .catch(() => setHoraProducto([]))
  }, [productoSel, desde, hasta])

  // Igual que Reportes: solo admin/superadmin, y esto es solo la capa visual — el backend ya
  // exige ROLE_ADMIN en cada endpoint (ver ReporteController), esto solo evita el flash de una
  // página vacía para quien no debería ni intentar entrar.
  if (!['admin', 'superadmin'].includes(authService.getUser()?.rol)) {
    return <Navigate to="/dashboard" replace />
  }

  if (loading) {
    return <div className="py-20 text-center text-sm text-gray-400">Cargando analítica…</div>
  }

  return (
    <div className="space-y-6">
      <div className="section-card px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-black">Periodo</h2>
          <p className="text-xs text-gray-400">Últimos 30 días si no eliges fechas</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="input-field w-auto text-sm" />
          <span className="text-xs text-gray-400">a</span>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="input-field w-auto text-sm" />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Visitas totales',         value: formatNumber(resumen?.total_visitas ?? 0),          icon: Eye },
          { label: 'Visitantes únicos',       value: formatNumber(resumen?.visitantes_unicos ?? 0),      icon: Users },
          { label: 'Visitantes registrados',  value: formatNumber(resumen?.visitantes_registrados ?? 0), icon: UserCheck },
          { label: 'Visitantes anónimos',     value: formatNumber(resumen?.visitantes_anonimos ?? 0),    icon: UserX },
        ].map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="stat-card text-center">
              <Icon size={20} className="text-icon-mono mx-auto mb-2" />
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{kpi.label}</p>
              <p className="text-2xl font-black text-black mt-1">{kpi.value}</p>
            </div>
          )
        })}
      </div>

      {/* Visitas por día — a todo lo ancho: con hasta 31 puntos (un mes) necesita todo el
          espacio posible. */}
      <div className="section-card p-4">
        <h2 className="text-sm font-bold text-black mb-3">Visitas por día</h2>
        {resumen?.por_dia?.length > 0 ? (
          <LineaTiempo datos={resumen.por_dia} valueKey="cantidad" labelKey="fecha" formatLabel={diaLabel} />
        ) : (
          <p className="text-sm text-gray-400 text-center py-4">Sin datos</p>
        )}
      </div>

      {/* Horarios de más tráfico — misma razón, 24 puntos (uno por hora) a todo lo ancho. */}
      <div className="section-card p-4">
        <h2 className="text-sm font-bold text-black mb-3">Horarios de más tráfico</h2>
        {porHora.length > 0 ? (
          <LineaTiempo datos={porHora} valueKey="cantidad" labelKey="hora" formatLabel={(h) => `${h}h`} />
        ) : (
          <p className="text-sm text-gray-400 text-center py-4">Sin datos</p>
        )}
      </div>

      {/* Estas dos sí van juntas: elegir un producto a la izquierda cambia la gráfica de la
          derecha — se quedan en 2 columnas (no 4) para que esa gráfica también tenga espacio
          cuando aparece. */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Productos más vistos */}
        <div className="section-card p-4">
          <h2 className="text-sm font-bold text-black mb-3">Productos más vistos</h2>
          {masVistos.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Sin datos disponibles</p>
          ) : (
            <div className="space-y-2">
              {masVistos.map((p, i) => (
                <button
                  key={p.producto_id}
                  onClick={() => setProductoSel(productoSel?.producto_id === p.producto_id ? null : p)}
                  className={`w-full flex items-center gap-3 text-left ${productoSel?.producto_id === p.producto_id ? 'bg-gray-50' : ''}`}
                >
                  <div className={`w-6 h-6 flex items-center justify-center text-xs font-black flex-shrink-0 ${i === 0 ? 'bg-admin-accent text-admin-accent-contrast' : 'bg-gray-100 text-gray-600'}`}>
                    {i + 1}
                  </div>
                  <span className="flex-1 min-w-0 text-xs font-semibold text-black truncate">{p.nombre}</span>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-black text-black">{formatNumber(p.vistas)}</p>
                    <p className="text-xs text-gray-400">vistas</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Horarios de vista del producto seleccionado */}
        <div className="section-card p-4">
          <h2 className="text-sm font-bold text-black mb-3">
            {productoSel ? `Horarios de vista — ${productoSel.nombre}` : 'Horarios de vista por producto'}
          </h2>
          {!productoSel ? (
            <p className="text-sm text-gray-400 text-center py-4">Elige un producto de la lista</p>
          ) : horaProducto.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Sin vistas en este periodo</p>
          ) : (
            <LineaTiempo datos={horaProducto} valueKey="cantidad" labelKey="hora" formatLabel={(h) => `${h}h`} />
          )}
        </div>
      </div>

      {/* Embudo visitante → carrito → pedido */}
      <div className="section-card p-5">
        <h2 className="text-sm font-bold text-black mb-4">Embudo de conversión</h2>
        {!embudo ? (
          <p className="text-sm text-gray-400 text-center py-4">Sin datos</p>
        ) : (
          <div className="space-y-3">
            <FunnelRow label="Visitantes" valor={embudo.visitantes} pct={100} />
            <FunnelRow label="Agregaron al carrito" valor={embudo.agregaron_carrito} pct={embudo.tasa_agregado_carrito} />
            <FunnelRow label="Compraron (pedidos)" valor={embudo.pedidos} pct={embudo.tasa_conversion} destacar />
          </div>
        )}
      </div>
    </div>
  )
}
