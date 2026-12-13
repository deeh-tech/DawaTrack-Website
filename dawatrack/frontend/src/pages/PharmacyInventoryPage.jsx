import { useState } from 'react'
import { ListPlus, Plus, Save, Trash2 } from 'lucide-react'
import SectionHeader from '../components/SectionHeader'
import { ErrorBox, Loading } from '../components/Status'
import { catalogApi } from '../api'
import { useAuth } from '../context/AuthContext'
import useApi from '../hooks/useApi'
import { CATEGORIES } from '../utils/format'
import '../pharmacy-inventory-page.css'

const emptyForm = {
  medicineId: '',
  name: '',
  generic: '',
  strength: '',
  form: '',
  category: '',
  description: '',
  prescriptionRequired: false,
  price: '',
  stock: '',
}

export default function PharmacyInventoryPage() {
  const { user } = useAuth()
  const approved = user?.status === 'approved'
  const inv = useApi(() => catalogApi.listings(), [])
  const meds = useApi(() => catalogApi.medicines(), [])
  const [mode, setMode] = useState('existing') // 'existing' | 'new'
  const [form, setForm] = useState(emptyForm)
  const [edits, setEdits] = useState({})
  const [search, setSearch] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const rows = inv.data || []
  const isNew = mode === 'new'

  const set = (k) => (e) => {
    if (err || msg) {
      setErr('')
      setMsg('')
    }
    setForm((prev) => ({ ...prev, [k]: e.target.value }))
  }

  function switchMode(nextMode) {
    setErr('')
    setMsg('')
    setMode(nextMode)
    setForm((prev) => ({
      ...emptyForm,
      price: prev.price,
      stock: prev.stock,
      medicineId: nextMode === 'new' ? 'new' : '',
    }))
  }

  const available = (meds.data || []).filter(
    (m) =>
      !rows.some((r) => String(r.medicine?.id) === String(m.id)) &&
      `${m.name} ${m.generic} ${m.category}`.toLowerCase().includes(search.toLowerCase())
  )
  const grouped = available.reduce(
    (g, m) => ({ ...g, [m.category || 'Other']: [...(g[m.category || 'Other'] || []), m] }),
    {}
  )
  const picked = !isNew
    ? (meds.data || []).find((m) => String(m.id) === String(form.medicineId))
    : null

  async function add(e) {
    e.preventDefault()
    setErr('')
    setMsg('')

    try {
      const body = {
        price: Number(form.price),
        stock: Number(form.stock),
      }

      if (isNew) {
        const cleanName = form.name.trim()
        const cleanGeneric = form.generic.trim() || cleanName
        const cleanStrength = form.strength.trim()
        const cleanForm = form.form.trim()
        const cleanCategory = form.category.trim() || 'Other'
        const cleanDescription = form.description.trim()

        if (!cleanName || !cleanForm) {
          setErr('Please enter both a medicine name and form.')
          return
        }

        Object.assign(body, {
          name: cleanName,
          generic: cleanGeneric,
          strength: cleanStrength,
          form: cleanForm,
          category: cleanCategory,
          description: cleanDescription,
          prescriptionRequired: Boolean(form.prescriptionRequired),
        })
      } else {
        if (!form.medicineId) {
          setErr('Please choose a medicine from the catalog or switch to Create new.')
          return
        }
        body.medicineId = Number(form.medicineId)
      }

      await catalogApi.createListing(body)
      setForm(emptyForm)
      setMode('existing')
      setSearch('')
      setMsg(
        isNew
          ? 'New medicine created and added to your inventory.'
          : 'Medicine added to your inventory.'
      )
      await Promise.all([inv.reload(), meds.reload()])
    } catch (e2) {
      setErr(e2.message)
    }
  }

  async function save(row) {
    setErr('')
    setMsg('')
    const e = edits[row.id] || {}
    const nextPrice = e.price !== undefined ? Number(e.price) : Number(row.price)
    const nextStock = e.stock !== undefined ? Number(e.stock) : Number(row.stock)

    try {
      await catalogApi.updateListing(row.id, { price: nextPrice, stock: nextStock })
      setEdits(({ [row.id]: _, ...rest }) => rest)
      setMsg(`${row.medicine.name} updated.`)
      await inv.reload()
    } catch (e2) {
      setErr(e2.message)
    }
  }

  async function remove(row) {
    if (!window.confirm(`Remove ${row.medicine.name} from your inventory?`)) return
    setErr('')
    setMsg('')
    try {
      await catalogApi.deleteListing(row.id)
      setEdits(({ [row.id]: _, ...rest }) => rest)
      setMsg(`${row.medicine.name} removed from your inventory.`)
      await inv.reload()
    } catch (e2) {
      setErr(e2.message)
    }
  }

  return (
    <div className="inv-page">
      <SectionHeader
        title="Inventory"
        description="Manage the medicines you sell, add new medicines independently, and update prices and stock."
      />
      {!approved && (
        <p className="inv-alert inv-alert--warn">
          Your pharmacy is not approved yet, so you cannot publish medicines. An administrator will review your registration.
        </p>
      )}
      <ErrorBox message={err || inv.error || meds.error} onRetry={() => { inv.reload(); meds.reload() }} />
      {msg && <p className="inv-alert inv-alert--success">{msg}</p>}

      <form onSubmit={add} className="inv-form-card">
        <div className="inv-mode-bar">
          <div className="inv-mode-switch">
            <button
              type="button"
              disabled={!approved}
              onClick={() => switchMode('existing')}
              className={`inv-mode-btn ${!isNew ? 'inv-mode-btn--active' : ''}`}
            >
              From catalog
            </button>
            <button
              type="button"
              disabled={!approved}
              onClick={() => switchMode('new')}
              className={`inv-mode-btn ${isNew ? 'inv-mode-btn--active' : ''}`}
            >
              <ListPlus size={14} /> Create new
            </button>
          </div>
        </div>

        {!isNew ? (
          <div className="inv-fields-stack">
            <div className="inv-grid-4">
              <div className="inv-span-2">
                <input
                  className="inv-input"
                  placeholder="Search the catalog…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  disabled={!approved}
                />
                <select
                  className="inv-input"
                  required
                  value={form.medicineId}
                  onChange={(e) => {
                    if (e.target.value === 'new') {
                      switchMode('new')
                    } else {
                      set('medicineId')(e)
                    }
                  }}
                  disabled={!approved}
                >
                  <option value="">Choose from catalog ({available.length})…</option>
                  {Object.entries(grouped).map(([cat, list]) => (
                    <optgroup key={cat} label={cat}>
                      {list.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.strength} · {m.form}
                          {m.prescriptionRequired ? ' (Rx)' : ''}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <option value="new">+ Medicine not listed — create it</option>
                </select>
              </div>
              <input
                className="inv-input"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="Price (KSh)"
                value={form.price}
                onChange={set('price')}
                disabled={!approved}
              />
              <input
                className="inv-input"
                type="number"
                min="0"
                step="1"
                required
                placeholder="Stock units"
                value={form.stock}
                onChange={set('stock')}
                disabled={!approved}
              />
            </div>

            {picked && (
              <p className="inv-med-preview">
                <b>{picked.generic}</b> · {picked.category} ·{' '}
                {picked.prescriptionRequired ? 'Prescription required' : 'No prescription needed'}
                <br />
                <span className="inv-med-preview__desc">{picked.description}</span>
              </p>
            )}
          </div>
        ) : (
          <div className="inv-fields-stack">
            <datalist id="med-categories">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <div className="inv-grid-4">
              <input
                className="inv-input"
                required
                disabled={!approved}
                placeholder="Medicine name (required)"
                value={form.name}
                onChange={set('name')}
              />
              <input
                className="inv-input"
                disabled={!approved}
                placeholder="Generic name"
                value={form.generic}
                onChange={set('generic')}
              />
              <input
                className="inv-input"
                disabled={!approved}
                placeholder="Strength e.g. 500 mg"
                value={form.strength}
                onChange={set('strength')}
              />
              <input
                className="inv-input"
                required
                disabled={!approved}
                placeholder="Form e.g. Tablets (required)"
                value={form.form}
                onChange={set('form')}
              />
            </div>
            <div className="inv-grid-4">
              <input
                className="inv-input"
                disabled={!approved}
                list="med-categories"
                placeholder="Category"
                value={form.category}
                onChange={set('category')}
              />
              <input
                className="inv-input"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="Price (KSh)"
                value={form.price}
                onChange={set('price')}
                disabled={!approved}
              />
              <input
                className="inv-input"
                type="number"
                min="0"
                step="1"
                required
                placeholder="Stock units"
                value={form.stock}
                onChange={set('stock')}
                disabled={!approved}
              />
              <label className="inv-checkbox-box">
                <input
                  type="checkbox"
                  disabled={!approved}
                  checked={form.prescriptionRequired}
                  onChange={(e) => {
                    if (err || msg) {
                      setErr('')
                      setMsg('')
                    }
                    setForm((prev) => ({ ...prev, prescriptionRequired: e.target.checked }))
                  }}
                />{' '}
                Prescription required
              </label>
            </div>
            <input
              className="inv-input"
              disabled={!approved}
              placeholder="Short description (what it is used for)"
              value={form.description}
              onChange={set('description')}
            />
          </div>
        )}

        <div className="inv-form-footer">
          <button type="submit" className="inv-submit-btn" disabled={!approved}>
            <Plus size={16} /> {isNew ? 'Create & add stock' : 'Add to inventory'}
          </button>
        </div>
      </form>

      {inv.loading && !inv.data ? (
        <Loading />
      ) : (
        <div className="inv-table-card">
          <div className="inv-table-scroll">
            <table className="inv-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Strength / form</th>
                  <th>Price (KSh)</th>
                  <th>Stock</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const e = edits[r.id] || {}
                  const dirty = e.price !== undefined || e.stock !== undefined
                  return (
                    <tr key={r.id}>
                      <td className="inv-table__name">{r.medicine.name}</td>
                      <td className="inv-table__meta">
                        {r.medicine.strength} · {r.medicine.form}
                      </td>
                      <td>
                        <input
                          className="inv-input inv-input--sm"
                          type="number"
                          min="1"
                          step="0.01"
                          value={e.price ?? r.price}
                          disabled={!approved}
                          onChange={(ev) => {
                            if (err || msg) {
                              setErr('')
                              setMsg('')
                            }
                            setEdits((prev) => ({
                              ...prev,
                              [r.id]: { ...e, price: ev.target.value },
                            }))
                          }}
                        />
                      </td>
                      <td>
                        <input
                          className={`inv-input inv-input--xs ${
                            Number(e.stock ?? r.stock) === 0 ? 'inv-input--danger' : ''
                          }`}
                          type="number"
                          min="0"
                          step="1"
                          value={e.stock ?? r.stock}
                          disabled={!approved}
                          onChange={(ev) => {
                            if (err || msg) {
                              setErr('')
                              setMsg('')
                            }
                            setEdits((prev) => ({
                              ...prev,
                              [r.id]: { ...e, stock: ev.target.value },
                            }))
                          }}
                        />
                      </td>
                      <td>
                        <div className="inv-row-actions">
                          <button
                            type="button"
                            className="inv-save-btn"
                            disabled={!dirty || !approved}
                            onClick={() => save(r)}
                          >
                            <Save size={15} /> Save
                          </button>
                          <button
                            type="button"
                            className="inv-delete-btn"
                            disabled={!approved}
                            onClick={() => remove(r)}
                            title="Remove"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && (
              <div className="inv-empty">
                No medicines in your inventory yet. Use the form above to add your first one.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}




