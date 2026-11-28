// Collaborative Editing Engine (Multi-Trip v2 + v1 Migration)
import { normalizeWorkspaceState } from './data.js';

const STORAGE_KEY = 'tabinote_trip_state_v1';
const CLOUD_CFG_KEY = 'tabinote_cloud_cfg_v1';

export class CollabEngine {
  constructor(initialFactory, onExternalUpdate) {
    this.initialFactory = initialFactory;
    this.onExternalUpdate = onExternalUpdate;
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('tabinote_sync_v2') : null;
    this.cloudCfg = this.loadCloudConfig();
    this.pollTimer = null;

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
    if (window.location.hash.startsWith('#sync=')) {
      try {
        const encoded = window.location.hash.slice(6);
        const decoded = decodeURIComponent(escape(atob(encoded)));
        const parsed = normalizeWorkspaceState(JSON.parse(decoded));
        this.saveLocalOnly(parsed);
        history.replaceState(null, '', window.location.pathname + window.location.search);
        return { state: parsed, importedFromLink: true };
      } catch (e) {
        console.warn('Invalid sync link:', e);
      }
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = normalizeWorkspaceState(JSON.parse(raw));
        this.saveLocalOnly(parsed);
        return { state: parsed, importedFromLink: false };
      }
    } catch (_) {}

    const initial = this.initialFactory();
    this.saveLocalOnly(initial);
    return { state: initial, importedFromLink: false };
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
    const saved = this.saveLocalOnly(state);
    if (this.channel) {
      this.channel.postMessage({ type: 'STATE_SYNC', payload: state });
    }
    if (this.isCloudEnabled()) {
      this.pushToSupabase(state).catch(() => {});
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
    const json = JSON.stringify(lite);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return {
      url: `${window.location.origin}${window.location.pathname}#sync=${b64}`,
      strippedCount
    };
  }

  exportJsonString(state) {
    return JSON.stringify(state, null, 2);
  }

  importJsonString(raw) {
    const parsed = normalizeWorkspaceState(JSON.parse(raw));
    this.broadcastAndPersist(parsed);
    return parsed;
  }

  loadCloudConfig() {
    try {
      return JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || 'null') || { url: '', anonKey: '', roomId: 'jp-2026-1215' };
    } catch (_) {
      return { url: '', anonKey: '', roomId: 'jp-2026-1215' };
    }
  }

  saveCloudConfig(cfg) {
    this.cloudCfg = {
      url: (cfg.url || '').trim().replace(/\/$/, ''),
      anonKey: (cfg.anonKey || '').trim(),
      roomId: (cfg.roomId || 'jp-2026-1215').trim()
    };
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(this.cloudCfg));
    this.startCloudPolling();
  }

  isCloudEnabled() {
    return Boolean(this.cloudCfg.url && this.cloudCfg.anonKey && this.cloudCfg.roomId);
  }

  async pushToSupabase(state) {
    if (!this.isCloudEnabled()) return false;
    const { url, anonKey, roomId } = this.cloudCfg;
    const res = await fetch(`${url}/rest/v1/trip_rooms`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        room_id: roomId,
        payload: state,
        updated_at: state.updatedAt || Date.now()
      })
    });
    return res.ok;
  }

  async pullFromSupabase(currentUpdatedAt) {
    if (!this.isCloudEnabled()) return null;
    const { url, anonKey, roomId } = this.cloudCfg;
    const res = await fetch(`${url}/rest/v1/trip_rooms?room_id=eq.${encodeURIComponent(roomId)}&select=payload,updated_at`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (rows?.[0]?.payload && rows[0].updated_at > (currentUpdatedAt || 0)) {
      return normalizeWorkspaceState(rows[0].payload);
    }
    return null;
  }

  startCloudPolling(getCurrentTimestamp) {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (!this.isCloudEnabled()) return;
    this.pollTimer = setInterval(async () => {
      try {
        const ts = typeof getCurrentTimestamp === 'function' ? getCurrentTimestamp() : 0;
        const remote = await this.pullFromSupabase(ts);
        if (remote) {
          this.saveLocalOnly(remote);
          this.onExternalUpdate(remote, '☁️ 已同步旅伴的最新雲端更新');
        }
      } catch (_) {}
    }, 6000);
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
