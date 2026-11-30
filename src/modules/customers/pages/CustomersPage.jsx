import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Trash2 } from 'lucide-react'
import { useCustomers } from '../hooks/useCustomers'
import Badge from '../../../components/ui/Badge'
import EmptyState from '../../../components/ui/EmptyState'
import ConfirmModal from '../../../components/ui/ConfirmModal'
import { toast } from '../../../components/ui/Toast'
import { formatCurrency, formatDate } from '../../../utils/format'
import { useIsMobile } from '../../../hooks/useIsMobile'
import { rowRevealStyle } from '../../../utils/rowReveal'

const PROVIDER_LABEL = { EMAIL: 'Email', GOOGLE: 'Google' }

function customerName(c) {
  return `${c.nombre ?? ''} ${c.apellido ?? ''}`.trim() || c.email || 'Cliente'
}

export default function CustomersPage() {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { customers, loading, error, remove } = useCustomers()
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  const filtered = customers.filter((c) => {
    const query = search.toLowerCase()
    const fullname = customerName(c).toLowerCase()
    const email = c.email ?? ''
    const matchSearch =
      fullname.includes(query) ||
      email.toLowerCase().includes(query) ||
      (c.ciudad ?? '').toLowerCase().includes(query) ||
      (c.numero_documento ?? '').includes(search)
    const matchStatus = filterStatus === '' ? true : filterStatus === 'activo' ? c.activo : !c.activo
    return matchSearch && matchStatus
  })

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await remove(deleteTarget.id)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err.message || 'No se pudo desactivar el cliente')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="section-card px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input placeholder="Buscar por nombre, email, ciudad o documento..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 input-field text-sm" />
          </div>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input-field w-auto text-sm">
            <option value="">Todos</option>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
          </select>
        </div>
      </div>

      <div className="section-card">
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Cargando...</div>
        ) : error ? (
          <EmptyState title="No se pudieron cargar los clientes" description={error} />
        ) : filtered.length === 0 ? (
          <EmptyState title="Sin clientes" description="No se encontraron clientes." />
        ) : isMobile ? (
          <div className="divide-y divide-gray-100">
            {filtered.map((c, i) => (
              <div
                key={c.id}
                onClick={() => navigate(`/clientes/${c.uuid}`)}
                style={rowRevealStyle(i)}
                className="row-reveal flex items-center gap-3 p-4 even:bg-gray-50 active:bg-gray-100 cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 bg-violet-950 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {customerName(c).charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-black text-sm truncate">{customerName(c)}</p>
                  <p className="text-xs text-gray-400">
                    {PROVIDER_LABEL[c.provider] ?? c.provider ?? 'Email'} · {c.total_pedidos ?? 0} pedido{(c.total_pedidos ?? 0) === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <Badge variant={c.activo ? 'success' : 'danger'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge>
                  <p className="text-sm font-bold text-black">{formatCurrency(c.total_gastado ?? 0)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="table-header px-5 py-3 text-left">Cliente</th>
                <th className="table-header px-4 py-3 text-center">Pedidos</th>
                <th className="table-header px-4 py-3 text-right">Total gastado</th>
                <th className="table-header px-4 py-3 text-left">Registro</th>
                <th className="table-header px-4 py-3 text-center">Estado</th>
                <th className="table-header px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((c, i) => (
                <tr
                  key={c.id}
                  onClick={() => navigate(`/clientes/${c.uuid}`)}
                  style={rowRevealStyle(i)}
                  className="row-reveal even:bg-gray-50 hover:bg-gray-300 cursor-pointer transition-colors"
                >
                  <td className="table-cell px-5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-violet-950 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {customerName(c).charAt(0)}
                      </div>
                      <div>
                        <span className="font-semibold text-black text-sm">{customerName(c)}</span>
                        <p className="text-xs text-gray-400">{PROVIDER_LABEL[c.provider] ?? c.provider ?? 'Email'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell px-4 text-center font-bold text-black">{c.total_pedidos ?? 0}</td>
                  <td className="table-cell px-4 text-right font-bold text-black">{formatCurrency(c.total_gastado ?? 0)}</td>
                  <td className="table-cell px-4 text-gray-500">{formatDate(c.creado_en)}</td>
                  <td className="table-cell px-4 text-center">
                    <Badge variant={c.activo ? 'success' : 'danger'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge>
                  </td>
                  <td className="table-cell px-4">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(c) }} className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors" title="Desactivar cliente">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Desactivar cliente"
        message={deleteTarget && `¿Desactivar al cliente "${customerName(deleteTarget)}"?`}
        confirmLabel="Desactivar"
        danger
        loading={deleting}
      />
    </div>
  )
}
