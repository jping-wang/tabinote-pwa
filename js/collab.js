// Collaborative Editing Engine — LocalStorage + BroadcastChannel + LINE Share + Multi-Profile Cloud Sync (Supabase & Firebase)
import { normalizeWorkspaceState } from './data.js';

const STORAGE_KEY = 'tabinote_trip_state_v1';
const CLOUD_CFG_KEY = 'tabinote_cloud_cfg_v2';
const CLOUD_PROFILES_KEY = 'tabinote_cloud_profiles_v1';
const PROFILE_WORKSPACES_KEY = 'tabinote_profile_workspaces_v1';
const AUTO_SNAPSHOTS_KEY = 'tabinote_auto_snapshots_v1';
const LEGACY_CLOUD_CFG_KEY = 'tabinote_cloud_cfg_v1';

function sanitizeCloudUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  return u.replace(/\/+$/, '').replace(/\.json$/i, '');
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

function pruneDeletedIds(deletedMap = {}) {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const out = {};
  Object.entries(deletedMap || {}).forEach(([id, ts]) => {
    const n = Number(ts) || 0;
    if (n >= cutoff) out[id] = n;
  });
  return out;
}

function mergeById(localArr = [], remoteArr = [], deletedIds = {}, preferLocal = true) {
  const map = new Map();
  const addOrMerge = (arr, isLocal) => {
    (arr || []).forEach((item) => {
      if (!item || !item.id) return;
      if (deletedIds[item.id]) return;
      if (!map.has(item.id)) {
        map.set(item.id, { item, isLocal });
        return;
      }
      const prev = map.get(item.id);
      const prevTs = Number(prev.item.updatedAt || 0);
      const curTs = Number(item.updatedAt || 0);
      if (curTs > prevTs || (curTs === prevTs && (isLocal ? preferLocal : !preferLocal))) {
        map.set(item.id, { item, isLocal });
      }
    });
  };
  // Preserve remote order as base, then append/update local additions
  addOrMerge(remoteArr, false);
  addOrMerge(localArr, true);
  return Array.from(map.values()).map((v) => v.item);
}

export function mergeWorkspaces(localRaw, remoteRaw) {
  const local = normalizeWorkspaceState(localRaw);
  const remote = normalizeWorkspaceState(remoteRaw);
  const mergedDeleted = pruneDeletedIds({
    ...(remote.deletedIds || {}),
    ...(local.deletedIds || {})
  });

  const tripMap = new Map();
  (remote.trips || []).forEach((t) => {
    if (t?.id && !mergedDeleted[t.id]) tripMap.set(t.id, t);
  });
  (local.trips || []).forEach((lt) => {
    if (!lt?.id || mergedDeleted[lt.id]) return;
    if (!tripMap.has(lt.id)) {
      tripMap.set(lt.id, lt);
      return;
    }
    const rt = tripMap.get(lt.id);
    // Merge days by isoDate / dayNumber
    const dayMap = new Map();
    const dayKey = (d) => d?.isoDate || `day-${d?.dayNumber || ''}`;
    (rt.days || []).forEach((d) => dayMap.set(dayKey(d), { ...d, items: (d.items || []).filter((i) => !mergedDeleted[i.id]) }));
    (lt.days || []).forEach((ld) => {
      const k = dayKey(ld);
      if (!dayMap.has(k)) {
        dayMap.set(k, { ...ld, items: (ld.items || []).filter((i) => !mergedDeleted[i.id]) });
        return;
      }
      const rd = dayMap.get(k);
      const mergedItems = mergeById(ld.items, rd.items, mergedDeleted, true);
      const mergedCities = Array.isArray(ld.cities) && ld.cities.length > 0 ? ld.cities : rd.cities;
      dayMap.set(k, { ...rd, ...ld, cities: mergedCities, items: mergedItems });
    });

    const memberSet = new Set([...(rt.members || []), ...(lt.members || [])].filter((m) => !mergedDeleted[`member:${m}`]));
    const members = memberSet.size > 0 ? Array.from(memberSet) : (lt.members || ['我']);
    const currentUser = members.includes(lt.currentUser) ? lt.currentUser : members[0];

    tripMap.set(lt.id, {
      ...rt,
      ...lt,
      members,
      currentUser,
      days: Array.from(dayMap.values()).sort((a, b) => (a.dayNumber || 0) - (b.dayNumber || 0)),
      shoppingList: mergeById(lt.shoppingList, rt.shoppingList, mergedDeleted, true),
      expenses: mergeById(lt.expenses, rt.expenses, mergedDeleted, true),
      tickets: mergeById(lt.tickets, rt.tickets, mergedDeleted, true),
      hotels: mergeById(lt.hotels, rt.hotels, mergedDeleted, true),
      packingList: mergeById(lt.packingList, rt.packingList, mergedDeleted, true)
    });
  });

  const mergedTrips = Array.from(tripMap.values());
  const activeTripId = mergedTrips.some((t) => t.id === local.activeTripId)
    ? local.activeTripId
    : mergedTrips[0]?.id || local.activeTripId;

  return {
    version: 2,
    activeTripId,
    customCities: { ...(remote.customCities || {}), ...(local.customCities || {}) },
    trips: mergedTrips,
    deletedIds: mergedDeleted,
    updatedAt: Math.max(Date.now(), Number(local.updatedAt || 0) + 1, Number(remote.updatedAt || 0) + 1)
  };
}

