import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard, Users, Sliders, Search, X,
  Loader2, CheckCircle2, TrendingUp, RefreshCw, Play,
  ArrowUpRight, Home, Car, Award, Building
} from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  BarElement, ArcElement, Title, Tooltip, Legend
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

// ─── Currency Helper ───────────────────────────────────────────────────────────
const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

// ─── Tier badge style helper ───────────────────────────────────────────────────
function tierBadge(tier = '') {
  if (tier.includes('GOLD'))   return 'text-[#16A34A] bg-green-50 border border-green-200';
  if (tier.includes('SILVER')) return 'text-[#0F62FE] bg-blue-50 border border-blue-200';
  return 'text-[#D97706] bg-amber-50 border border-amber-200';
}

// ─── Score colour helper ───────────────────────────────────────────────────────
function scoreStyle(pct) {
  if (pct >= 85) return { bar: 'bg-[#16A34A]', text: 'text-[#16A34A]' };
  if (pct >= 60) return { bar: 'bg-[#0F62FE]',  text: 'text-[#0F62FE]'  };
  return            { bar: 'bg-[#D97706]',  text: 'text-[#D97706]'  };
}

// ─── Progress Bar ──────────────────────────────────────────────────────────────
function RatioBar({ label, value, max = 100, color = '#16A34A', hint }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded p-4">
      <div className="flex justify-between text-xs mb-2">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="font-bold font-mono" style={{ color }}>{value}%</span>
      </div>
      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      {hint && <p className="text-[10px] text-slate-400 mt-1.5">{hint}</p>}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab]           = useState('overview');
  const [leads, setLeads]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [syncTime, setSyncTime] = useState('—');

  const [search, setSearch]           = useState('');
  const [tierFilter, setTierFilter]   = useState('');
  const [intentFilter, setIntentFilter] = useState('');

  const [drawer, setDrawer]       = useState(false);
  const [profile, setProfile]     = useState(null);
  const [drawerTab, setDrawerTab] = useState('profile');
  const [drawerSearch, setDrawerSearch] = useState('');
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [scoring, setScoring]   = useState(false);
  const [regen, setRegen]       = useState(false);
  const [logs, setLogs]         = useState([
    { text: 'System initialized. Ready for underwriting commands.', type: 'system' }
  ]);
  const logEnd = useRef(null);

  // ── Data load ─────────────────────────────────────────────────────────────
  useEffect(() => { loadLeads(); }, []);
  useEffect(() => { logEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [logs]);

  const addLog = (text, type = 'info') =>
    setLogs(p => [...p, { text, type, time: new Date().toLocaleTimeString() }]);

  async function loadLeads(silent = false) {
    if (!silent) setLoading(true);
    try {
      const r = await fetch('/api/leads');
      const d = await r.json();
      if (d.status === 'success') {
        setLeads(d.leads);
        setSyncTime(new Date().toLocaleTimeString());
        if (!silent) addLog(`Loaded ${d.count} bank profiles.`, 'info');
      } else addLog(`Error: ${d.error}`, 'error');
    } catch (e) { addLog(`Network error: ${e.message}`, 'error'); }
    finally     { if (!silent) setLoading(false); }
  }

  async function runScoring() {
    setScoring(true);
    addLog('Running Scoring Engine…', 'system');
    try {
      const r = await fetch('/api/run-scoring', { method: 'POST' });
      const d = await r.json();
      if (r.ok) { addLog('✅ ' + d.message, 'success'); await loadLeads(true); }
      else addLog('❌ ' + d.error, 'error');
    } catch (e) { addLog('❌ ' + e.message, 'error'); }
    finally { setScoring(false); }
  }

  async function runRegen() {
    if (!window.confirm('Regenerate all 100 customer profiles? This replaces existing data.')) return;
    setRegen(true);
    addLog('Initiating data regeneration…', 'system');
    try {
      const r = await fetch('/api/regenerate-data', { method: 'POST' });
      const d = await r.json();
      if (r.ok) { addLog('✅ ' + d.message, 'success'); await loadLeads(true); }
      else addLog('❌ ' + d.error, 'error');
    } catch (e) { addLog('❌ ' + e.message, 'error'); }
    finally { setRegen(false); }
  }

  async function openDrawer(id) {
    setDrawer(true);
    setProfile(null);
    setDrawerTab('profile');
    setDrawerSearch('');
    setDrawerLoading(true);
    try {
      const r = await fetch(`/api/customer/${id}`);
      const d = await r.json();
      if (d.status === 'success') setProfile(d.profile);
      else { addLog('Error: ' + d.error, 'error'); setDrawer(false); }
    } catch (e) { addLog('Error: ' + e.message, 'error'); setDrawer(false); }
    finally { setDrawerLoading(false); }
  }

  // ── Derived values ─────────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    const n = leads.length;
    if (!n) return { total: 0, gold: 0, goldPct: '0.0%', conversion: '0.0%', avgSurplus: 0 };
    const gold = leads.filter(l => l.Lead_Quality_Tier?.includes('GOLD')).length;
    const conv = leads.filter(l => l.Intent_Score_Pct >= 60).length;
    const sur  = leads.reduce((s, l) => s + (l.Est_Monthly_Surplus || 0), 0);
    return { total: n, gold, goldPct: ((gold/n)*100).toFixed(1)+'%',
             conversion: ((conv/n)*100).toFixed(1)+'%', avgSurplus: sur/n };
  }, [leads]);

  const filtered = useMemo(() => leads.filter(l => {
    const q = search.toLowerCase();
    const ms = !q || l.Customer_Name?.toLowerCase().includes(q) ||
               l.Customer_ID?.toLowerCase().includes(q) ||
               l.Assigned_Product_Intent?.toLowerCase().includes(q);
    const mt = !tierFilter   || l.Lead_Quality_Tier?.includes(tierFilter);
    const mi = !intentFilter || l.Assigned_Product_Intent === intentFilter;
    return ms && mt && mi;
  }), [leads, search, tierFilter, intentFilter]);

  const chartIntentData = useMemo(() => {
    const counts = { 'Home Loan': 0, 'Auto Loan': 0, 'Personal Loan': 0, 'Mortgage Loan': 0 };
    leads.forEach(l => { if (l.Assigned_Product_Intent in counts) counts[l.Assigned_Product_Intent]++; });
    return {
      labels: Object.keys(counts),
      datasets: [{ data: Object.values(counts), backgroundColor: '#0F62FE', borderRadius: 3, barThickness: 30 }]
    };
  }, [leads]);

  const chartTierData = useMemo(() => {
    let g = 0, s = 0, b = 0;
    leads.forEach(l => {
      if (l.Lead_Quality_Tier?.includes('GOLD'))   g++;
      else if (l.Lead_Quality_Tier?.includes('SILVER')) s++;
      else b++;
    });
    return {
      labels: ['Gold', 'Silver', 'Bronze'],
      datasets: [{ data: [g, s, b],
        backgroundColor: ['#16A34A', '#0F62FE', '#D97706'],
        borderColor: '#fff', borderWidth: 2, hoverOffset: 4 }]
    };
  }, [leads]);

  // ── Drawer computed ─────────────────────────────────────────────────────────
  const fin = useMemo(() => {
    if (!profile) return null;
    const sc  = profile.scoring || {};
    const dec = profile.declared_monthly_income || 0;
    const alt = sc.Verified_Alt_Income || 0;
    const tot = sc.True_Total_Income   || (dec + alt);
    const emi = profile.existing_monthly_emi || 0;
    const sur = sc.Est_Monthly_Surplus  !== undefined ? sc.Est_Monthly_Surplus : 0;
    const dti = tot > 0 ? Math.round((emi / tot) * 100) : 0;
    const sr  = tot > 0 ? Math.round((sur / tot) * 100) : 0;
    return { dec, alt, tot, emi, sur, dti, sr };
  }, [profile]);

  const intentTxs = useMemo(() => {
    if (!profile?.transactions) return [];
    return profile.transactions
      .filter(t => t.category.startsWith('Intent_Signal_') || t.category === 'Rental Income')
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [profile]);

  const ledgerTxs = useMemo(() => {
    if (!profile?.transactions) return [];
    const q = drawerSearch.toLowerCase();
    return [...profile.transactions]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .filter(t => !q || t.description?.toLowerCase().includes(q) ||
                        t.category?.toLowerCase().includes(q));
  }, [profile, drawerSearch]);

  // ── Shared chart options ────────────────────────────────────────────────────
  const barOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 10 } } },
      y: { grid: { color: '#F1F5F9' }, ticks: { font: { family: 'Inter', size: 10 } } }
    }
  };
  const doughnutOpts = {
    responsive: true, maintainAspectRatio: false, cutout: '72%',
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { family: 'Inter', size: 10 }, padding: 12 } } }
  };

  // ── Intent icon helper ──────────────────────────────────────────────────────
  function IntentIcon({ category }) {
    if (category.includes('Home'))     return <Home  className="w-3.5 h-3.5" />;
    if (category.includes('Auto'))     return <Car   className="w-3.5 h-3.5" />;
    if (category.includes('Personal')) return <Award className="w-3.5 h-3.5" />;
    if (category.includes('Mortgage')) return <Building className="w-3.5 h-3.5" />;
    return <ArrowUpRight className="w-3.5 h-3.5" />;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A] text-sm">

      {/* ── SIDEBAR ─────────────────────────────────────────────────────────── */}
      <aside className="w-60 shrink-0 bg-white border-r border-[#E5E7EB] flex flex-col justify-between fixed inset-y-0 left-0 z-10">
        <div className="p-6">
          <div className="flex items-center gap-3 pb-5 border-b border-[#E5E7EB]">
            <div className="w-7 h-7 bg-[#0F62FE] text-white flex items-center justify-center font-bold rounded text-base">I</div>
            <span className="font-semibold tracking-tight">INTENTIFY</span>
          </div>
          <nav className="mt-6 flex flex-col gap-0.5">
            {[
              { key: 'overview',  label: 'Dashboard Overview', Icon: LayoutDashboard },
              { key: 'pipeline',  label: 'Lead Pipeline',       Icon: Users           },
              { key: 'admin',     label: 'System Console',      Icon: Sliders         },
            ].map(({ key, label, Icon }) => (
              <button key={key} onClick={() => setTab(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-xs font-medium transition-colors
                  ${tab === key ? 'bg-slate-100 text-[#0F62FE]' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                <Icon className="w-4 h-4" />{label}
              </button>
            ))}
          </nav>
        </div>
        <div className="p-5 border-t border-[#E5E7EB] text-[11px] text-slate-400 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            <span className="font-medium text-slate-600">API Connected</span>
          </div>
          <span>Last sync: {syncTime}</span>
        </div>
      </aside>

      {/* ── MAIN ────────────────────────────────────────────────────────────── */}
      <div className="pl-60 flex-1 flex flex-col min-h-screen">

        {/* Header */}
        <header className="h-14 bg-white border-b border-[#E5E7EB] flex items-center justify-between px-8 sticky top-0 z-9">
          <div>
            <p className="font-semibold text-[13px]">
              { tab === 'overview' ? 'Dashboard Overview'
              : tab === 'pipeline' ? 'Lead Pipeline Grid'
              :                      'Underwriting Console' }
            </p>
            <p className="text-[11px] text-slate-400">
              { tab === 'overview' ? 'Customer intent & underwriting capacity analysis'
              : tab === 'pipeline' ? 'Scored retail banking lead portfolio'
              :                      'Scoring engine logs & rule constraints' }
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={runRegen} disabled={regen || scoring}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[#E5E7EB] text-slate-600 rounded hover:bg-slate-50 disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${regen ? 'animate-spin' : ''}`} />
              Regenerate Data
            </button>
            <button onClick={runScoring} disabled={scoring || regen}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F62FE] text-white rounded hover:bg-blue-700 disabled:opacity-50">
              {scoring ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              Run Scoring Engine
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="p-8 flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-40">
              <Loader2 className="w-8 h-8 text-[#0F62FE] animate-spin" />
              <span className="text-slate-400 text-xs font-medium">Loading portfolio profiles…</span>
            </div>
          ) : (
            <>
              {/* ── OVERVIEW ──────────────────────────────────────────────── */}
              {tab === 'overview' && (
                <div className="flex flex-col gap-6">
                  {/* KPI row */}
                  <div className="grid grid-cols-4 gap-5">
                    {[
                      { label: 'TOTAL PROFILES',           value: metrics.total,                      sub: '100% of pipeline mapped',        color: '' },
                      { label: 'GOLD QUALITY LEADS',       value: metrics.gold,                       sub: metrics.goldPct + ' of portfolio', color: 'text-[#16A34A]' },
                      { label: 'CONVERSION PROJECTED',     value: metrics.conversion,                 sub: 'Bank Target: >30%',               color: 'text-[#0F62FE]' },
                      { label: 'AVG MONTHLY SURPLUS',      value: inr(metrics.avgSurplus),            sub: 'Net capacity after obligations',  color: '' },
                    ].map(({ label, value, sub, color }) => (
                      <div key={label} className="bg-white border border-[#E5E7EB] rounded p-5 flex flex-col gap-2">
                        <span className="text-[10px] font-semibold text-slate-400 tracking-wider">{label}</span>
                        <span className={`text-2xl font-bold font-mono ${color}`}>{value}</span>
                        <span className="text-[11px] text-slate-400">{sub}</span>
                      </div>
                    ))}
                  </div>

                  {/* Charts row */}
                  <div className="grid grid-cols-3 gap-5">
                    <div className="col-span-2 bg-white border border-[#E5E7EB] rounded p-5 flex flex-col gap-3">
                      <div>
                        <p className="font-semibold text-[13px]">Loan Product Intent Frequency</p>
                        <p className="text-[11px] text-slate-400">Intent flags per product type</p>
                      </div>
                      <div className="h-60"><Bar data={chartIntentData} options={barOpts} /></div>
                    </div>
                    <div className="bg-white border border-[#E5E7EB] rounded p-5 flex flex-col gap-3">
                      <div>
                        <p className="font-semibold text-[13px]">Lead Portfolio Tiers</p>
                        <p className="text-[11px] text-slate-400">Quality distribution</p>
                      </div>
                      <div className="h-52"><Doughnut data={chartTierData} options={doughnutOpts} /></div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── PIPELINE ──────────────────────────────────────────────── */}
              {tab === 'pipeline' && (
                <div className="flex flex-col gap-4">
                  {/* Filter bar */}
                  <div className="bg-white border border-[#E5E7EB] rounded p-3 flex flex-wrap gap-3 items-center">
                    <div className="relative flex-1 min-w-60">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input value={search} onChange={e => setSearch(e.target.value)}
                        placeholder="Search by name, customer ID, or intent…"
                        className="w-full text-xs pl-8 pr-3 py-2 border border-[#E5E7EB] rounded bg-[#F8FAFC] focus:outline-none focus:border-[#0F62FE]" />
                    </div>
                    <select value={tierFilter} onChange={e => setTierFilter(e.target.value)}
                      className="text-xs py-2 px-3 border border-[#E5E7EB] rounded bg-white focus:outline-none">
                      <option value="">All Tiers</option>
                      <option value="GOLD">Gold</option>
                      <option value="SILVER">Silver</option>
                      <option value="BRONZE">Bronze</option>
                    </select>
                    <select value={intentFilter} onChange={e => setIntentFilter(e.target.value)}
                      className="text-xs py-2 px-3 border border-[#E5E7EB] rounded bg-white focus:outline-none">
                      <option value="">All Loan Types</option>
                      <option value="Home Loan">Home Loan</option>
                      <option value="Auto Loan">Auto Loan</option>
                      <option value="Personal Loan">Personal Loan</option>
                      <option value="Mortgage Loan">Mortgage Loan</option>
                    </select>
                    <span className="text-[11px] text-slate-400">{filtered.length} results</span>
                  </div>

                  {/* Table */}
                  <div className="bg-white border border-[#E5E7EB] rounded overflow-hidden">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC]">
                          {['CUSTOMER', 'LOAN INTENT', 'INTENT SCORE', 'DECLARED INCOME', 'NET SURPLUS', 'TIER'].map(h => (
                            <th key={h} className="px-5 py-3 text-[10px] font-semibold text-slate-400 tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {filtered.length === 0 ? (
                          <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">No matching profiles.</td></tr>
                        ) : filtered.map(lead => {
                          const sc = scoreStyle(lead.Intent_Score_Pct);
                          return (
                            <tr key={lead.Customer_ID} onClick={() => openDrawer(lead.Customer_ID)}
                              className="hover:bg-[#F8FAFC] cursor-pointer transition-colors">
                              <td className="px-5 py-3.5">
                                <p className="font-semibold text-[13px]">{lead.Customer_Name}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{lead.Customer_ID}</p>
                              </td>
                              <td className="px-5 py-3.5">
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                  {lead.Assigned_Product_Intent}
                                </span>
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-2 max-w-36">
                                  <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className={`h-full ${sc.bar}`} style={{ width: `${lead.Intent_Score_Pct}%` }} />
                                  </div>
                                  <span className={`text-[10px] font-bold font-mono w-8 ${sc.text}`}>{lead.Intent_Score_Pct}%</span>
                                </div>
                              </td>
                              <td className="px-5 py-3.5 font-mono font-medium text-xs">{inr(lead.Declared_Income)}</td>
                              <td className={`px-5 py-3.5 font-mono font-semibold text-xs ${lead.Est_Monthly_Surplus >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                                {inr(lead.Est_Monthly_Surplus)}
                              </td>
                              <td className="px-5 py-3.5">
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${tierBadge(lead.Lead_Quality_Tier)}`}>
                                  {lead.Lead_Quality_Tier}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── ADMIN CONSOLE ─────────────────────────────────────────── */}
              {tab === 'admin' && (
                <div className="flex flex-col gap-5 max-w-4xl">
                  <div className="bg-white border border-[#E5E7EB] rounded p-5 flex flex-col gap-3">
                    <p className="font-semibold text-[13px]">Underwriting Eligibility Parameters</p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      The engine evaluates customers on a 90-day retail banking transaction schema,
                      detecting verified alternate income streams and filtering low-frequency
                      "window shoppers" to guarantee safe-capacity lead routing.
                    </p>
                    <div className="grid grid-cols-2 gap-4 mt-1">
                      {[
                        { title: 'Window-Shopper Constraint', body: 'Intent signals < 2 OR total intent spend < ₹1,000 → auto-demoted to BRONZE tier.' },
                        { title: 'Gold Credit Threshold',     body: 'Intent Score ≥ 80% AND monthly surplus > 30% of True Total Cash Flow → GOLD tier.' },
                      ].map(({ title, body }) => (
                        <div key={title} className="bg-[#F8FAFC] border border-[#E5E7EB] rounded p-4">
                          <p className="text-xs font-semibold text-slate-800 mb-1">{title}</p>
                          <p className="text-[11px] text-slate-500">{body}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-[#E5E7EB] rounded p-5 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[13px]">Engine Output Logs</p>
                      <button onClick={() => setLogs([{ text: 'Console cleared.', type: 'system' }])}
                        className="text-[10px] font-semibold px-2.5 py-1 border border-[#E5E7EB] rounded hover:bg-slate-50 text-slate-500">
                        Clear
                      </button>
                    </div>
                    <div className="h-80 bg-slate-900 rounded p-4 font-mono text-[11px] overflow-y-auto flex flex-col gap-1">
                      {logs.map((l, i) => (
                        <div key={i} className="flex gap-2">
                          {l.time && <span className="text-slate-500 shrink-0">[{l.time}]</span>}
                          <span className={
                            l.type === 'system'  ? 'text-blue-400 font-semibold' :
                            l.type === 'success' ? 'text-green-400' :
                            l.type === 'error'   ? 'text-red-400' : 'text-slate-300'
                          }>{l.text}</span>
                        </div>
                      ))}
                      <div ref={logEnd} />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ── DRAWER BACKDROP ─────────────────────────────────────────────────── */}
      {drawer && (
        <div onClick={() => setDrawer(false)}
          className="fixed inset-0 bg-slate-900/20 z-20" />
      )}

      {/* ── DRAWER PANEL ────────────────────────────────────────────────────── */}
      {drawer && (
        <div className="fixed top-0 right-0 w-[560px] h-screen bg-white border-l border-[#E5E7EB] z-30 shadow-xl flex flex-col">

          {/* Drawer header */}
          <div className="p-5 border-b border-[#E5E7EB] flex items-start justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono text-slate-400">{profile?.customer_id}</span>
              <p className="text-lg font-bold">{profile?.name || '—'}</p>
              {profile?.scoring?.Lead_Quality_Tier && (
                <span className={`w-fit text-[10px] font-bold px-2.5 py-0.5 rounded mt-0.5 ${tierBadge(profile.scoring.Lead_Quality_Tier)}`}>
                  {profile.scoring.Lead_Quality_Tier}
                </span>
              )}
            </div>
            <button onClick={() => setDrawer(false)}
              className="p-1 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer tabs */}
          <div className="flex border-b border-[#E5E7EB] bg-[#F8FAFC]">
            {['profile', 'ledger'].map(t => (
              <button key={t} onClick={() => setDrawerTab(t)}
                className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  drawerTab === t ? 'border-[#0F62FE] text-[#0F62FE] bg-white' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}>
                {t === 'profile' ? 'Underwriting Analysis' : 'Transaction Ledger'}
              </button>
            ))}
          </div>

          {/* Drawer body */}
          <div className="flex-1 overflow-y-auto p-5">
            {drawerLoading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-24">
                <Loader2 className="w-6 h-6 text-[#0F62FE] animate-spin" />
                <span className="text-xs text-slate-400">Loading ledger…</span>
              </div>
            ) : !profile ? null : drawerTab === 'profile' && fin ? (
              <div className="flex flex-col gap-5">
                {/* Income */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-wider mb-2 uppercase">Income Capacity</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded p-3">
                      <p className="text-[10px] text-slate-400">DECLARED INCOME</p>
                      <p className="font-bold font-mono text-sm mt-0.5">{inr(fin.dec)}</p>
                    </div>
                    <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded p-3">
                      <p className="text-[10px] text-slate-400">VERIFIED ALT INCOME</p>
                      <p className="font-bold font-mono text-sm mt-0.5 text-[#0F62FE]">{inr(fin.alt)}</p>
                    </div>
                    <div className="col-span-2 bg-slate-900 text-white rounded p-3">
                      <p className="text-[10px] text-slate-400">TRUE TOTAL MONTHLY CASH FLOW</p>
                      <p className="font-bold font-mono text-base mt-0.5 text-[#16A34A]">{inr(fin.tot)}</p>
                    </div>
                  </div>
                </div>

                {/* Obligations */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-wider mb-2 uppercase">Obligations & Net Surplus</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded p-3">
                      <p className="text-[10px] text-slate-400">EXISTING EMI DEBT</p>
                      <p className="font-bold font-mono text-sm mt-0.5 text-[#DC2626]">{inr(fin.emi)}</p>
                    </div>
                    <div className={`col-span-1 border rounded p-3 ${fin.sur >= 0 ? 'bg-green-50/40 border-green-200' : 'bg-red-50/40 border-red-200'}`}>
                      <p className="text-[10px] text-slate-400">NET REPAYMENT SURPLUS</p>
                      <p className={`font-bold font-mono text-sm mt-0.5 ${fin.sur >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>{inr(fin.sur)}</p>
                    </div>
                  </div>
                </div>

                {/* Ratios */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-wider mb-2 uppercase">Credit Underwriting Indicators</p>
                  <div className="flex flex-col gap-2">
                    <RatioBar label="Debt-To-Income Ratio" value={fin.dti}
                      color={fin.dti >= 40 ? '#DC2626' : fin.dti >= 25 ? '#D97706' : '#16A34A'}
                      hint="Benchmark: < 40% for retail loan approval" />
                    <RatioBar label="Net Surplus Liquidity Ratio" value={fin.sr}
                      color={fin.sr >= 30 ? '#16A34A' : fin.sr >= 15 ? '#0F62FE' : '#D97706'}
                      hint="Gold tier criterion: > 30% of true total income" />
                  </div>
                </div>
              </div>
            ) : drawerTab === 'ledger' ? (
              <div className="flex flex-col gap-5">
                {/* Intent signals */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-wider mb-2 uppercase">Intent Signals & Alternate Income</p>
                  {intentTxs.length === 0 ? (
                    <div className="text-center text-xs text-slate-400 p-6 border border-dashed border-slate-200 rounded bg-[#F8FAFC]">
                      No intent signals or alternate income streams detected.
                    </div>
                  ) : intentTxs.map((tx, i) => {
                    const isIntent = tx.category.startsWith('Intent_Signal_');
                    return (
                      <div key={i} className={`flex items-center gap-3 p-3 border rounded mb-1.5 ${
                        isIntent ? 'bg-blue-50/20 border-blue-100' : 'bg-green-50/20 border-green-100'
                      }`}>
                        <div className={`p-1.5 rounded-full ${isIntent ? 'bg-blue-50 text-[#0F62FE]' : 'bg-green-50 text-[#16A34A]'}`}>
                          <IntentIcon category={tx.category} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">{tx.description}</p>
                          <p className="text-[10px] text-slate-400">{tx.date} · {tx.category.replace('Intent_Signal_', '')}</p>
                        </div>
                        <span className={`font-mono text-xs font-semibold shrink-0 ${tx.type === 'CREDIT' ? 'text-[#16A34A]' : 'text-slate-700'}`}>
                          {tx.type === 'CREDIT' ? '+' : '-'}{inr(tx.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Full ledger */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Full Transaction Ledger</p>
                    <input value={drawerSearch} onChange={e => setDrawerSearch(e.target.value)}
                      placeholder="Filter…"
                      className="text-[11px] px-2.5 py-1.5 border border-[#E5E7EB] rounded w-36 bg-[#F8FAFC] focus:outline-none focus:border-[#0F62FE]" />
                  </div>
                  <div className="flex flex-col gap-1 max-h-96 overflow-y-auto pr-1">
                    {ledgerTxs.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-6">No matching transactions.</p>
                    ) : ledgerTxs.map((tx, i) => (
                      <div key={i} className="flex justify-between items-center p-2.5 bg-[#F8FAFC] border border-[#E5E7EB] rounded">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-800">{tx.description}</p>
                          <p className="text-[10px] text-slate-400">{tx.category}</p>
                        </div>
                        <div className="text-right">
                          <p className={`font-mono text-[11px] font-bold ${tx.type === 'CREDIT' ? 'text-[#16A34A]' : 'text-slate-800'}`}>
                            {tx.type === 'CREDIT' ? '+' : '-'}{inr(tx.amount)}
                          </p>
                          <p className="text-[10px] text-slate-400">{tx.date}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
