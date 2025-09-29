import React, { useEffect, useMemo, useRef, useState } from "react";

// =============================================
// Landscape O&M – React (Single‑file demo)
// Fix: remove broken image import and add robust login background picker
// =============================================

// ✅ WHY THIS CHANGE?
// Previous build failed because of: "File not found: ./landscape.jpg".
// We removed the static import and implemented a safe, configurable
// background system that stores a picked image in localStorage and
// falls back to a gradient. No bundler image needed.

/**
 * @typedef {"EXECUTIVE"|"PROJECT_MANAGER"|"SUPERVISOR"|"TECHNICIAN"} Role
 */
/**
 * @typedef {{ username: string, password: string, role: Role, displayName: string, active: boolean }} User
 */
/**
 * @typedef {{
 *  id: string,
 *  createdAt: string,
 *  area: string,
 *  sector: string,
 *  type: string,
 *  priority: "Low"|"Medium"|"High",
 *  assignedTo: string,
 *  dueDate: string,
 *  status: "Open"|"In Progress"|"Done",
 *  checklist: Array<{ label: string, done: boolean }>,
 *  photos: Array<{ stage: "Before"|"During"|"After", dataUrl: string }>,
 *  notes?: string
 * }} WorkOrder
 */

// ---- LocalStorage keys ----
const LS_KEYS = {
  USERS: "omara.users.v1",
  WOS: "omara.wos.v1",
  SESSION: "omara.session.v1",
  LOGIN_BG: "omara.loginBg.v1", // NEW: stores data URL for login background
};

// ---- Utilities ----
function uid(prefix = "id") { return `${prefix}_${Math.random().toString(36).slice(2, 9)}`; }
function loadUsers() { const raw = localStorage.getItem(LS_KEYS.USERS); try { return raw ? JSON.parse(raw) : defaultUsers; } catch { return defaultUsers; } }
function saveUsers(users) { localStorage.setItem(LS_KEYS.USERS, JSON.stringify(users)); }
function loadWOs() { const raw = localStorage.getItem(LS_KEYS.WOS); try { return raw ? JSON.parse(raw) : []; } catch { return []; } }
function saveWOs(wos) { localStorage.setItem(LS_KEYS.WOS, JSON.stringify(wos)); }
function saveSession(username) { localStorage.setItem(LS_KEYS.SESSION, JSON.stringify({ username })); }
function loadSession() { try { return JSON.parse(localStorage.getItem(LS_KEYS.SESSION) || "null"); } catch { return null; } }
function clearSession() { localStorage.removeItem(LS_KEYS.SESSION); }
function classNames(...arr) { return arr.filter(Boolean).join(" "); }

// NEW: background helpers (no bundler asset required)
function loadLoginBg() { try { return localStorage.getItem(LS_KEYS.LOGIN_BG) || null; } catch { return null; } }
function saveLoginBg(dataUrl) { try { localStorage.setItem(LS_KEYS.LOGIN_BG, dataUrl); } catch {} }
function clearLoginBg() { try { localStorage.removeItem(LS_KEYS.LOGIN_BG); } catch {} }

// ---- Default users ----
const defaultUsers = /** @type {User[]} */ ([
  { username: "hitham", password: "hitham", role: "PROJECT_MANAGER", displayName: "Eng. Haitham", active: true },
  { username: "ahmed", password: "1234", role: "EXECUTIVE", displayName: "Eng. Ahmed", active: true },
  { username: "nour", password: "1234", role: "SUPERVISOR", displayName: "Supervisor Nour", active: true },
  { username: "tech1", password: "1234", role: "TECHNICIAN", displayName: "Technician 1", active: true },
]);

// ---- Role helpers ----
/** @param {Role} role */
function roleLabel(role) {
  return {
    EXECUTIVE: "مدير تنفيذي (قراءة تقارير)",
    PROJECT_MANAGER: "مدير مشروع (إدارة كاملة)",
    SUPERVISOR: "مشرف (أوامر وتشغيل)",
    TECHNICIAN: "فني (تنفيذ ورفع صور)",
  }[role];
}
/** @param {Role} role */
function can(role) {
  const perms = {
    EXECUTIVE: { viewDashboard: true, createWO: false, manageUsers: false, updateWO: false, viewReports: true },
    PROJECT_MANAGER: { viewDashboard: true, createWO: true, manageUsers: true, updateWO: true, viewReports: true },
    SUPERVISOR: { viewDashboard: true, createWO: true, manageUsers: false, updateWO: true, viewReports: true },
    TECHNICIAN: { viewDashboard: true, createWO: false, manageUsers: false, updateWO: true, viewReports: true },
  };
  return perms[role];
}

