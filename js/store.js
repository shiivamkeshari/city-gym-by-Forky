// Data layer: in-memory cache of members and plans (loaded once per app open) plus all writes.
import {
  db, collection, doc, getDocs, writeBatch, serverTimestamp
} from "./firebase.js";
import { todayISO, norm, diffDays } from "./util.js";

export const EXPIRING_DAYS = 7;

// Temporary staff mode (set by staff.js). Records staff create carry these tags; firestore.rules check them.
export const role = { staff: false, tok: "", name: "" };
export const setStaff = (tok, name) => { role.staff = true; role.tok = tok; role.name = name || ""; };
export const clearStaff = () => { role.staff = false; role.tok = ""; role.name = ""; };
export const tag = () => (role.staff ? { temp: true, tok: role.tok, tname: role.name || "Temporary" } : {});
export const state = { members: new Map(), plans: [], loaded: false, at: 0 };
let loading = null;

const bySort = (a, b) => (a.sort ?? 0) - (b.sort ?? 0);
export const members = () => [...state.members.values()];
export const plans = (activeOnly = true) => state.plans.filter(p => !activeOnly || p.active !== false).sort(bySort);

// Writes made offline never get a server reply, so don't wait forever.
export const safe = p => Promise.race([p.then(() => "ok"), new Promise(r => setTimeout(() => r("pending"), 8000))]);

export function loadAll(force = false) {
  if (state.loaded && !force) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    const [ms, ps] = await Promise.all([getDocs(collection(db, "members")), getDocs(collection(db, "plans"))]);
    state.members.clear();
    ms.forEach(d => state.members.set(d.id, { id: d.id, ...d.data() }));
    state.plans = ps.docs.map(d => ({ id: d.id, ...d.data() })).sort(bySort);
    if (!state.plans.length && !role.staff) await seedPlans();
    state.loaded = true;
    state.at = Date.now();
  })();
  loading.then(() => { loading = null; }, () => { loading = null; });
  return loading;
}
// Reloads members and plans if the cache is older than gapMs (picks up members added on another device).
export async function reloadIfOld(gapMs = 30000) {
  if (Date.now() - state.at < gapMs) return false;
  await loadAll(true);
  return true;
}
export function resetStore() { state.members.clear(); state.plans = []; state.loaded = false; }

async function seedPlans() {
  const seed = [
    { id: "plan-1m", name: "1 Month", days: 30, price: 600, active: true, sort: 1 },
    { id: "plan-3m", name: "3 Months", days: 90, price: 1500, active: true, sort: 2 }
  ];
  const b = writeBatch(db);
  seed.forEach(({ id, ...p }) => b.set(doc(db, "plans", id), p));
  await safe(b.commit());
  state.plans = seed;
}

// Subscription status used by every screen.
export function statusOf(m) {
  const left = diffDays(m.expiryDate, todayISO());
  if (left < 0) return { kind: "expired", left, text: "Expired " + (-left) + " day" + (left === -1 ? "" : "s") + " ago" };
  if (left <= EXPIRING_DAYS) return { kind: "expiring", left, text: left === 0 ? "Expires today" : "Expires in " + left + " day" + (left === 1 ? "" : "s") };
  return { kind: "active", left, text: "Active · " + left + " days left" };
}
// Renewal rule: still active → starts the day after expiry; expired → starts today.
export function renewalStart(m, addDays) {
  const t = todayISO();
  return m.expiryDate >= t ? addDays(m.expiryDate, 1) : t;
}

function payDoc(b, m, amount, kind, subId) {
  if (!(amount > 0)) return;
  b.set(doc(collection(db, "payments")), {
    memberId: m.id, memberName: m.name, date: todayISO(), amount, kind,
    subscriptionId: subId || "", ...tag(), createdAt: serverTimestamp()
  });
}
function subDoc(b, m, type, v) {
  const ref = doc(collection(db, "subscriptions"));
  b.set(ref, {
    memberId: m.id, memberName: m.name, type, planId: v.plan.id, planName: v.plan.name,
    days: v.days, price: v.price, paid: v.paid, due: v.due,
    startDate: v.start, expiryDate: v.expiry, ...tag(), createdAt: serverTimestamp()
  });
  return ref.id;
}

export async function createMember({ name, phone, photoUrl, joinDate, v }) {
  const ref = doc(collection(db, "members"));
  const m = {
    id: ref.id, name, nameLower: norm(name), phone, photoUrl, joinDate,
    planId: v.plan.id, planName: v.plan.name, startDate: v.start, expiryDate: v.expiry,
    dueTotal: v.due, lastVisit: ""
  };
  const b = writeBatch(db);
  const { id, ...data } = m;
  b.set(ref, { ...data, ...tag(), createdAt: serverTimestamp() });
  const subId = subDoc(b, m, "new", v);
  payDoc(b, m, v.paid, "plan", subId);
  const res = await safe(b.commit());
  state.members.set(m.id, m);
  return { m, res };
}

export async function renewMember(m, v) {
  const b = writeBatch(db);
  const upd = {
    planId: v.plan.id, planName: v.plan.name, startDate: v.start,
    expiryDate: v.expiry, dueTotal: (m.dueTotal || 0) + v.due
  };
  b.update(doc(db, "members", m.id), upd);
  const subId = subDoc(b, m, "renewal", v);
  payDoc(b, m, v.paid, "plan", subId);
  const res = await safe(b.commit());
  Object.assign(m, upd);
  return { m, res };
}

export async function payDue(m, amount) {
  const b = writeBatch(db);
  const dueTotal = (m.dueTotal || 0) - amount;
  b.update(doc(db, "members", m.id), { dueTotal });
  payDoc(b, m, amount, "due", "");
  const res = await safe(b.commit());
  m.dueTotal = dueTotal;
  return { m, res };
}

export async function updateInfo(m, { name, phone, photoUrl }) {
  const upd = { name, nameLower: norm(name), phone };
  if (photoUrl !== null) upd.photoUrl = photoUrl;
  const b = writeBatch(db);
  b.update(doc(db, "members", m.id), upd);
  const res = await safe(b.commit());
  Object.assign(m, upd);
  return { m, res };
}

// Temporary: shows all members until the session filter is restored.
export const inSession = () => true;
