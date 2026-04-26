import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const ROLES = ['street_vendor', 'solo_entrepreneur', 'admin']

export default function AdminUsers() {
    const { user: currentUser } = useAuth()
    const navigate = useNavigate()

    const [users, setUsers] = useState([])
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const [pages, setPages] = useState(1)
    const [search, setSearch] = useState('')
    const [roleFilter, setRoleFilter] = useState('')
    const [loading, setLoading] = useState(true)

    // Modal state
    const [showModal, setShowModal] = useState(false)
    const [editUser, setEditUser] = useState(null)
    const [form, setForm] = useState({ name: '', email: '', password: '', business_name: '', role: 'street_vendor' })
    const [saving, setSaving] = useState(false)
    const [deleteConfirm, setDeleteConfirm] = useState(null)

    const fetchUsers = useCallback(async () => {
        setLoading(true)
        try {
            const params = { page, per_page: 15 }
            if (search) params.search = search
            if (roleFilter) params.role = roleFilter
            const res = await api.get('/api/admin/users', { params })
            setUsers(res.data.users)
            setTotal(res.data.total)
            setPages(res.data.pages)
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load users')
        } finally {
            setLoading(false)
        }
    }, [page, search, roleFilter])

    useEffect(() => { fetchUsers() }, [fetchUsers])

    const openCreate = () => {
        setEditUser(null)
        setForm({ name: '', email: '', password: '', business_name: '', role: 'street_vendor' })
        setShowModal(true)
    }

    const openEdit = (u) => {
        setEditUser(u)
        setForm({ name: u.name, email: u.email, password: '', business_name: u.business_name || '', role: u.role })
        setShowModal(true)
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!form.name || !form.email) return toast.error('Name and email are required')
        if (!editUser && !form.password) return toast.error('Password is required for new users')

        setSaving(true)
        try {
            if (editUser) {
                const payload = { ...form }
                if (!payload.password) delete payload.password
                await api.put(`/api/admin/users/${editUser.id}`, payload)
                toast.success('User updated')
            } else {
                await api.post('/api/admin/users', form)
                toast.success('User created')
            }
            setShowModal(false)
            fetchUsers()
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to save')
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (id) => {
        try {
            await api.delete(`/api/admin/users/${id}`)
            toast.success('User deleted')
            setDeleteConfirm(null)
            fetchUsers()
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to delete')
        }
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3 shadow-sm md:px-8">
                <div className="flex items-center justify-between mb-3 max-w-5xl mx-auto">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')}
                            className="text-gray-400 hover:text-gray-600 text-lg">
                            ←
                        </button>
                        <div>
                            <h1 className="text-lg font-bold text-gray-900">User Management</h1>
                            <p className="text-xs text-gray-400">{total} total users</p>
                        </div>
                    </div>
                    <button onClick={openCreate}
                        className="bg-green-600 text-white px-4 py-2 rounded-xl text-sm font-bold
                             hover:bg-green-700 active:scale-95 transition-all">
                        + Add User
                    </button>
                </div>
                <div className="max-w-5xl mx-auto flex gap-2">
                    <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
                        placeholder="🔍 Search users..."
                        className="input-field flex-1" />
                    <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1) }}
                        className="input-field w-36">
                        <option value="">All Roles</option>
                        {ROLES.map(r => (
                            <option key={r} value={r}>{r.replace('_', ' ')}</option>
                        ))}
                    </select>
                </div>
            </header>

            {/* User List */}
            <div className="px-4 py-4 pb-28 md:pb-8 md:px-8 max-w-5xl mx-auto">
                {loading ? (
                    [1, 2, 3].map(i => (
                        <div key={i} className="bg-white rounded-xl p-4 animate-pulse mb-3">
                            <div className="h-4 bg-gray-100 rounded w-48 mb-2" />
                            <div className="h-3 bg-gray-100 rounded w-32" />
                        </div>
                    ))
                ) : users.length === 0 ? (
                    <div className="text-center py-20">
                        <p className="text-4xl mb-3">👥</p>
                        <p className="text-lg font-bold text-gray-700">No users found</p>
                        <p className="text-sm text-gray-400 mt-1">Try adjusting your filters</p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table */}
                        <div className="hidden md:block bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-100">
                                        <th className="text-left text-[10px] font-bold text-gray-500 uppercase tracking-wide px-4 py-3">User</th>
                                        <th className="text-left text-[10px] font-bold text-gray-500 uppercase tracking-wide px-4 py-3">Email</th>
                                        <th className="text-left text-[10px] font-bold text-gray-500 uppercase tracking-wide px-4 py-3">Role</th>
                                        <th className="text-left text-[10px] font-bold text-gray-500 uppercase tracking-wide px-4 py-3">Business</th>
                                        <th className="text-right text-[10px] font-bold text-gray-500 uppercase tracking-wide px-4 py-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map(u => (
                                        <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                                            <td className="px-4 py-3">
                                                <p className="text-sm font-semibold text-gray-800">{u.name}</p>
                                                <p className="text-[10px] text-gray-400">ID: {u.id}</p>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">{u.email}</td>
                                            <td className="px-4 py-3">
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize
                          ${u.role === 'admin' ? 'bg-purple-50 text-purple-700'
                                                        : u.role === 'solo_entrepreneur' ? 'bg-blue-50 text-blue-700'
                                                            : 'bg-green-50 text-green-700'}`}>
                                                    {u.role?.replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">{u.business_name || '—'}</td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button onClick={() => openEdit(u)}
                                                        className="text-xs font-bold text-blue-600 hover:text-blue-800">
                                                        Edit
                                                    </button>
                                                    {u.id !== currentUser?.id && (
                                                        deleteConfirm === u.id ? (
                                                            <div className="flex gap-1">
                                                                <button onClick={() => handleDelete(u.id)}
                                                                    className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded-lg">
                                                                    Confirm
                                                                </button>
                                                                <button onClick={() => setDeleteConfirm(null)}
                                                                    className="text-xs font-bold text-gray-400 px-2 py-1">
                                                                    Cancel
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button onClick={() => setDeleteConfirm(u.id)}
                                                                className="text-xs font-bold text-red-500 hover:text-red-700">
                                                                Delete
                                                            </button>
                                                        )
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards */}
                        <div className="md:hidden space-y-2">
                            {users.map(u => (
                                <div key={u.id} className="bg-white rounded-xl border border-gray-100 p-3 shadow-sm">
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center text-lg flex-shrink-0">
                                                {u.role === 'admin' ? '⚙️' : '👤'}
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-gray-800">{u.name}</p>
                                                <p className="text-[10px] text-gray-400">{u.email}</p>
                                                <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize
                          ${u.role === 'admin' ? 'bg-purple-50 text-purple-700'
                                                        : u.role === 'solo_entrepreneur' ? 'bg-blue-50 text-blue-700'
                                                            : 'bg-green-50 text-green-700'}`}>
                                                    {u.role?.replace('_', ' ')}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => openEdit(u)}
                                                className="text-xs font-bold text-blue-600">✏️</button>
                                            {u.id !== currentUser?.id && (
                                                <button onClick={() => setDeleteConfirm(deleteConfirm === u.id ? null : u.id)}
                                                    className="text-xs font-bold text-red-500">🗑</button>
                                            )}
                                        </div>
                                    </div>
                                    {deleteConfirm === u.id && (
                                        <div className="mt-2 flex gap-2">
                                            <button onClick={() => handleDelete(u.id)}
                                                className="flex-1 py-1.5 bg-red-500 text-white text-xs font-bold rounded-lg">
                                                Confirm Delete
                                            </button>
                                            <button onClick={() => setDeleteConfirm(null)}
                                                className="flex-1 py-1.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg">
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Pagination */}
                        {pages > 1 && (
                            <div className="flex items-center justify-center gap-2 mt-6">
                                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                                    className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold
                                   text-gray-600 disabled:opacity-40">
                                    ← Prev
                                </button>
                                <span className="text-xs text-gray-500">Page {page} of {pages}</span>
                                <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page >= pages}
                                    className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold
                                   text-gray-600 disabled:opacity-40">
                                    Next →
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Bottom Nav - mobile only */}
            <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white
                      border-t border-gray-100 flex items-center justify-around safe-bottom z-50 shadow-lg md:hidden">
                {[
                    { to: '/admin', icon: '⚙️', label: 'Admin' },
                    { to: '/admin/users', icon: '👥', label: 'Users' },
                    { to: '/dashboard', icon: '🏠', label: 'Home' },
                    { to: '/reports', icon: '📊', label: 'Reports' },
                    { to: '/profile', icon: '👤', label: 'Profile' },
                ].map(t => (
                    <button key={t.to} onClick={() => navigate(t.to)}
                        className={`flex flex-col items-center justify-center py-2 px-3 flex-1
                              min-h-[56px] transition-all
                              ${window.location.pathname === t.to ? 'text-green-600' : 'text-gray-400'}`}>
                        <span className="text-xl">{t.icon}</span>
                        <span className="text-[10px] font-semibold mt-0.5">{t.label}</span>
                    </button>
                ))}
            </nav>

            {/* Create/Edit Modal */}
            {showModal && (
                <>
                    <div className="fixed inset-0 bg-black/40 z-50 backdrop-blur-sm" onClick={() => setShowModal(false)} />
                    <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white
                          rounded-t-3xl z-50 shadow-2xl max-h-[85vh] overflow-y-auto
                          md:bottom-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2
                          md:max-w-lg md:rounded-2xl">
                        <div className="flex justify-center pt-3 pb-1 md:hidden">
                            <div className="w-10 h-1 bg-gray-200 rounded-full" />
                        </div>
                        <div className="px-5 pb-8 pt-2">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-lg font-bold text-gray-900">
                                    {editUser ? 'Edit User' : 'Create User'}
                                </h2>
                                <button onClick={() => setShowModal(false)}
                                    className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">
                                    ✕
                                </button>
                            </div>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Name *</label>
                                    <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                                        className="input-field" placeholder="Full name" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email *</label>
                                    <input type="email" value={form.email}
                                        onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                                        className="input-field" placeholder="email@example.com" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                                        Password {editUser ? '(leave blank to keep)' : '*'}
                                    </label>
                                    <input type="password" value={form.password}
                                        onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                                        className="input-field" placeholder={editUser ? '••••••' : 'Min 6 characters'} />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Business Name</label>
                                    <input value={form.business_name}
                                        onChange={e => setForm(p => ({ ...p, business_name: e.target.value }))}
                                        className="input-field" placeholder="Business name" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Role</label>
                                    <select value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
                                        className="input-field">
                                        {ROLES.map(r => (
                                            <option key={r} value={r}>{r.replace('_', ' ')}</option>
                                        ))}
                                    </select>
                                </div>
                                <button type="submit" disabled={saving}
                                    className="w-full py-3 bg-green-600 text-white font-bold rounded-xl
                                   hover:bg-green-700 active:scale-95 disabled:opacity-50
                                   flex items-center justify-center gap-2 transition-all">
                                    {saving
                                        ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        : editUser ? '💾 Save Changes' : '➕ Create User'}
                                </button>
                            </form>
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