// =============================================
// Main App
// =============================================
export default function App() {
  const [users, setUsers] = useState(loadUsers());
  const [wos, setWOs] = useState(loadWOs());
  const [session, setSession] = useState(loadSession());
  const [tab, setTab] = useState("dashboard");

  const me = users.find(u => session && u.username === session.username) || null;
  useEffect(() => saveUsers(users), [users]);
  useEffect(() => saveWOs(wos), [wos]);

  function logout() { clearSession(); setSession(null); }

  if (!me) {
    return <Login users={users} onLogin={(u) => { saveSession(u.username); setSession({ username: u.username }); }} />;
  }

  const abilities = can(me.role);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Header me={me} onLogout={logout} />
      <div className="max-w-7xl mx-auto px-4 pb-24">
        <Nav tab={tab} setTab={setTab} me={me} />
        {tab === "dashboard" && <Dashboard me={me} wos={wos} />}
        {tab === "workorders" && (
          <WorkOrders
            me={me}
            wos={wos}
            users={users}
            onCreate={(wo) => setWOs([wo, ...wos])}
            onUpdate={(wo) => setWOs(prev => prev.map(x => x.id === wo.id ? wo : x))}
            abilities={abilities}
          />
        )}
        {tab === "reports" && <Reports me={me} wos={wos} />}
        {tab === "users" && <Users me={me} users={users} setUsers={setUsers} />}
      </div>
    </div>
  );
}

// =============================================
// Layout – Header & Nav
// =============================================
function Header({ me, onLogout }) {
  return (
    <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
        <div className="font-bold text-xl">🌿 O&M Landscape</div>
        <div className="text-sm text-slate-500">صيانة وتشغيل • WO • تقارير مصوّرة • إدارة مستخدمين</div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm">{me.displayName} — <em className="text-slate-500">{roleLabel(me.role)}</em></span>
          <button onClick={onLogout} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white hover:bg-slate-900">تسجيل خروج</button>
        </div>
      </div>
    </div>
  );
}

function Nav({ tab, setTab, me }) {
  const items = [
    { key: "dashboard", label: "لوحة القيادة" },
    { key: "workorders", label: "أوامر التشغيل" },
    { key: "reports", label: "التقارير المصوّرة" },
    ...(me.role === "PROJECT_MANAGER" ? [{ key: "users", label: "إدارة المستخدمين" }] : [])
  ];
  return (
    <div className="mt-4 mb-6 flex flex-wrap gap-2">
      {items.map(i => (
        <button key={i.key} onClick={() => setTab(i.key)}
          className={classNames("px-4 py-2 rounded-2xl border", tab === i.key ? "bg-slate-900 text-white border-slate-900" : "bg-white hover:bg-slate-100 border-slate-200")}
        >{i.label}</button>
      ))}
    </div>
  );
}

