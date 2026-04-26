/**
 * offlineQueue.js
 * ───────────────────────────────────────────────────────────────
 * Offline-first queue for sale submissions.
 *
 * HOW IT WORKS
 * ────────────
 * 1. When navigator.onLine is false (or API call fails with network error),
 *    the sale payload is saved to IndexedDB under the "offline_sales" store.
 * 2. When the browser comes back online (or on every app load), processQueue()
 *    replays all queued entries against the real API.
 * 3. Entries are removed from the queue only after a successful 2xx response.
 *
 * USAGE (in VendorSalesPage submit handler)
 * ──────────────────────────────────────────
 *   import { queueSale, processQueue, getQueueCount } from '../services/offlineQueue'
 *
 *   // On submit when offline:
 *   await queueSale(formData)
 *
 *   // On app load / reconnect:
 *   await processQueue(api)
 *
 *   // Badge count:
 *   const count = await getQueueCount()
 */

const DB_NAME    = 'pocketprofit_offline'
const STORE_NAME = 'offline_sales'
const DB_VERSION = 1

/* ── Open DB ──────────────────────────────────────────────────── */
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = e => {
      const db    = e.target.result
      const store = db.createObjectStore(STORE_NAME, {
        keyPath:       'id',
        autoIncrement: true,
      })
      store.createIndex('created_at', 'created_at', { unique: false })
    }

    req.onsuccess = e => resolve(e.target.result)
    req.onerror   = e => reject(e.target.error)
  })
}

/* ── Add a sale to the queue ─────────────────────────────────── */
/**
 * @param {Object} payload  Plain object with sale fields (no File objects —
 *                          photo is skipped when offline).
 */
export async function queueSale(payload) {
  const db   = await openDB()
  const entry = {
    ...payload,
    photo:      null,          // can't store File in IDB; skipped offline
    created_at: Date.now(),
    synced:     false,
  }

  return new Promise((resolve, reject) => {
    const tx    = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const req   = store.add(entry)
    req.onsuccess = () => resolve(req.result)   // returns generated id
    req.onerror   = () => reject(req.error)
  })
}

/* ── Get all unsynced entries ─────────────────────────────────── */
export async function getQueue() {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const req   = store.getAll()
    req.onsuccess = () => resolve(req.result.filter(e => !e.synced))
    req.onerror   = () => reject(req.error)
  })
}

/* ── Count unsynced entries (for badge) ──────────────────────── */
export async function getQueueCount() {
  const items = await getQueue()
  return items.length
}

/* ── Remove one entry after successful sync ──────────────────── */
async function removeEntry(id) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx    = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const req   = store.delete(id)
    req.onsuccess = resolve
    req.onerror   = () => reject(req.error)
  })
}

/* ── Process the full queue against the real API ─────────────── */
/**
 * Call this on:
 *  - app startup (main.jsx or App.jsx useEffect)
 *  - window 'online' event
 *
 * @param {Object} api  Your axios api instance from services/api.js
 * @returns {Promise<{synced: number, failed: number}>}
 */
export async function processQueue(api) {
  if (!navigator.onLine) return { synced: 0, failed: 0 }

  const queue = await getQueue()
  if (queue.length === 0) return { synced: 0, failed: 0 }

  let synced = 0
  let failed = 0

  for (const entry of queue) {
    try {
      // Rebuild as FormData (no photo when offline)
      const fd = new FormData()
      fd.append('product_name',     entry.product_name     || '')
      fd.append('quantity',         entry.quantity          || 0)
      fd.append('unit',             entry.unit              || 'pcs')
      fd.append('cost_price',       entry.cost_price        || 0)
      fd.append('selling_price',    entry.selling_price     || 0)
      fd.append('notes',            entry.notes             || '')
      fd.append('transaction_date', entry.transaction_date  || new Date().toISOString().split('T')[0])
      fd.append('offline_queued',   'true')   // backend flag — optional

      await api.post('/api/sales', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      await removeEntry(entry.id)
      synced++
    } catch (err) {
      // Only remove if server confirmed the data is bad (4xx); keep on 5xx/network
      if (err?.response?.status >= 400 && err?.response?.status < 500) {
        await removeEntry(entry.id)  // bad payload — don't retry forever
      }
      failed++
    }
  }

  return { synced, failed }
}