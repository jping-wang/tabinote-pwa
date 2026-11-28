// Collaborative Editing Engine — LocalStorage + BroadcastChannel + LINE Share + Firebase Realtime Database SSE
import { normalizeWorkspaceState } from './data.js';

const STORAGE_KEY = 'tabinote_trip_state_v1';
const CLOUD_CFG_KEY = 'tabinote_cloud_cfg_v2';
const LEGACY_CLOUD_CFG_KEY = 'tabinote_cloud_cfg_v1';

function sanitizeFirebaseUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  u = u.replace(/\/+$/, '').replace(/\.json$/i, '');
  return u;
}

function sanitizeRoomId(raw) {
  return String(raw || '')
    .trim()
    .replace(/[.#$[\]/\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

function encodeBase64Utf8(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

function decodeBase64Utf8(b64) {
  return decodeURIComponent(escape(atob(b64)));
}

export class CollabEngine {
  constructor(initialFactory, onExternalUpdate) {
    this.initialFactory = initialFactory;
    this.onExternalUpdate = onExternalUpdate;
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('tabinote_sync_v2') : null;
    this.cloudCfg = this.loadCloudConfig();
    this.eventSource = null;
    this.pollTimer = null;
    this.getCurrentTimestamp = () => 0;
    this.lastPushedUpdatedAt = 0;
    this.lastSyncAt = null;
    this.sseConnected = false;
    this.lifecycleBound = false;

    if (this.channel) {
      this.channel.onmessage = (ev) => {
        if (ev.data?.type === 'STATE_SYNC' && ev.data.payload) {
          const normalized = normalizeWorkspaceState(ev.data.payload);
          this.saveLocalOnly(normalized);
          this.onExternalUpdate(normalized, '已同步最新編輯內容');
        }
      };
    }
  }

  loadState() {
    let joinedCloudInvite = false;

    // 1. One-click family Firebase invite link (#cloud=...)
    if (window.location.hash.startsWith('#cloud=')) {
      try {
        const encoded = window.location.hash.slice(7);
        const cfg = JSON.parse(decodeBase64Utf8(encoded));
        if (cfg && cfg.u && cfg.r) {
          this.saveCloudConfig({ provider: 'firebase', url: cfg.u, roomId: cfg.r });
          joinedCloudInvite = true;
        }
        history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (e) {
        console.warn('Invalid cloud invite link:', e);
      }
    }

    // 2. Offline LINE share link (#sync=...)
    if (window.location.hash.startsWith('#sync=')) {
      try {
        const encoded = window.location.hash.slice(6);
        const parsed = normalizeWorkspaceState(JSON.parse(decodeBase64Utf8(encoded)));
        this.saveLocalOnly(parsed);
        history.replaceState(null, '', window.location.pathname + window.location.search);
        return { state: parsed, importedFromLink: true, joinedCloudInvite, isFreshLocal: false };
      } catch (e) {
        console.warn('Invalid sync link:', e);
      }
    }

    // 3. LocalStorage persisted workspace
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = normalizeWorkspaceState(JSON.parse(raw));
        this.saveLocalOnly(parsed);
        return { state: parsed, importedFromLink: false, joinedCloudInvite, isFreshLocal: false };
      }
    } catch (_) {}

    // 4. Fresh default state (mark updatedAt = 0 so joining cloud never overwrites existing family data)
    const initial = this.initialFactory();
    initial.updatedAt = 0;
    this.saveLocalOnly(initial);
    return { state: initial, importedFromLink: false, joinedCloudInvite, isFreshLocal: true };
  }

  saveLocalOnly(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('Storage quota exceeded:', e);
      return false;
    }
  }

  broadcastAndPersist(state) {
    state.updatedAt = Date.now();
    this.lastPushedUpdatedAt = state.updatedAt;
    const saved = this.saveLocalOnly(state);
    if (this.channel) {
      this.channel.postMessage({ type: 'STATE_SYNC', payload: state });
    }
    if (this.isCloudEnabled()) {
      this.pushToCloud(state).catch(() => {});
    }
    return saved;
  }

  createShareUrl(state) {
    // Strip heavy base64 photos & ticket screenshots so LINE share links stay compact and never truncate
    let strippedCount = 0;
    const lite = JSON.parse(JSON.stringify(state));
    (lite.trips || []).forEach((t) => {
      (t.days || []).forEach((d) => {
        (d.items || []).forEach((item) => {
          if (Array.isArray(item.photos) && item.photos.length > 0) {
            strippedCount += item.photos.length;
            item.photos = [];
          }
        });
      });
      (t.tickets || []).forEach((tk) => {
        if (tk.image) {
          strippedCount += 1;
          tk.image = '';
        }
      });
    });
    const b64 = encodeBase64Utf8(JSON.stringify(lite));
    return {
      url: `${window.location.origin}${window.location.pathname}#sync=${b64}`,
      strippedCount
    };
  }

  createCloudInviteUrl() {
    if (!this.isCloudEnabled()) return '';
    const payload = {
      p: 'firebase',
      u: this.cloudCfg.url,
      r: this.cloudCfg.roomId
    };
    const b64 = encodeBase64Utf8(JSON.stringify(payload));
    return `${window.location.origin}${window.location.pathname}#cloud=${b64}`;
  }

  exportJsonString(state) {
    return JSON.stringify(state, null, 2);
  }

  importJsonString(raw) {
    const parsed = normalizeWorkspaceState(JSON.parse(raw));
    this.broadcastAndPersist(parsed);
    return parsed;
  }

  // --- Cloud Config (Firebase Realtime Database) ---
  loadCloudConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        return {
          provider: 'firebase',
          url: sanitizeFirebaseUrl(saved.url),
          roomId: sanitizeRoomId(saved.roomId)
        };
      }
      // Cleanly clear legacy Supabase placeholder defaults
      const legacy = JSON.parse(localStorage.getItem(LEGACY_CLOUD_CFG_KEY) || 'null');
      if (legacy && legacy.url && /firebase(database\.app|io\.com)/i.test(legacy.url)) {
        return {
          provider: 'firebase',
          url: sanitizeFirebaseUrl(legacy.url),
          roomId: sanitizeRoomId(legacy.roomId)
        };
      }
    } catch (_) {}
    return { provider: 'firebase', url: '', roomId: '' };
  }

  saveCloudConfig(cfg) {
    this.cloudCfg = {
      provider: 'firebase',
      url: sanitizeFirebaseUrl(cfg?.url),
      roomId: sanitizeRoomId(cfg?.roomId)
    };
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(this.cloudCfg));
  }

  disconnectCloud() {
    this.stopCloudSync();
    this.cloudCfg = { provider: 'firebase', url: '', roomId: '' };
    localStorage.removeItem(CLOUD_CFG_KEY);
    this.lastSyncAt = null;
  }

  isCloudEnabled() {
    return Boolean(this.cloudCfg.url && this.cloudCfg.roomId);
  }

  getFirebaseEndpoint() {
    const { url, roomId } = this.cloudCfg;
    return `${url}/tabinote_rooms/${encodeURIComponent(roomId)}.json`;
  }

  parseFirebaseRecord(record) {
    if (!record || typeof record !== 'object') return null;
    try {
      let rawPayload = null;
      if (typeof record.payloadJson === 'string') {
        rawPayload = JSON.parse(record.payloadJson);
      } else if (record.payload && typeof record.payload === 'object') {
        rawPayload = record.payload;
      } else if (record.version === 2 && Array.isArray(record.trips)) {
        rawPayload = record;
      }
      if (!rawPayload) return null;
      const state = normalizeWorkspaceState(rawPayload);
      const updatedAt = Number(record.updatedAt || state.updatedAt || 0);
      state.updatedAt = updatedAt;
      return {
        state,
        updatedAt,
        updatedBy: record.updatedBy || ''
      };
    } catch (e) {
      console.warn('Failed to parse Firebase record:', e);
      return null;
    }
  }

  async pushToCloud(state) {
    if (!this.isCloudEnabled()) return { ok: false, error: '未設定雲端資訊' };
    const activeTrip = (state.trips || []).find((t) => t.id === state.activeTripId) || state.trips?.[0];
    const updatedAt = state.updatedAt || Date.now();
    state.updatedAt = updatedAt;
    this.lastPushedUpdatedAt = updatedAt;

    const body = {
      updatedAt,
      updatedBy: activeTrip?.currentUser || '',
      payloadJson: JSON.stringify(state)
    };

    try {
      const res = await fetch(this.getFirebaseEndpoint(), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return { ok: false, status: res.status, error: text || `HTTP ${res.status}` };
      }
      this.lastSyncAt = Date.now();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || '網路連線失敗' };
    }
  }

  async pullFromCloud(currentUpdatedAt = 0, { force = false } = {}) {
    if (!this.isCloudEnabled()) return { ok: false, exists: false, data: null };
    try {
      const res = await fetch(this.getFirebaseEndpoint(), { cache: 'no-store' });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return { ok: false, status: res.status, error: text || `HTTP ${res.status}`, exists: false, data: null };
      }
      const raw = await res.json();
      this.lastSyncAt = Date.now();
      if (!raw) return { ok: true, exists: false, data: null };
      const parsed = this.parseFirebaseRecord(raw);
      if (!parsed) return { ok: true, exists: false, data: null };

      if (force || parsed.updatedAt > (currentUpdatedAt || 0)) {
        return { ok: true, exists: true, data: parsed };
      }
      return { ok: true, exists: true, data: null, upToDate: true };
    } catch (err) {
      return { ok: false, error: err?.message || '網路連線失敗', exists: false, data: null };
    }
  }

  applyIncomingCloudRecord(parsed, { silent = false } = {}) {
    if (!parsed?.state) return false;
    const currentTs = typeof this.getCurrentTimestamp === 'function' ? this.getCurrentTimestamp() : 0;
    if (parsed.updatedAt <= currentTs && currentTs > 0) return false;
    if (parsed.updatedAt === this.lastPushedUpdatedAt) return false;

    this.lastSyncAt = Date.now();
    this.saveLocalOnly(parsed.state);
    const notice = silent
      ? ''
      : parsed.updatedBy
        ? `已即時同步「${parsed.updatedBy}」的最新更新`
        : '已即時同步旅伴的最新行程';
    this.onExternalUpdate(parsed.state, notice);
    return true;
  }

  connectEventSource() {
    if (this.eventSource) {
      try { this.eventSource.close(); } catch (_) {}
      this.eventSource = null;
    }
    this.sseConnected = false;
    if (!this.isCloudEnabled() || typeof EventSource === 'undefined') return;

    try {
      const es = new EventSource(this.getFirebaseEndpoint());
      this.eventSource = es;

      es.onopen = () => {
        this.sseConnected = true;
        this.lastSyncAt = Date.now();
      };

      es.addEventListener('put', (ev) => {
        this.sseConnected = true;
        try {
          const msg = JSON.parse(ev.data);
          if (msg?.path === '/' && msg?.data) {
            const parsed = this.parseFirebaseRecord(msg.data);
            if (parsed) this.applyIncomingCloudRecord(parsed);
          }
        } catch (_) {}
      });

      es.addEventListener('patch', () => {
        this.sseConnected = true;
        this.syncOnce({ silent: false });
      });

      es.onerror = () => {
        this.sseConnected = false;
      };
    } catch (_) {
      this.sseConnected = false;
    }
  }

  async syncOnce({ force = false, silent = false } = {}) {
    if (!this.isCloudEnabled()) return false;
    const ts = force ? 0 : (typeof this.getCurrentTimestamp === 'function' ? this.getCurrentTimestamp() : 0);
    const res = await this.pullFromCloud(ts, { force });
    if (res.ok && res.data) {
      if (force) {
        this.saveLocalOnly(res.data.state);
        this.onExternalUpdate(res.data.state, silent ? '' : '已載入雲端最新行程');
        return true;
      }
      return this.applyIncomingCloudRecord(res.data, { silent });
    }
    return false;
  }

  startCloudSync(getCurrentTimestamp) {
    if (typeof getCurrentTimestamp === 'function') {
      this.getCurrentTimestamp = getCurrentTimestamp;
    }
    this.stopCloudSync();
    if (!this.isCloudEnabled()) return;

    this.connectEventSource();

    // Gentle fallback poll only when SSE isn't actively open (e.g., strict proxy or background recovery)
    this.pollTimer = setInterval(() => {
      if (!this.isCloudEnabled()) return;
      if (!this.sseConnected || !this.eventSource || this.eventSource.readyState !== 1) {
        this.syncOnce({ silent: false }).catch(() => {});
      }
    }, 15000);

    // Re-sync & reconnect immediately when iPhone/Android PWA wakes from background
    if (!this.lifecycleBound && typeof document !== 'undefined') {
      this.lifecycleBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.isCloudEnabled()) {
          this.syncOnce({ silent: false }).catch(() => {});
          if (!this.eventSource || this.eventSource.readyState === 2) {
            this.connectEventSource();
          }
        }
      });
      window.addEventListener('online', () => {
        if (this.isCloudEnabled()) {
          this.syncOnce({ silent: false }).catch(() => {});
          this.connectEventSource();
        }
      });
    }
  }

  stopCloudSync() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.eventSource) {
      try { this.eventSource.close(); } catch (_) {}
      this.eventSource = null;
    }
    this.sseConnected = false;
  }
}

export function calculateSplitSettlements(expenses, members) {
  const balances = {};
  members.forEach((m) => { balances[m] = 0; });

  expenses.forEach((e) => {
    const payer = e.paidBy || members[0];
    const splitList = (e.splitBetween && e.splitBetween.length > 0) ? e.splitBetween : [payer];
    const share = e.amountJpy / splitList.length;

    if (balances[payer] === undefined) balances[payer] = 0;
    balances[payer] += e.amountJpy;
    splitList.forEach((m) => {
      if (balances[m] === undefined) balances[m] = 0;
      balances[m] -= share;
    });
  });

  const debtors = [];
  const creditors = [];
  Object.entries(balances).forEach(([person, bal]) => {
    const rounded = Math.round(bal);
    if (rounded < -1) debtors.push({ person, amount: -rounded });
    else if (rounded > 1) creditors.push({ person, amount: rounded });
  });

  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0) {
      transfers.push({ from: debtors[i].person, to: creditors[j].person, amountJpy: pay });
    }
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount <= 1) i++;
    if (creditors[j].amount <= 1) j++;
  }

  return { balances, transfers };
}