// =============================================
// Login – with safe background uploader (no static import)
// =============================================
function Login({ users, onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [bg, setBg] = useState(loadLoginBg());

  function submit(e) {
    e.preventDefault();
    const u = users.find(u => u.username === username && u.password === password && u.active);
    if (!u) { setError("بيانات الدخول غير صحيحة أو الحساب غير نشط."); return; }
    onLogin(u);
  }

  function onPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = /** @type {string} */(reader.result);
      saveLoginBg(dataUrl); setBg(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function removeBg(){ clearLoginBg(); setBg(null); }

  return (
    <div className="min-h-screen relative">
      {/* Base gradient when no image */}
      {!bg && <div className="absolute inset-0 bg-gradient-to-br from-slate-100 to-slate-300" />}
      {/* Optional background image when set */}
      {bg && <img src={bg} alt="login background" className="absolute inset-0 w-full h-full object-cover" />}
      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-black/40" />

      <form onSubmit={submit} className="relative z-10 w-full max-w-md mx-auto mt-20 bg-white/90 backdrop-blur p-6 rounded-2xl shadow-xl">
        <h1 className="text-2xl font-bold mb-2">تسجيل الدخول</h1>
        <p className="text-sm text-slate-600 mb-4">جرّب: <code className="bg-slate-100 px-1 rounded">hitham / hitham</code></p>
        <label className="block mb-2 text-sm">اسم المستخدم</label>
        <input value={username} onChange={e => setUsername(e.target.value)} className="w-full mb-3 px-3 py-2 rounded-lg border" placeholder="username" />
        <label className="block mb-2 text-sm">كلمة المرور</label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full mb-3 px-3 py-2 rounded-lg border" placeholder="••••••" />
        {error && <div className="text-red-600 text-sm mb-3">{error}</div>}
        <button className="w-full py-2 rounded-lg bg-slate-900 text-white">دخول</button>

        {/* Background controls */}
        <div className="mt-4 flex items-center gap-2 text-sm">
          <label className="px-3 py-1.5 rounded-lg border bg-white cursor-pointer">
            اختر خلفية
            <input type="file" accept="image/*" onChange={onPick} className="hidden" />
          </label>
          {bg && <button type="button" onClick={removeBg} className="px-3 py-1.5 rounded-lg border bg-white">إزالة الخلفية</button>}
          <span className="text-slate-500">(يتم حفظ الخلفية محليًا)</span>
        </div>
      </form>
    </div>
  );
}

// =============================================
// Dashboard
// =============================================
function Dashboard({ me, wos }) {
  const open = wos.filter(w => w.status !== "Done").length;
  const done = wos.filter(w => w.status === "Done").length;
  const overdue = wos.filter(w => w.status !== "Done" && w.dueDate && new Date(w.dueDate) < new Date()).length;

  return (
    <div className="grid md:grid-cols-3 gap-4">
      <KPI title="أوامر مفتوحة" value={open} subt="تشمل قيد التنفيذ" />
      <KPI title="أوامر منجزة" value={done} subt="اُغلقت بنجاح" />
      <KPI title="متأخرة" value={overdue} subt="تجاوزت تاريخ الاستحقاق" />
      <div className="md:col-span-3 bg-white rounded-2xl border p-4">
        <h3 className="font-semibold mb-2">آخر الأوامر</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-2">التاريخ</th>
              <th>المنطقة/القطاع</th>
              <th>النوع</th>
              <th>الأولوية</th>
              <th>المكلّف</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            {wos.slice(0, 8).map(w => (
              <tr key={w.id} className="border-t">
                <td className="py-2">{new Date(w.createdAt).toLocaleString()}</td>
                <td>{w.area} / {w.sector}</td>
                <td>{w.type}</td>
                <td>{w.priority}</td>
                <td>{w.assignedTo}</td>
                <td>{w.status}</td>
              </tr>
            ))}
            {wos.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400">لا توجد أوامر بعد.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KPI({ title, value, subt }) {
  return (
    <div className="bg-white rounded-2xl border p-4">
      <div className="text-sm text-slate-500">{title}</div>
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-xs text-slate-400">{subt}</div>
    </div>
  );
}

// =============================================
// Work Orders
// =============================================
function WorkOrders({ me, wos, users, onCreate, onUpdate, abilities }) {
  const [filter, setFilter] = useState("");
  const visible = useMemo(() => wos.filter(w => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return [w.area, w.sector, w.type, w.priority, w.assignedTo, w.status].join(" ").toLowerCase().includes(q);
  }), [wos, filter]);

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="lg:col-span-1">
        {abilities.createWO && <CreateWO me={me} users={users} onCreate={onCreate} />}
      </div>
      <div className="lg:col-span-2 bg-white rounded-2xl border p-4">
        <div className="flex items-center gap-2 mb-3">
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="بحث..." className="px-3 py-2 rounded-lg border w-full" />
          <span className="text-xs text-slate-400">{visible.length} / {wos.length}</span>
        </div>
        <div className="grid gap-3">
          {visible.map(wo => (
            <WOCard key={wo.id} wo={wo} users={users} canEdit={abilities.updateWO || (me.role === "TECHNICIAN" && me.username === wo.assignedTo)} onUpdate={onUpdate} />)
          )}
          {visible.length === 0 && <div className="text-center text-slate-400 py-8">لا نتائج.</div>}
        </div>
      </div>
    </div>
  );
}

function defaultChecklist(type) {
  if (type === "Irrigation") return ["تفقد الضغوط", "تنظيف الفلاتر", "اختبار الصمامات"];
  if (type === "Planting") return ["تجهيز حفرة", "إضافة تربة", "الري الأولي"];
  if (type === "Pest") return ["تجهيز مادة الرش", "اختبار المضخة", "توثيق قبل/بعد"];
  if (type === "Cleaning") return ["إزالة المخلفات", "كنس", "غسيل"];
  return ["خطوة 1", "خطوة 2", "خطوة 3"];
}

function CreateWO({ me, users, onCreate }) {
  const [form, setForm] = useState({ area: "", sector: "", type: "Irrigation", priority: "Medium", assignedTo: "", dueDate: "", notes: "" });
  useEffect(() => {
    if (!form.assignedTo) {
      const firstTech = users.find(u => u.role === "TECHNICIAN" && u.active);
      if (firstTech) setForm(f => ({ ...f, assignedTo: firstTech.username }));
    }
  }, [users]);

  function submit(e) {
    e.preventDefault();
    const id = uid("WO");
    const checklist = defaultChecklist(form.type).map(label => ({ label, done: false }));
    const wo = /** @type {WorkOrder} */({
      id,
      createdAt: new Date().toISOString(),
      area: form.area || "General",
      sector: form.sector || "-",
      type: form.type,
      priority: /** @type any */(form.priority),
      assignedTo: form.assignedTo,
      dueDate: form.dueDate || "",
      status: "Open",
      checklist,
      photos: [],
      notes: form.notes || "",
    });
    onCreate(wo);
    setForm({ area: "", sector: "", type: "Irrigation", priority: "Medium", assignedTo: form.assignedTo, dueDate: "", notes: "" });
  }

  return (
    <div className="bg-white rounded-2xl border p-4 sticky top-24">
      <h3 className="font-semibold mb-3">إنشاء أمر تشغيل</h3>
      <form onSubmit={submit} className="grid gap-2 text-sm">
        <input className="px-3 py-2 rounded-lg border" placeholder="المنطقة" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} />
        <input className="px-3 py-2 rounded-lg border" placeholder="القطاع" value={form.sector} onChange={e => setForm({ ...form, sector: e.target.value })} />
        <select className="px-3 py-2 rounded-lg border" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
          {['Irrigation', 'Planting', 'Pest', 'Cleaning', 'Other'].map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <select className="px-3 py-2 rounded-lg border" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
          {['Low', 'Medium', 'High'].map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <select className="px-3 py-2 rounded-lg border" value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
          {users.filter(u => u.active).map(u => <option key={u.username} value={u.username}>{u.displayName} ({u.username})</option>)}
        </select>
        <input type="date" className="px-3 py-2 rounded-lg border" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} />
        <textarea rows={3} className="px-3 py-2 rounded-lg border" placeholder="ملاحظات" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
        <button className="mt-1 py-2 rounded-lg bg-slate-900 text-white">حفظ الأمر</button>
      </form>
    </div>
  );
}

function WOCard({ wo, users, canEdit, onUpdate }) {
  const assignee = users.find(u => u.username === wo.assignedTo);

  function toggleCheck(i) { if (!canEdit) return; const next = { ...wo, checklist: wo.checklist.map((c, idx) => idx === i ? { ...c, done: !c.done } : c) }; onUpdate(next); }
  function setStatus(status) { if (!canEdit) return; onUpdate({ ...wo, status }); }

  const grouped = wo.photos.reduce((acc, p) => { (acc[p.stage] ||= []).push(p); return acc; }, /** @type {Record<string, {stage:string,dataUrl:string}[]>} */({}));

  return (
    <div className="border rounded-2xl p-4 bg-white">
      <div className="flex items-center gap-3">
        <div className="text-xs px-2 py-1 rounded-full bg-slate-100">{wo.id}</div>
        <div className="font-semibold">{wo.area} / {wo.sector}</div>
        <div className="text-xs text-slate-500">{wo.type} • أولوية {wo.priority}</div>
        <div className="ml-auto text-sm">المكلّف: <strong>{assignee ? assignee.displayName : wo.assignedTo}</strong></div>
      </div>
      <div className="text-xs text-slate-400 mt-1">أنشئ: {new Date(wo.createdAt).toLocaleString()} • استحقاق: {wo.dueDate || "—"} • الحالة: <span className="font-semibold text-slate-700">{wo.status}</span></div>

      <div className="mt-3 grid md:grid-cols-2 gap-4">
        <div>
          <div className="font-medium mb-2">قائمة التحقق</div>
          <ul className="grid gap-2">
            {wo.checklist.map((c, idx) => (
              <li key={idx} className={classNames("flex items-center gap-2 p-2 rounded-lg border", c.done ? "bg-green-50 border-green-200" : "bg-slate-50 border-slate-200")}>
                <input type="checkbox" checked={c.done} onChange={() => toggleCheck(idx)} disabled={!canEdit} />
                <span className={classNames("text-sm", c.done && "line-through text-slate-400")}>{c.label}</span>
              </li>
            ))}
          </ul>
          {canEdit && (
            <div className="mt-3 flex gap-2">
              {['Open', 'In Progress', 'Done'].map(s => (
                <button key={s} onClick={() => setStatus(s)} className={classNames("px-3 py-1.5 rounded-lg border text-sm",
                  wo.status === s ? "bg-slate-900 text-white border-slate-900" : "bg-white hover:bg-slate-100 border-slate-200")}>{s}</button>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="font-medium mb-2">صور قبل/أثناء/بعد</div>
          <PhotoUploader wo={wo} canEdit={canEdit} onUpdate={onUpdate} grouped={grouped} />
        </div>
      </div>

      {wo.notes && <div className="mt-3 text-sm p-3 rounded-lg bg-slate-50 border">📝 {wo.notes}</div>}
    </div>
  );
}

function PhotoUploader({ wo, canEdit, onUpdate, grouped }) {
  const [stage, setStage] = useState("Before");
  const fileRef = useRef(/** @type {HTMLInputElement|null} */(null));

  function onPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = /** @type {string} */(reader.result);
      const next = { ...wo, photos: [...wo.photos, { stage, dataUrl }] };
      onUpdate(next);
      if (fileRef.current) fileRef.current.value = "";
    };
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <select value={stage} onChange={e => setStage(e.target.value)} className="px-3 py-2 rounded-lg border" disabled={!canEdit}>
          {['Before', 'During', 'After'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <input ref={fileRef} type="file" accept="image/*" onChange={onPick} disabled={!canEdit} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {['Before', 'During', 'After'].map(s => (
          <div key={s} className="border rounded-xl p-2 bg-slate-50">
            <div className="text-xs text-slate-600 mb-1">{s}</div>
            <div className="grid gap-2">
              {(grouped[s] || []).map((p, idx) => (
                <img key={idx} src={p.dataUrl} alt={`${s}-${idx}`} className="w-full h-24 object-cover rounded-lg border" />
              ))}
              {(!grouped[s] || grouped[s].length === 0) && <div className="text-xs text-slate-400">لا صور</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================================
// Reports
// =============================================
function Reports({ me, wos }) {
  const [range, setRange] = useState("weekly"); // weekly | monthly | custom
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const { from, to } = useMemo(() => {
    const now = new Date();
    if (range === "weekly") { const start = new Date(now); start.setDate(now.getDate() - 7); return { from: start, to: now }; }
    if (range === "monthly") { const start = new Date(now); start.setMonth(now.getMonth() - 1); return { from: start, to: now }; }
    const f = customFrom ? new Date(customFrom) : new Date(0);
    const t = customTo ? new Date(customTo) : new Date();
    return { from: f, to: t };
  }, [range, customFrom, customTo]);

  const inRange = (iso) => { const d = new Date(iso); return d >= from && d <= to; };
  const data = useMemo(() => wos.filter(w => inRange(w.createdAt)), [wos, from, to]);
  const photos = data.flatMap(w => w.photos.map(p => ({ ...p, wo: w })));
  function printNow() { window.print(); }

  return (
    <div className="bg-white rounded-2xl border p-4">
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <div>
          <label className="text-sm text-slate-500">نطاق التقرير</label>
          <select className="block px-3 py-2 rounded-lg border" value={range} onChange={e => setRange(e.target.value)}>
            <option value="weekly">أسبوعي (آخر 7 أيام)</option>
            <option value="monthly">شهري (آخر 30 يوم)</option>
            <option value="custom">مخصص</option>
          </select>
        </div>
        {range === "custom" && (
          <>
            <div>
              <label className="text-sm text-slate-500">من</label>
              <input type="date" className="block px-3 py-2 rounded-lg border" value={customFrom} onChange={e => setCustomFrom(e.target.value)} />
            </div>
            <div>
              <label className="text-sm text-slate-500">إلى</label>
              <input type="date" className="block px-3 py-2 rounded-lg border" value={customTo} onChange={e => setCustomTo(e.target.value)} />
            </div>
          </>
        )}
        <button onClick={printNow} className="ml-auto px-4 py-2 rounded-lg bg-slate-900 text-white">طباعة / PDF</button>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-sm text-slate-500">عدد الأوامر في الفترة: <strong>{data.length}</strong> — عدد الصور: <strong>{photos.length}</strong></div>
        <div className="grid md:grid-cols-3 gap-3">
          {photos.map((p, idx) => (
            <div key={idx} className="border rounded-xl p-2">
              <div className="text-xs text-slate-500 mb-1">{p.stage} • {p.wo.type} • {p.wo.area}/{p.wo.sector} • {new Date(p.wo.createdAt).toLocaleDateString()}</div>
              <img src={p.dataUrl} className="w-full h-40 object-cover rounded-lg" />
              <div className="text-[11px] text-slate-500 mt-1">WO: {p.wo.id} • المكلّف: {p.wo.assignedTo} • الحالة: {p.wo.status}</div>
            </div>
          ))}
          {photos.length === 0 && <div className="text-center text-slate-400 py-10">لا صور ضمن الفترة المحددة.</div>}
        </div>
      </div>

      {/* Print styles */}
      <style>{`
        @media print{
          .print\\:hidden{ display:none!important; }
          body{ background:white; }
        }
      `}</style>
    </div>
  );
}

// =============================================
// Users (PM only)
// =============================================
function Users({ me, users, setUsers }) {
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ username: "", password: "", displayName: "", role: "TECHNICIAN", active: true });

  const visible = users.filter(u => [u.username, u.displayName, u.role].join(" ").toLowerCase().includes(q.toLowerCase()));

  function addUser(e) {
    e.preventDefault();
    if (!form.username || !form.password) { alert("أكمل الحقول المطلوبة"); return; }
    if (users.some(u => u.username === form.username)) { alert("اسم المستخدم موجود مسبقاً"); return; }
    setUsers([...users, /** @type {User} */({ ...form, role: /** @type any */(form.role) })]);
    setForm({ username: "", password: "", displayName: "", role: "TECHNICIAN", active: true });
  }

  function toggleActive(u) { setUsers(users.map(x => x.username === u.username ? { ...x, active: !x.active } : x)); }

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="bg-white rounded-2xl border p-4">
        <h3 className="font-semibold mb-3">إضافة مستخدم</h3>
        <form onSubmit={addUser} className="grid gap-2 text-sm">
          <input className="px-3 py-2 rounded-lg border" placeholder="اسم العرض" value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
          <input className="px-3 py-2 rounded-lg border" placeholder="اسم المستخدم" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} />
          <input type="password" className="px-3 py-2 rounded-lg border" placeholder="كلمة المرور" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          <select className="px-3 py-2 rounded-lg border" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
            {['EXECUTIVE', 'PROJECT_MANAGER', 'SUPERVISOR', 'TECHNICIAN'].map(r => <option key={r} value={r}>{roleLabel(/** @type any */(r))}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /> نشط
          </label>
          <button className="mt-1 py-2 rounded-lg bg-slate-900 text-white">حفظ المستخدم</button>
        </form>
      </div>

      <div className="lg:col-span-2 bg-white rounded-2xl border p-4">
        <div className="flex items-center gap-2 mb-3">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="بحث..." className="px-3 py-2 rounded-lg border w-full" />
          <span className="text-xs text-slate-400">{visible.length} / {users.length}</span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-2">المستخدم</th>
              <th>الاسم</th>
              <th>الدور</th>
              <th>الحالة</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visible.map(u => (
              <tr key={u.username} className="border-t">
                <td className="py-2">{u.username}</td>
                <td>{u.displayName}</td>
                <td>{roleLabel(u.role)}</td>
                <td>{u.active ? "نشط" : "موقّف"}</td>
                <td className="text-right">
                  <button onClick={() => toggleActive(u)} className={classNames("px-3 py-1.5 rounded-lg border", u.active ? "bg-white hover:bg-slate-100" : "bg-green-600 text-white border-green-600 hover:bg-green-700")}>{u.active ? "تعطيل" : "تفعيل"}</button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-400">لا مستخدمين.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
