// Firebase Auth + Cloud Firestore Structured Realtime Sync Engine (Zero-Build ESM CDN)
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  arrayUnion,
  arrayRemove
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { normalizeWorkspaceState } from './data.js';

const ACTIVE_ROOM_KEY = 'tabinote_fs_active_room_v1';
const NICKNAME_KEY = 'tabinote_fs_nickname_v1';
const SUBCOLLECTIONS = [
  { key: 'shoppingList', col: 'shopping' },
  { key: 'expenses', col: 'expenses' },
  { key: 'tickets', col: 'tickets' },
  { key: 'hotels', col: 'hotels' },
  { key: 'packingList', col: 'packing' }
];
const COL_LABELS = {
  days: '行程',
  shopping: '購物',
  expenses: '記帳',
  tickets: '票券',
  hotels: '住宿',
  packing: '行李',
  trips: '旅程設定'
};

function safeDocId(raw, fallback = 'item') {
  const s = String(raw || '').trim().replace(/[\/\\?#[\]]+/g, '-').slice(0, 120);
  return s || `${fallback}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function dayDocId(day, idx = 0) {
  return safeDocId(day?.isoDate || `day-${day?.dayNumber || idx + 1}`, `day-${idx + 1}`);
}

function stripUndefined(val) {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((v) => (v === undefined ? null : stripUndefined(v)));
  const out = {};
  Object.entries(val).forEach(([k, v]) => {
    if (v !== undefined) out[k] = stripUndefined(v);
  });
  return out;
}

function randomCode(len = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  const bytes = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  } else {
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function extractTripMeta(trip) {
  const {
    days,
    shoppingList,
    expenses,
    tickets,
    hotels,
    packingList,
    ...meta
  } = trip || {};
  return stripUndefined({
    ...meta,
    id: safeDocId(trip?.id, 'trip'),
    updatedAt: Number(trip?.updatedAt || Date.now())
  });
}

function stableStringify(obj) {
  try {
    return JSON.stringify(stripUndefined(obj));
  } catch (_) {
    return '';
  }
}

export class FirebaseCloudEngine {
  constructor() {
    this.app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    this.auth = getAuth(this.app);
    try {
      this.db = initializeFirestore(this.app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      });
    } catch (_) {
      this.db = getFirestore(this.app);
    }

    this.user = null;
    this.nickname = this._loadNickname();
    this.rooms = [];
    this.history = [];
    this.activeRoomId = this._loadActiveRoomId();
    this.activeRoomMeta = null;
    this.connected = false;
    this.lastSyncAt = null;
    this.lastError = '';

    this._authUnsub = null;
    this._roomUnsub = null;
    this._tripsUnsub = null;
    this._historyUnsub = null;
    this._tripSubUnsubs = new Map(); // tripId -> unsub[]
    this._roomState = null; // { meta, trips: Map<id, meta>, subs: Map<id, { days, shoppingList, expenses, tickets, hotels, packingList }> }
    this._lastPushedHashes = new Map(); // path -> json string hash
    this._emitTimer = null;
    this._onRemoteWorkspace = null;
    this._onHistoryChange = null;
    this._pushQueue = Promise.resolve();
    this._isApplyingRemote = false;
  }

  _loadNickname() {
    try { return String(localStorage.getItem(NICKNAME_KEY) || '').trim().slice(0, 40); } catch (_) { return ''; }
  }

  _saveNickname(name) {
    this.nickname = String(name || '').trim().slice(0, 40);
    try {
      if (this.nickname) localStorage.setItem(NICKNAME_KEY, this.nickname);
      else localStorage.removeItem(NICKNAME_KEY);
    } catch (_) {}
  }

  _loadActiveRoomId() {
    try { return localStorage.getItem(ACTIVE_ROOM_KEY) || ''; } catch (_) { return ''; }
  }

  _saveActiveRoomId(roomId) {
    this.activeRoomId = roomId || '';
    try {
      if (this.activeRoomId) localStorage.setItem(ACTIVE_ROOM_KEY, this.activeRoomId);
      else localStorage.removeItem(ACTIVE_ROOM_KEY);
    } catch (_) {}
  }

  isSignedIn() {
    return Boolean(this.user);
  }

  isActive() {
    return Boolean(this.user && this.activeRoomId);
  }

  getDisplayName() {
    return this.nickname || this.user?.displayName || this.user?.email?.split('@')[0] || '我';
  }

  getActiveRoom() {
    if (!this.activeRoomId) return null;
    return this.rooms.find((r) => r.id === this.activeRoomId) || this.activeRoomMeta || null;
  }

  async setNickname(rawName) {
    if (!this.user) throw new Error('請先登入 Google 帳號');
    const clean = String(rawName || '').trim().slice(0, 40);
    if (!clean) throw new Error('暱稱不能為空白');
    this._saveNickname(clean);
    const now = Date.now();
    await setDoc(doc(this.db, 'users', this.user.uid), {
      displayName: clean,
      updatedAt: now
    }, { merge: true });
    if (this.activeRoomId) {
      try {
        await updateDoc(doc(this.db, 'rooms', this.activeRoomId), {
          [`memberNames.${this.user.uid}`]: clean,
          updatedAt: now,
          updatedBy: clean
        });
      } catch (err) {
        console.warn('Failed to update room memberName:', err);
      }
    }
    return clean;
  }

  async appendHistory(summary, roomId = this.activeRoomId) {
    if (!this.user || !roomId) return false;
    const cleanSummary = String(summary || '').trim().slice(0, 300);
    if (!cleanSummary) return false;
    const entryId = `h-${Date.now()}-${randomCode(4)}`;
    try {
      await setDoc(doc(this.db, 'rooms', roomId, 'history', entryId), {
        id: entryId,
        uid: this.user.uid,
        author: this.getDisplayName().slice(0, 100),
        summary: cleanSummary,
        updatedAt: Date.now()
      });
      return true;
    } catch (err) {
      console.warn('Failed to append history:', err);
      return false;
    }
  }

  init(onAuthChange) {
    if (this._authUnsub) this._authUnsub();
    this._authUnsub = onAuthStateChanged(this.auth, async (user) => {
      this.user = user || null;
      this.lastError = '';
      if (user) {
        try {
          const userSnap = await getDoc(doc(this.db, 'users', user.uid));
          if (userSnap.exists() && userSnap.data()?.displayName) {
            this._saveNickname(userSnap.data().displayName);
          }
          await setDoc(doc(this.db, 'users', user.uid), {
            displayName: this.getDisplayName().slice(0, 100),
            email: user.email || '',
            photoURL: user.photoURL || '',
            updatedAt: Date.now()
          }, { merge: true });
        } catch (err) {
          console.warn('Failed to sync user profile:', err);
        }
        try {
          await this.refreshRooms();
        } catch (err) {
          this.lastError = err?.message || '讀取群組失敗';
        }
      } else {
        this.unsubscribeRoom();
        this.rooms = [];
        this.history = [];
        this.activeRoomMeta = null;
      }
      if (typeof onAuthChange === 'function') onAuthChange(this.user);
    });
  }

  async signInWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(this.auth, provider);
    this.user = cred.user;
    return cred.user;
  }

  async signOutUser() {
    this.unsubscribeRoom();
    this.rooms = [];
    this.activeRoomMeta = null;
    this._saveActiveRoomId('');
    await signOut(this.auth);
    this.user = null;
  }

  async refreshRooms() {
    if (!this.user) {
      this.rooms = [];
      return [];
    }
    const q = query(
      collection(this.db, 'rooms'),
      where('memberUids', 'array-contains', this.user.uid)
    );
    const snap = await getDocs(q);
    this.rooms = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
    if (this.activeRoomId && !this.rooms.some((r) => r.id === this.activeRoomId)) {
      this._saveActiveRoomId('');
      this.activeRoomMeta = null;
    }
    return this.rooms;
  }

  buildInviteUrl(room) {
    const target = room || this.getActiveRoom();
    if (!target?.id || !target?.inviteCode) return '';
    return `${window.location.origin}${window.location.pathname}#fsroom=${encodeURIComponent(target.id)}&code=${encodeURIComponent(target.inviteCode)}`;
  }

  parseInviteHash(raw = window.location.hash) {
    const idx = String(raw || '').indexOf('#fsroom=');
    if (idx < 0) return null;
    const frag = String(raw).slice(idx + 1).split(/\s/)[0];
    const params = new URLSearchParams(frag);
    const roomId = params.get('fsroom') || '';
    const inviteCode = params.get('code') || '';
    if (!roomId || !inviteCode) return null;
    return { roomId, inviteCode };
  }

  async _commitOps(ops) {
    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(this.db);
      ops.slice(i, i + CHUNK).forEach((op) => {
        if (op.type === 'set') batch.set(op.ref, op.data, op.options || {});
        else if (op.type === 'delete') batch.delete(op.ref);
      });
      await batch.commit();
    }
  }

  _collectWorkspaceOps(roomId, workspace, { forceAll = false } = {}) {
    const ops = [];
    const nextHashes = new Map();
    const changedLabels = new Set();
    const norm = normalizeWorkspaceState(workspace);
    const now = Number(norm.updatedAt || Date.now());
    const authorName = this.getDisplayName();

    const recordSet = (path, ref, data, options, label = '') => {
      const hash = stableStringify(data);
      nextHashes.set(path, hash);
      if (forceAll || this._lastPushedHashes.get(path) !== hash) {
        ops.push({ type: 'set', ref, data, options });
        if (label) changedLabels.add(label);
      }
    };

    // Room meta (partial merge so ownerUid / memberUids / inviteCode are untouched)
    const roomMeta = stripUndefined({
      activeTripId: norm.activeTripId || '',
      customCities: norm.customCities || {},
      updatedAt: now,
      updatedBy: authorName
    });
    const roomMetaPath = `rooms/${roomId}`;
    recordSet(roomMetaPath, doc(this.db, 'rooms', roomId), roomMeta, { merge: true });

    const livePaths = new Set([roomMetaPath]);

    (norm.trips || []).forEach((trip) => {
      const tripId = safeDocId(trip.id, 'trip');
      const tripPath = `rooms/${roomId}/trips/${tripId}`;
      livePaths.add(tripPath);
      recordSet(tripPath, doc(this.db, 'rooms', roomId, 'trips', tripId), extractTripMeta(trip), { merge: true }, '旅程設定');

      // Days subcollection
      (trip.days || []).forEach((day, idx) => {
        const dId = dayDocId(day, idx);
        const dayPath = `${tripPath}/days/${dId}`;
        livePaths.add(dayPath);
        const dayLabel = `行程（第 ${day?.dayNumber || idx + 1} 天）`;
        recordSet(
          dayPath,
          doc(this.db, 'rooms', roomId, 'trips', tripId, 'days', dId),
          stripUndefined({ ...day, updatedAt: Number(day.updatedAt || now) }),
          { merge: false },
          dayLabel
        );
      });

      // Item subcollections
      SUBCOLLECTIONS.forEach(({ key, col }) => {
        (trip[key] || []).forEach((item, idx) => {
          const itemId = safeDocId(item?.id, `${col}-${idx}`);
          const itemPath = `${tripPath}/${col}/${itemId}`;
          livePaths.add(itemPath);
          const itemTitle = String(item?.title || item?.name || '').trim().slice(0, 24);
          const isNew = !this._lastPushedHashes.has(itemPath);
          const label = `${isNew ? '新增' : '更新'}${COL_LABELS[col] || col}${itemTitle ? ` · ${itemTitle}` : ''}`;
          recordSet(
            itemPath,
            doc(this.db, 'rooms', roomId, 'trips', tripId, col, itemId),
            stripUndefined({ ...item, id: itemId, updatedAt: Number(item.updatedAt || now) }),
            { merge: false },
            label
          );
        });
      });
    });

    // Delete any docs that existed in previous snapshot but were removed
    if (!forceAll) {
      this._lastPushedHashes.forEach((_, prevPath) => {
        if (prevPath !== roomMetaPath && !livePaths.has(prevPath) && prevPath.startsWith(`rooms/${roomId}/`)) {
          const segments = prevPath.split('/');
          ops.push({ type: 'delete', ref: doc(this.db, ...segments) });
          const colName = segments[4] || segments[2];
          changedLabels.add(`刪除${COL_LABELS[colName] || '項目'}`);
        }
      });
    }

    const summaryArr = Array.from(changedLabels);
    let summary = '';
    if (summaryArr.length === 1) summary = summaryArr[0];
    else if (summaryArr.length > 1 && summaryArr.length <= 3) summary = summaryArr.join('、');
    else if (summaryArr.length > 3) summary = `${summaryArr.slice(0, 2).join('、')} 等 ${summaryArr.length} 項變更`;

    return { ops, nextHashes, summary };
  }

  async createRoom({ name, workspace }) {
    if (!this.user) throw new Error('請先登入 Google 帳號');
    const cleanName = String(name || '').trim().slice(0, 100) || '我的旅遊群組';
    const roomId = `room-${new Date().getFullYear()}-${randomCode(8).toLowerCase()}`;
    const inviteCode = randomCode(12);
    const now = Date.now();
    const norm = normalizeWorkspaceState(workspace);
    const activeTrip = (norm.trips || []).find((t) => t.id === norm.activeTripId) || norm.trips?.[0];

    const roomDoc = {
      name: cleanName,
      ownerUid: this.user.uid,
      memberUids: [this.user.uid],
      memberNames: { [this.user.uid]: this.getDisplayName() },
      activeTripId: norm.activeTripId || '',
      customCities: stripUndefined(norm.customCities || {}),
      inviteCode,
      updatedAt: now,
      updatedBy: activeTrip?.currentUser || this.getDisplayName()
    };

    await setDoc(doc(this.db, 'rooms', roomId), roomDoc);
    await setDoc(doc(this.db, 'users', this.user.uid), {
      roomIds: arrayUnion(roomId),
      activeRoomId: roomId,
      updatedAt: now
    }, { merge: true });

    this._lastPushedHashes.clear();
    const { ops, nextHashes } = this._collectWorkspaceOps(roomId, norm, { forceAll: true });
    // Avoid overwriting ownerUid/memberUids/inviteCode created above (ops[0] uses merge: true)
    await this._commitOps(ops);
    this._lastPushedHashes = nextHashes;

    this._saveActiveRoomId(roomId);
    this.activeRoomMeta = { id: roomId, ...roomDoc };
    await this.appendHistory(`建立群組「${cleanName}」並匯入行程`, roomId);
    await this.refreshRooms();
    return this.activeRoomMeta;
  }

  async joinRoomWithInvite(roomId, inviteCode) {
    if (!this.user) throw new Error('請先登入 Google 帳號');
    const cleanRoomId = String(roomId || '').trim();
    const cleanCode = String(inviteCode || '').trim();
    if (!cleanRoomId || cleanCode.length < 8) {
      throw new Error('邀請連結格式不正確');
    }

    const roomRef = doc(this.db, 'rooms', cleanRoomId);
    const now = Date.now();
    await updateDoc(roomRef, {
      inviteCode: cleanCode,
      memberUids: arrayUnion(this.user.uid),
      [`memberNames.${this.user.uid}`]: this.getDisplayName(),
      updatedAt: now
    });

    await setDoc(doc(this.db, 'users', this.user.uid), {
      roomIds: arrayUnion(cleanRoomId),
      activeRoomId: cleanRoomId,
      updatedAt: now
    }, { merge: true });

    this._saveActiveRoomId(cleanRoomId);
    await this.appendHistory('加入群組', cleanRoomId);
    await this.refreshRooms();
    return this.getActiveRoom();
  }

  async leaveOrDeleteRoom(roomId) {
    if (!this.user || !roomId) return;
    const room = this.rooms.find((r) => r.id === roomId);
    const isOwner = room?.ownerUid === this.user.uid;
    if (this.activeRoomId === roomId) this.unsubscribeRoom();
    if (isOwner) {
      await deleteDoc(doc(this.db, 'rooms', roomId));
    } else {
      await updateDoc(doc(this.db, 'rooms', roomId), {
        memberUids: arrayRemove(this.user.uid),
        updatedAt: Date.now()
      });
    }
    await setDoc(doc(this.db, 'users', this.user.uid), {
      roomIds: arrayRemove(roomId),
      updatedAt: Date.now()
    }, { merge: true });
    if (this.activeRoomId === roomId) {
      this._saveActiveRoomId('');
      this.activeRoomMeta = null;
    }
    await this.refreshRooms();
  }

  async pushWorkspace(workspace, { forceAll = false } = {}) {
    if (!this.isActive() || this._isApplyingRemote) return false;
    const roomId = this.activeRoomId;
    const run = async () => {
      if (this.activeRoomId !== roomId || !this.user) return false;
      const { ops, nextHashes, summary } = this._collectWorkspaceOps(roomId, workspace, { forceAll });
      if (ops.length === 0) return true;
      await this._commitOps(ops);
      this._lastPushedHashes = nextHashes;
      this.lastSyncAt = Date.now();
      if (summary) {
        this.appendHistory(summary, roomId).catch(() => {});
      }
      return true;
    };
    this._pushQueue = this._pushQueue.then(run, run);
    return this._pushQueue;
  }

  _scheduleEmitWorkspace(notice = '') {
    if (this._emitTimer) clearTimeout(this._emitTimer);
    this._emitTimer = setTimeout(() => {
      this._emitTimer = null;
      if (!this._roomState || !this._onRemoteWorkspace) return;
      const { meta, trips, subs } = this._roomState;
      if (!meta || trips.size === 0) return;

      const tripList = Array.from(trips.entries()).map(([tripId, tMeta]) => {
        const sub = subs.get(tripId) || {};
        const days = Array.from((sub.days || new Map()).values())
          .sort((a, b) => (Number(a.dayNumber) || 0) - (Number(b.dayNumber) || 0));
        return {
          ...tMeta,
          id: tripId,
          days,
          shoppingList: Array.from((sub.shoppingList || new Map()).values()),
          expenses: Array.from((sub.expenses || new Map()).values()),
          tickets: Array.from((sub.tickets || new Map()).values()),
          hotels: Array.from((sub.hotels || new Map()).values()),
          packingList: Array.from((sub.packingList || new Map()).values())
        };
      });

      const assembled = normalizeWorkspaceState({
        version: 2,
        activeTripId: meta.activeTripId || tripList[0]?.id,
        customCities: meta.customCities || {},
        trips: tripList,
        updatedAt: Number(meta.updatedAt || Date.now())
      });

      // Seed hash map from remote snapshot so unchanged docs won't be re-written
      const { nextHashes } = this._collectWorkspaceOps(this.activeRoomId, assembled, { forceAll: false });
      this._lastPushedHashes = nextHashes;
      this.lastSyncAt = Date.now();

      this._isApplyingRemote = true;
      try {
        this._onRemoteWorkspace(assembled, notice);
      } finally {
        this._isApplyingRemote = false;
      }
    }, 150);
  }

  _attachTripSubs(roomId, tripId) {
    if (this._tripSubUnsubs.has(tripId)) return;
    if (!this._roomState.subs.has(tripId)) {
      this._roomState.subs.set(tripId, {
        days: new Map(),
        shoppingList: new Map(),
        expenses: new Map(),
        tickets: new Map(),
        hotels: new Map(),
        packingList: new Map()
      });
    }
    const subStore = this._roomState.subs.get(tripId);
    const unsubs = [];

    const watchSub = (colName, storeKey) => {
      const ref = collection(this.db, 'rooms', roomId, 'trips', tripId, colName);
      const u = onSnapshot(ref, (snap) => {
        const map = new Map();
        snap.docs.forEach((d) => map.set(d.id, d.data()));
        subStore[storeKey] = map;
        const fromRemote = !snap.metadata.hasPendingWrites;
        this._scheduleEmitWorkspace(fromRemote ? '已即時同步 Firestore 更新' : '');
      }, (err) => {
        console.warn(`Firestore listener error (${colName}):`, err);
        this.lastError = err?.message || '同步連線異常';
      });
      unsubs.push(u);
    };

    watchSub('days', 'days');
    SUBCOLLECTIONS.forEach(({ key, col }) => watchSub(col, key));
    this._tripSubUnsubs.set(tripId, unsubs);
  }

  subscribeRoom(roomId, onRemoteWorkspace, onHistoryChange = null) {
    this.unsubscribeRoom();
    if (!this.user || !roomId) return;
    this._saveActiveRoomId(roomId);
    this._onRemoteWorkspace = onRemoteWorkspace;
    this._onHistoryChange = onHistoryChange;
    this._lastPushedHashes.clear();
    this.history = [];
    this._roomState = { meta: null, trips: new Map(), subs: new Map() };

    this._roomUnsub = onSnapshot(doc(this.db, 'rooms', roomId), (snap) => {
      if (!snap.exists()) {
        this.connected = false;
        this.activeRoomMeta = null;
        return;
      }
      this.connected = true;
      const meta = { id: snap.id, ...snap.data() };
      this.activeRoomMeta = meta;
      this._roomState.meta = meta;
      this._scheduleEmitWorkspace('');
    }, (err) => {
      console.warn('Firestore room listener error:', err);
      this.connected = false;
      this.lastError = err?.message || '沒有權限或連線失敗';
    });

    this._tripsUnsub = onSnapshot(collection(this.db, 'rooms', roomId, 'trips'), (snap) => {
      const nextTrips = new Map();
      const aliveIds = new Set();
      snap.docs.forEach((d) => {
        aliveIds.add(d.id);
        nextTrips.set(d.id, d.data());
        this._attachTripSubs(roomId, d.id);
      });
      // Detach removed trips
      Array.from(this._tripSubUnsubs.keys()).forEach((tid) => {
        if (!aliveIds.has(tid)) {
          (this._tripSubUnsubs.get(tid) || []).forEach((u) => { try { u(); } catch (_) {} });
          this._tripSubUnsubs.delete(tid);
          this._roomState.subs.delete(tid);
        }
      });
      this._roomState.trips = nextTrips;
      this._scheduleEmitWorkspace(!snap.metadata.hasPendingWrites ? '已載入雲端旅程' : '');
    }, (err) => {
      console.warn('Firestore trips listener error:', err);
      this.lastError = err?.message || '讀取旅程失敗';
    });

    const histQ = query(
      collection(this.db, 'rooms', roomId, 'history'),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    this._historyUnsub = onSnapshot(histQ, (snap) => {
      this.history = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (typeof this._onHistoryChange === 'function') {
        this._onHistoryChange(this.history);
      }
    }, (err) => {
      console.warn('Firestore history listener error:', err);
    });
  }

  unsubscribeRoom() {
    if (this._emitTimer) {
      clearTimeout(this._emitTimer);
      this._emitTimer = null;
    }
    if (this._roomUnsub) {
      try { this._roomUnsub(); } catch (_) {}
      this._roomUnsub = null;
    }
    if (this._tripsUnsub) {
      try { this._tripsUnsub(); } catch (_) {}
      this._tripsUnsub = null;
    }
    if (this._historyUnsub) {
      try { this._historyUnsub(); } catch (_) {}
      this._historyUnsub = null;
    }
    this._tripSubUnsubs.forEach((unsubs) => {
      unsubs.forEach((u) => { try { u(); } catch (_) {} });
    });
    this._tripSubUnsubs.clear();
    this._roomState = null;
    this.history = [];
    this.connected = false;
    this._onRemoteWorkspace = null;
    this._onHistoryChange = null;
  }
}