function normalizeProfile(raw = {}) {
  const url = sanitizeCloudUrl(raw.url);
  const provider = raw.provider === 'supabase' || (/supabase\.co/i.test(url) && raw.provider !== 'firebase')
    ? 'supabase'
    : 'firebase';
  const members = Array.isArray(raw.members)
    ? raw.members.map((m) => String(m || '').trim()).filter(Boolean)
    : [];
  return {
    id: raw.id || `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(raw.name || '').trim() || (provider === 'supabase' ? 'Supabase 雲端' : 'Firebase 雲端'),
    provider,
    url,
    anonKey: String(raw.anonKey || '').trim(),
    roomId: sanitizeRoomId(raw.roomId),
    members,
    currentUser: String(raw.currentUser || '').trim()
  };
}

export class CollabEngine {
  constructor(initialFactory, onExternalUpdate) {
    this.initialFactory = initialFactory;
    this.onExternalUpdate = onExternalUpdate;
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('tabinote_sync_v2') : null;
    this.cloudStore = this.loadCloudProfilesStore();
    this.cloudCfg = this.getActiveCloudProfile() || { id: '', name: '', provider: 'supabase', url: '', anonKey: '', roomId: '' };
    this.eventSource = null;
    this.pollTimer = null;
    this.getCurrentTimestamp = () => 0;
    this.lastPushedUpdatedAt = 0;
    this.lastKnownCloudUpdatedAt = 0;
    this.lastSyncAt = null;
    this.sseConnected = false;
    this.lifecycleBound = false;
    this._syncInFlight = false;
    this._pendingPushState = null;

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
    let inviteGoogleKey = '';

    // 1. One-click family cloud invite link (#cloud=...)
    if (window.location.hash.startsWith('#cloud=')) {
      try {
        const encoded = window.location.hash.slice(7);
        const cfg = JSON.parse(decodeBase64Utf8(encoded));
        if (cfg && cfg.u && cfg.r) {
          const provider = cfg.p === 'supabase' ? 'supabase' : 'firebase';
          this.saveCloudProfile({
            name: cfg.n || '家人雲端群組',
            provider,
            url: cfg.u,
            anonKey: cfg.k || '',
            roomId: cfg.r
          });
          joinedCloudInvite = true;
          if (cfg.g) {
            inviteGoogleKey = String(cfg.g).trim();
            try { localStorage.setItem('tabinote_google_places_key_v1', inviteGoogleKey); } catch (_) {}
          }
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
        return { state: parsed, importedFromLink: true, joinedCloudInvite, inviteGoogleKey, isFreshLocal: false };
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
        return { state: parsed, importedFromLink: false, joinedCloudInvite, inviteGoogleKey, isFreshLocal: false };
      }
    } catch (_) {}

    // 4. Fresh default state (mark updatedAt = 0 so joining cloud never overwrites existing family data)
    const initial = this.initialFactory();
    initial.updatedAt = 0;
    this.saveLocalOnly(initial);
    return { state: initial, importedFromLink: false, joinedCloudInvite, inviteGoogleKey, isFreshLocal: true };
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

  markDeleted(state, id) {
    if (!state || !id) return;
    if (!state.deletedIds || typeof state.deletedIds !== 'object') state.deletedIds = {};
    state.deletedIds[id] = Date.now();
  }

  unmarkDeleted(state, id) {
    if (!state?.deletedIds || !id) return;
    delete state.deletedIds[id];
  }

  broadcastAndPersist(state) {
    state.updatedAt = Date.now();
    this.lastPushedUpdatedAt = state.updatedAt;
    const saved = this.saveLocalOnly(state);
    if (this.cloudCfg?.id) {
      this.saveProfileWorkspace(this.cloudCfg.id, state);
    }
    this.maybeCreateDailySnapshot(state);
    if (this.channel) {
      this.channel.postMessage({ type: 'STATE_SYNC', payload: state });
    }
    if (this.isCloudEnabled()) {
      this.safePushWithMerge(state).catch(() => {});
    }
    return saved;
  }

  // Pull-before-push smart merge so two people editing simultaneously never wipe each other's changes
  async safePushWithMerge(localState) {
    if (!this.isCloudEnabled()) return false;
    if (this._syncInFlight) {
      this._pendingPushState = localState;
      return false;
    }
    this._syncInFlight = true;
    try {
      let stateToPush = localState;
      const check = await this.pullFromCloud(0, { force: true });
      if (check.ok && check.exists && check.data) {
        const remoteTs = Number(check.data.updatedAt || 0);
        if (remoteTs > this.lastKnownCloudUpdatedAt && remoteTs !== this.lastPushedUpdatedAt) {
          stateToPush = mergeWorkspaces(localState, check.data.state);
          this.saveLocalOnly(stateToPush);
          if (this.cloudCfg?.id) this.saveProfileWorkspace(this.cloudCfg.id, stateToPush);
          this.onExternalUpdate(stateToPush, '已自動合併旅伴的同時編輯');
        }
      }
      const res = await this.pushToCloud(stateToPush);
      if (res.ok) {
        this.lastKnownCloudUpdatedAt = Number(stateToPush.updatedAt || Date.now());
      }
      return res.ok;
    } finally {
      this._syncInFlight = false;
      if (this._pendingPushState) {
        const nextState = this._pendingPushState;
        this._pendingPushState = null;
        this.safePushWithMerge(nextState).catch(() => {});
      }
    }
  }

  // One-tap bidirectional sync for header sync button
  async manualMergeSync(localState) {
    if (!this.isCloudEnabled()) return { ok: false, message: '尚未設定雲端同步' };
    if (this._syncInFlight) return { ok: false, message: '正在同步中，請稍候' };
    this._syncInFlight = true;
    try {
      const check = await this.pullFromCloud(0, { force: true });
      if (!check.ok) return { ok: false, message: check.error || '雲端連線失敗，請檢查網路' };
      if (!check.exists || !check.data) {
        const pushed = await this.pushToCloud(localState);
        if (pushed.ok) this.lastKnownCloudUpdatedAt = Number(localState.updatedAt || Date.now());
        return { ok: pushed.ok, message: pushed.ok ? '已上傳目前行程至雲端' : (pushed.error || '上傳失敗') };
      }
      const remoteTs = Number(check.data.updatedAt || 0);
      const localTs = Number(localState?.updatedAt || 0);
      const merged = mergeWorkspaces(localState, check.data.state);
      this.saveLocalOnly(merged);
      if (this.cloudCfg?.id) this.saveProfileWorkspace(this.cloudCfg.id, merged);
      this.lastKnownCloudUpdatedAt = Math.max(this.lastKnownCloudUpdatedAt, remoteTs);
      if (localTs > remoteTs) {
        const pushed = await this.pushToCloud(merged);
        if (pushed.ok) this.lastKnownCloudUpdatedAt = Number(merged.updatedAt || Date.now());
      }
      this.onExternalUpdate(merged, '');
      return { ok: true, message: '已完成雙向同步，資料已是最新' };
    } finally {
      this._syncInFlight = false;
      if (this._pendingPushState) {
        const nextState = this._pendingPushState;
        this._pendingPushState = null;
        this.safePushWithMerge(nextState).catch(() => {});
      }
    }
  }

  // --- Per-Profile Local Workspace Isolation & Auto Time-Machine Snapshots ---
  loadProfileWorkspacesMap() {
    try { return JSON.parse(localStorage.getItem(PROFILE_WORKSPACES_KEY) || '{}') || {}; } catch (_) { return {}; }
  }

  saveProfileWorkspace(profileId, state) {
    if (!profileId || !state) return;
    try {
      const map = this.loadProfileWorkspacesMap();
      map[profileId] = state;
      localStorage.setItem(PROFILE_WORKSPACES_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  loadProfileWorkspace(profileId) {
    if (!profileId) return null;
    const map = this.loadProfileWorkspacesMap();
    if (!map[profileId]) return null;
    try { return normalizeWorkspaceState(map[profileId]); } catch (_) { return null; }
  }

  getAutoSnapshots() {
    try {
      const list = JSON.parse(localStorage.getItem(AUTO_SNAPSHOTS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  createAutoSnapshot(reason, state, { minIntervalMs = 0 } = {}) {
    if (!state) return false;
    const list = this.getAutoSnapshots();
    if (minIntervalMs > 0 && list[0] && Date.now() - list[0].createdAt < minIntervalMs) {
      return false;
    }
    // Strip heavy base64 images inside automatic snapshots so 6 snapshots fit comfortably in localStorage
    const compact = JSON.parse(JSON.stringify(state));
    (compact.trips || []).forEach((t) => {
      (t.days || []).forEach((d) => {
        (d.items || []).forEach((it) => { if (Array.isArray(it.photos)) it.photos = []; });
      });
      (t.tickets || []).forEach((tk) => { if (tk.image) tk.image = ''; });
    });
    const activeTrip = (compact.trips || []).find((t) => t.id === compact.activeTripId) || compact.trips?.[0];
    const entry = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      reason: String(reason || '自動備份'),
      createdAt: Date.now(),
      tripCount: (compact.trips || []).length,
      activeTitle: activeTrip?.tripTitle || '未命名旅程',
      cloudName: this.cloudCfg?.name || '本機',
      state: compact
    };
    const next = [entry, ...list].slice(0, 6);
    try {
      localStorage.setItem(AUTO_SNAPSHOTS_KEY, JSON.stringify(next));
      return true;
    } catch (_) {
      try {
        localStorage.setItem(AUTO_SNAPSHOTS_KEY, JSON.stringify(next.slice(0, 3)));
        return true;
      } catch (_) {
        return false;
      }
    }
  }

  maybeCreateDailySnapshot(state) {
    // Save at most once every 12 hours automatically during edits
    this.createAutoSnapshot('定時自動備份', state, { minIntervalMs: 12 * 60 * 60 * 1000 });
  }

  deleteAutoSnapshot(id) {
    const next = this.getAutoSnapshots().filter((s) => s.id !== id);
    try { localStorage.setItem(AUTO_SNAPSHOTS_KEY, JSON.stringify(next)); } catch (_) {}
  }

  createShareUrl(state) {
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

  createCloudInviteUrl(extra = {}) {
    if (!this.isCloudEnabled()) return '';
    const payload = {
      p: this.cloudCfg.provider || 'firebase',
      u: this.cloudCfg.url,
      r: this.cloudCfg.roomId,
      n: this.cloudCfg.name || ''
    };
    if (payload.p === 'supabase' && this.cloudCfg.anonKey) {
      payload.k = this.cloudCfg.anonKey;
    }
    if (extra.googleKey) {
      payload.g = String(extra.googleKey).trim();
    }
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

  // --- Multi-Profile Cloud Configs (Supabase & Firebase) ---
  loadCloudProfilesStore() {
    try {
      const store = JSON.parse(localStorage.getItem(CLOUD_PROFILES_KEY) || 'null');
      if (store && Array.isArray(store.profiles)) {
        const profiles = store.profiles.map(normalizeProfile).filter((p) => p.url && p.roomId);
        return { activeId: store.activeId || '', profiles };
      }
      // Migrate from v2 or v1 single config
      for (const key of [CLOUD_CFG_KEY, LEGACY_CLOUD_CFG_KEY]) {
        const legacy = JSON.parse(localStorage.getItem(key) || 'null');
        if (legacy && legacy.url && legacy.roomId) {
          const prof = normalizeProfile({
            id: 'cp-migrated',
            name: legacy.name || (/supabase\.co/i.test(legacy.url) ? '預設 Supabase' : '預設家庭雲端'),
            provider: legacy.provider || (/supabase\.co/i.test(legacy.url) ? 'supabase' : 'firebase'),
            url: legacy.url,
            anonKey: legacy.anonKey || '',
            roomId: legacy.roomId
          });
          const migrated = { activeId: prof.id, profiles: [prof] };
          localStorage.setItem(CLOUD_PROFILES_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch (_) {}
    return { activeId: '', profiles: [] };
  }

  saveCloudProfilesStore() {
    localStorage.setItem(CLOUD_PROFILES_KEY, JSON.stringify(this.cloudStore));
  }

  getCloudProfiles() {
    return this.cloudStore.profiles.slice();
  }

  getActiveCloudProfile() {
    if (!this.cloudStore.activeId) return null;
    return this.cloudStore.profiles.find((p) => p.id === this.cloudStore.activeId) || null;
  }

  saveCloudProfile(cfg) {
    const existingIdx = this.cloudStore.profiles.findIndex(
      (p) => (cfg.id && p.id === cfg.id) || (p.provider === (cfg.provider || 'firebase') && p.url === sanitizeCloudUrl(cfg.url) && p.roomId === sanitizeRoomId(cfg.roomId))
    );
    const prev = existingIdx >= 0 ? this.cloudStore.profiles[existingIdx] : null;
    const normalized = normalizeProfile({
      ...cfg,
      members: cfg.members && cfg.members.length ? cfg.members : (prev?.members || []),
      currentUser: cfg.currentUser || prev?.currentUser || ''
    });
    if (existingIdx >= 0) {
      normalized.id = prev.id;
      this.cloudStore.profiles[existingIdx] = normalized;
    } else {
      this.cloudStore.profiles.push(normalized);
    }
    this.cloudStore.activeId = normalized.id;
    this.cloudCfg = normalized;
    this.saveCloudProfilesStore();
    return normalized;
  }

  updateActiveProfileCompanions(members, currentUser) {
    if (!this.cloudCfg?.id) return;
    const cleanMembers = Array.isArray(members) ? members.map((m) => String(m || '').trim()).filter(Boolean) : [];
    const cleanUser = String(currentUser || '').trim();
    this.cloudCfg.members = cleanMembers;
    this.cloudCfg.currentUser = cleanUser;
    const idx = this.cloudStore.profiles.findIndex((p) => p.id === this.cloudCfg.id);
    if (idx >= 0) {
      this.cloudStore.profiles[idx].members = cleanMembers;
      this.cloudStore.profiles[idx].currentUser = cleanUser;
      this.saveCloudProfilesStore();
    }
  }

  switchCloudProfile(id) {
    this.stopCloudSync();
    const found = this.cloudStore.profiles.find((p) => p.id === id) || null;
    this.cloudStore.activeId = found ? found.id : '';
    this.cloudCfg = found || { id: '', name: '', provider: 'supabase', url: '', anonKey: '', roomId: '' };
    this.lastSyncAt = null;
    this.saveCloudProfilesStore();
    return found;
  }

  deleteCloudProfile(id) {
    this.cloudStore.profiles = this.cloudStore.profiles.filter((p) => p.id !== id);
    if (this.cloudStore.activeId === id) {
      this.stopCloudSync();
      this.cloudStore.activeId = '';
      this.cloudCfg = { id: '', name: '', provider: 'supabase', url: '', anonKey: '', roomId: '' };
      this.lastSyncAt = null;
    }
    this.saveCloudProfilesStore();
  }

  saveCloudConfig(cfg) {
    return this.saveCloudProfile(cfg);
  }

  disconnectCloud() {
    this.stopCloudSync();
    this.cloudStore.activeId = '';
    this.cloudCfg = { id: '', name: '', provider: 'supabase', url: '', anonKey: '', roomId: '' };
    this.saveCloudProfilesStore();
    this.lastSyncAt = null;
  }

  isCloudEnabled() {
    if (!this.cloudCfg?.url || !this.cloudCfg?.roomId) return false;
    if (this.cloudCfg.provider === 'supabase') return Boolean(this.cloudCfg.anonKey);
    return true;
  }

  getFirebaseEndpoint() {
    const { url, roomId } = this.cloudCfg;
    return `${url}/tabinote_rooms/${encodeURIComponent(roomId)}.json`;
  }

  parseFirebaseRecord(record) {
    if (!record || typeof record !== 'object') return null;
    try {
      let rawPayload = null;
      if (typeof record.payloadJson === 'string') rawPayload = JSON.parse(record.payloadJson);
      else if (record.payload && typeof record.payload === 'object') rawPayload = record.payload;
      else if (record.version === 2 && Array.isArray(record.trips)) rawPayload = record;
      if (!rawPayload) return null;
      const state = normalizeWorkspaceState(rawPayload);
      const updatedAt = Number(record.updatedAt || state.updatedAt || 0);
      state.updatedAt = updatedAt;
      return { state, updatedAt, updatedBy: record.updatedBy || '' };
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

    if (this.cloudCfg.provider === 'supabase') {
      const { url, anonKey, roomId } = this.cloudCfg;
      try {
        const res = await fetch(`${url}/rest/v1/trip_rooms`, {
          method: 'POST',
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates'
          },
          body: JSON.stringify({ room_id: roomId, payload: state, updated_at: updatedAt })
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

    if (this.cloudCfg.provider === 'supabase') {
      const { url, anonKey, roomId } = this.cloudCfg;
      try {
        const res = await fetch(
          `${url}/rest/v1/trip_rooms?room_id=eq.${encodeURIComponent(roomId)}&select=payload,updated_at`,
          { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }, cache: 'no-store' }
        );
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          return { ok: false, status: res.status, error: text || `HTTP ${res.status}`, exists: false, data: null };
        }
        const rows = await res.json();
        this.lastSyncAt = Date.now();
        if (!rows?.[0]?.payload) return { ok: true, exists: false, data: null };
        const state = normalizeWorkspaceState(rows[0].payload);
        const updatedAt = Number(rows[0].updated_at || state.updatedAt || 0);
        state.updatedAt = updatedAt;
        const activeTrip = (state.trips || []).find((t) => t.id === state.activeTripId) || state.trips?.[0];
        if (force || updatedAt > (currentUpdatedAt || 0)) {
          return { ok: true, exists: true, data: { state, updatedAt, updatedBy: activeTrip?.currentUser || '' } };
        }
        return { ok: true, exists: true, data: null, upToDate: true };
      } catch (err) {
        return { ok: false, error: err?.message || '網路連線失敗', exists: false, data: null };
      }
    }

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
    this.lastKnownCloudUpdatedAt = Math.max(this.lastKnownCloudUpdatedAt, Number(parsed.updatedAt || 0));

    // Merge incoming cloud state with current local state so concurrent local items aren't dropped
    let nextState = parsed.state;
    try {
      const localRaw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (localRaw && Number(localRaw.updatedAt || 0) > 0 && Number(localRaw.updatedAt || 0) !== Number(this.lastKnownCloudUpdatedAt)) {
        nextState = mergeWorkspaces(localRaw, parsed.state);
        nextState.updatedAt = Math.max(Number(parsed.updatedAt || 0), Number(localRaw.updatedAt || 0));
      }
    } catch (_) {}

    // Preserve this device's own currentUser for the active cloud profile, and sync profile's member list
    const activeTrip = (nextState.trips || []).find((t) => t.id === nextState.activeTripId) || nextState.trips?.[0];
    if (activeTrip && this.isCloudEnabled()) {
      if (this.cloudCfg.currentUser && activeTrip.members?.includes(this.cloudCfg.currentUser)) {
        activeTrip.currentUser = this.cloudCfg.currentUser;
      }
      if (Array.isArray(activeTrip.members) && activeTrip.members.length > 0) {
        this.updateActiveProfileCompanions(activeTrip.members, activeTrip.currentUser);
      }
    }
    this.saveLocalOnly(nextState);
    if (this.cloudCfg?.id) this.saveProfileWorkspace(this.cloudCfg.id, nextState);
    const notice = silent
      ? ''
      : parsed.updatedBy
        ? `已同步「${parsed.updatedBy}」的最新更新`
        : '已同步旅伴的最新行程';
    this.onExternalUpdate(nextState, notice);
    return true;
  }

  connectEventSource() {
    if (this.eventSource) {
      try { this.eventSource.close(); } catch (_) {}
      this.eventSource = null;
    }
    this.sseConnected = false;
    if (!this.isCloudEnabled() || this.cloudCfg.provider !== 'firebase' || typeof EventSource === 'undefined') return;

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

    if (this.cloudCfg.provider === 'firebase') {
      this.connectEventSource();
      this.pollTimer = setInterval(() => {
        if (!this.isCloudEnabled()) return;
        if (!this.sseConnected || !this.eventSource || this.eventSource.readyState !== 1) {
          this.syncOnce({ silent: false }).catch(() => {});
        }
      }, 15000);
    } else {
      // Supabase polling
      this.pollTimer = setInterval(() => {
        if (this.isCloudEnabled()) this.syncOnce({ silent: false }).catch(() => {});
      }, 6000);
    }

    if (!this.lifecycleBound && typeof document !== 'undefined') {
      this.lifecycleBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.isCloudEnabled()) {
          this.syncOnce({ silent: false }).catch(() => {});
          if (this.cloudCfg.provider === 'firebase' && (!this.eventSource || this.eventSource.readyState === 2)) {
            this.connectEventSource();
          }
        }
      });
      window.addEventListener('online', () => {
        if (this.isCloudEnabled()) {
          this.syncOnce({ silent: false }).catch(() => {});
          if (this.cloudCfg.provider === 'firebase') this.connectEventSource();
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

export function calculateSplitSettlements(expenses, members, exchangeRate = null) {
  const balances = {};
  const rate = Number(exchangeRate) || 0;
  members.forEach((m) => { balances[m] = 0; });

  expenses.forEach((e) => {
    const payer = e.paidBy || members[0];
    const splitList = (e.splitBetween && e.splitBetween.length > 0) ? e.splitBetween : [payer];
    const amt = (e.inputCurrency === 'TWD' && e.inputAmount != null && rate > 0)
      ? (Number(e.inputAmount) || 0) / rate
      : (Number(e.amountJpy) || 0);
    const share = amt / splitList.length;

    if (balances[payer] === undefined) balances[payer] = 0;
    balances[payer] += amt;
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
