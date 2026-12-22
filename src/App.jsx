import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, BarChart3, Bell, CalendarDays,
  Check, CheckCircle2, ChevronDown, ClipboardList, FileCheck2, FileSpreadsheet,
  FileText, Filter, HeartPulse, LayoutDashboard, LogOut, Menu, Plus, Printer,
  Search, Settings, ShieldCheck, Stethoscope, Trash2, Upload, Users, X,
  Building2, Clock3, AlertTriangle, ExternalLink, Pencil, Save
} from 'lucide-react';

const MONTHS = ['JAN','FEB','MAR','APR','MEI','JUN','JUL','AGT','SEP','OKT','NOV','DES'];
const UPTS = ['Lapas Kelas I Tangerang','Lapas Perempuan Kelas IIA Tangerang','Lapas Pemuda Kelas IIA Tangerang','Lapas Kelas IIA Serang','Lapas Kelas IIA Cilegon','Lapas Kelas IIB Rangkasbitung','Lapas Kelas IIB Serang','Lapas Terbuka Kelas IIB Ciangir','Rutan Kelas I Tangerang','Rutan Kelas IIB Serang','Rutan Kelas IIB Pandeglang','Rutan Kelas IIB Rangkasbitung','Bapas Kelas I Tangerang','Bapas Kelas II Serang'];
const EMPTY = { month: MONTHS[new Date().getMonth()], upt:'', count:'1', patient:'', register:'', caseInfo:'', sex:'L', age:'', legal:'Narapidana', diagnosis:'', date:new Date().toISOString().slice(0,10), territory:'Dalam Kota', type:'Rujukan Terencana', hospital:'', letter:'', link:'', status:'Rawat Jalan', notes:'' };
const NAV = [
  {id:'dashboard',label:'Dashboard',icon:LayoutDashboard},
  {id:'input',label:'Input Laporan',icon:Plus},
  {id:'data',label:'Data Rujukan',icon:ClipboardList},
  {id:'upt',label:'Rekapitulasi UPT',icon:Building2},
  {id:'monthly',label:'Rekap Bulanan',icon:CalendarDays},
  {id:'docs',label:'Kelengkapan Dokumen',icon:FileCheck2},
  {id:'stats',label:'Statistik',icon:BarChart3},
  {id:'settings',label:'Pengaturan',icon:Settings}
];
const loadRows = () => { try { return JSON.parse(localStorage.getItem('rujukan_rows_v1') || '[]'); } catch { return []; } };
const fmt = n => new Intl.NumberFormat('id-ID').format(n || 0);
const validLink = s => /^https?:\/\//i.test(s || '');
const esc = v => '"' + String(v ?? '').replaceAll('"','""') + '"';
function download(name, text, type='text/csv;charset=utf-8;') {
  const a=document.createElement('a'); const u=URL.createObjectURL(new Blob([text],{type}));
  a.href=u; a.download=name; a.click(); URL.revokeObjectURL(u);
}
function csvParse(text) {
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const parseLine = line => { const out=[]; let v='',q=false; for(let i=0;i<line.length;i++){const c=line[i]; if(c==='"'&&line[i+1]==='"'){v+='"';i++;}else if(c==='"')q=!q;else if(c===','&&!q){out.push(v);v='';}else v+=c;}out.push(v);return out; };
  const headers=parseLine(lines[0]).map(x=>x.trim().toLowerCase());
  return lines.slice(1).map(line=>{const vals=parseLine(line);const o={};headers.forEach((h,i)=>o[h]=vals[i]||'');return o;});
}
function Field({label,children,wide=false,required=false}) { return <label className={'field '+(wide?'wide':'')}><span>{label}{required&&<b className="req"> *</b>}</span>{children}</label>; }
function Stat({label,value,sub,icon:Icon,tone='blue'}) { return <div className="stat-card"><div className={'stat-icon '+tone}><Icon size={19}/></div><div className="stat-copy"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div></div>; }
function Empty({title='Belum ada data',desc='Data yang Anda tambahkan akan muncul di sini.'}) { return <div className="empty"><div className="empty-icon"><FileText size={24}/></div><b>{title}</b><span>{desc}</span></div>; }

export default function App() {
  const [page,setPage]=useState('dashboard');
  const [rows,setRows]=useState(loadRows);
  const [draft,setDraft]=useState(EMPTY);
  const [session,setSession]=useState([]);
  const [query,setQuery]=useState('');
  const [monthFilter,setMonthFilter]=useState('Semua');
  const [uptFilter,setUptFilter]=useState('Semua');
  const [docFilter,setDocFilter]=useState('Semua');
  const [editing,setEditing]=useState(null);
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [notice,setNotice]=useState('');
  const fileRef=useRef(null);
  useEffect(()=>{localStorage.setItem('rujukan_rows_v1',JSON.stringify(rows));},[rows]);
  useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(t);},[notice]);
  const complete = r => Boolean(r.letter?.trim() && validLink(r.link));
  const total = rows.length, emergency=rows.filter(r=>r.type==='Rujukan Darurat').length, inpatient=rows.filter(r=>r.status==='Rawat Inap').length;
  const completeCount=rows.filter(complete).length;
  const filtered=useMemo(()=>rows.filter(r=>(monthFilter==='Semua'||r.month===monthFilter)&&(uptFilter==='Semua'||r.upt===uptFilter)&&(docFilter==='Semua'||(docFilter==='Lengkap'?complete(r):!complete(r)))&&[r.patient,r.register,r.hospital,r.diagnosis,r.upt].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(b.date||'').localeCompare(a.date||'')),[rows,monthFilter,uptFilter,docFilter,query]);
  const monthTotals=MONTHS.map(m=>({m,n:rows.filter(r=>r.month===m).length}));
  const uptTotals=UPTS.map(u=>({u,n:rows.filter(r=>r.upt===u).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n);
  const set=(k,v)=>setDraft(d=>({...d,[k]:v}));
  const reset=()=>{setDraft({...EMPTY,month:MONTHS[new Date().getMonth()],date:new Date().toISOString().slice(0,10)});setEditing(null);};
  const saveDraft=()=> {
    if(!draft.upt||!draft.patient.trim()||!draft.diagnosis.trim()||!draft.date||!draft.hospital.trim()){setNotice('Lengkapi UPT, nama pasien, diagnosis, tanggal, dan RS rujukan.');return;}
    const item={...draft,id:editing||crypto.randomUUID(),count:Number(draft.count)||1,createdAt:new Date().toISOString()};
    if(editing){setRows(rs=>rs.map(r=>r.id===editing?item:r));setNotice('Data rujukan berhasil diperbarui.');}
    else {setSession(s=>[...s,item]);setNotice('Pasien ditambahkan ke daftar sesi.');}
    reset();
  };
  const saveSession=()=>{if(!session.length)return;setRows(rs=>[...rs,...session]);setSession([]);setNotice('Seluruh pasien sesi berhasil disimpan pada perangkat ini.');};
  const editRow=r=>{setDraft({...EMPTY,...r});setEditing(r.id);setPage('input');window.scrollTo({top:0,behavior:'smooth'});};
  const deleteRow=id=>{if(window.confirm('Hapus catatan rujukan ini?')){setRows(rs=>rs.filter(r=>r.id!==id));setNotice('Catatan dihapus.');}};
  const exportCsv=()=>{const cols=['month','upt','count','patient','register','caseInfo','sex','age','legal','diagnosis','date','territory','type','hospital','letter','link','status','notes'];download('data-rujukan-wbp.csv',[cols.join(','),...rows.map(r=>cols.map(k=>esc(r[k])).join(','))].join('\n'));};
  const importCsv=e=>{const f=e.target.files?.[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{try{const parsed=csvParse(String(reader.result));const mapped=parsed.map((o,i)=>({ ...EMPTY,id:crypto.randomUUID(),month:(o.month||o.bulan||EMPTY.month).toUpperCase(),upt:o.upt||o.nama_upt||'',count:Number(o.count||o.jumlah_rujukan||1),patient:o.patient||o.nama_pasien||o.wbp||'',register:o.register||'',caseInfo:o.caseinfo||o.perkara||'',sex:o.sex||'L',age:o.age||'',legal:o.legal||o.status_hukum||'Narapidana',diagnosis:o.diagnosis||o.diagnosa||'',date:o.date||o.tanggal||'',territory:o.territory||o.wilayah||'Dalam Kota',type:o.type||o.jenis||'Rujukan Terencana',hospital:o.hospital||o.rs_rujukan||'',letter:o.letter||o.no_surat||'',link:o.link||'',status:o.status||'Rawat Jalan',notes:o.notes||o.keterangan||''})).filter(r=>r.patient&&r.upt);setRows(rs=>[...rs,...mapped]);setNotice(mapped.length+' baris berhasil diimpor.');}catch{setNotice('File CSV tidak dapat dibaca. Periksa formatnya.');}};reader.readAsText(f);e.target.value='';};
  const navTo=id=>{setPage(id);setSidebarOpen(false);};
  const title= NAV.find(n=>n.id===page)?.label||'Dashboard';
  const monthName=m=>({JAN:'Januari',FEB:'Februari',MAR:'Maret',APR:'April',MEI:'Mei',JUN:'Juni',JUL:'Juli',AGT:'Agustus',SEP:'September',OKT:'Oktober',NOV:'November',DES:'Desember'}[m]||m);
  const print=()=>window.print();
  return <div className="app-shell">
    <aside className={'sidebar '+(sidebarOpen?'open':'')}>
      <div className="brand"><div className="brand-mark"><HeartPulse size={24}/></div><div><b>DITJENPAS</b><span>BANTEN · WATKESREHAB</span></div><button className="mobile-close" onClick={()=>setSidebarOpen(false)}><X size={18}/></button></div>
      <div className="side-caption">MENU UTAMA</div>
      <nav>{NAV.map(n=><button key={n.id} className={'nav-item '+(page===n.id?'active':'')} onClick={()=>navTo(n.id)}><n.icon size={18}/><span>{n.label}</span>{page===n.id&&<i/>}</button>)}</nav>
      <div className="side-bottom"><div className="secure"><ShieldCheck size={17}/><div><b>Ruang kerja internal</b><span>Mode penyimpanan lokal</span></div></div><div className="side-version">Sistem Pelaporan Rujukan · v1.0</div></div>
    </aside>
    {sidebarOpen&&<div className="scrim" onClick={()=>setSidebarOpen(false)}/>}
    <main className="main">
      <header className="topbar"><div className="top-left"><button className="menu-btn" onClick={()=>setSidebarOpen(true)}><Menu size={20}/></button><div><div className="crumb">KANWIL DIREKTORAT JENDERAL PEMASYARAKATAN BANTEN</div><h1>{title}</h1></div></div><div className="top-actions"><span className="year-pill"><CalendarDays size={14}/> Tahun 2027</span><div className="user-chip"><div className="avatar">DP</div><div><b>Administrator</b><span>Kanwil Ditjenpas Banten</span></div><ChevronDown size={15}/></div></div></header>
      <div className="content">
        {page==='dashboard'&&<><section className="welcome"><div><div className="eyebrow">PUSAT KENDALI DATA</div><h2>Rekapitulasi Rujukan Pasien WBP</h2><p>Pantau laporan rujukan pasien dari seluruh UPT Pemasyarakatan di wilayah Banten.</p></div><div className="welcome-actions"><button className="btn light" onClick={()=>navTo('input')}><Plus size={16}/> Input Laporan</button><button className="btn outline-light" onClick={print}><Printer size={16}/> Cetak</button></div><div className="welcome-orb orb-one"/><div className="welcome-orb orb-two"/></section>
          <div className="stat-grid"><Stat label="Total Rujukan" value={fmt(total)} sub="Seluruh catatan pasien" icon={ClipboardList}/><Stat label="Rujukan Darurat" value={fmt(emergency)} sub="Memerlukan penanganan segera" icon={AlertTriangle} tone="orange"/><Stat label="Rawat Inap" value={fmt(inpatient)} sub="Pasien menjalani rawat inap" icon={HeartPulse} tone="purple"/><Stat label="Dokumen Lengkap" value={completeCount+' / '+total} sub={total?Math.round(completeCount/total*100)+'% kelengkapan dokumen':'Belum ada dokumen'} icon={FileCheck2} tone="green"/></div>
          <div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-head"><div><h3>Tren Rujukan Bulanan</h3><p>Jumlah catatan berdasarkan bulan rujukan</p></div><span className="tag">TAHUN 2027</span></div><div className="bar-chart">{monthTotals.map(x=><div className="bar-col" key={x.m}><span>{x.n}</span><div className="bar-track"><i style={{height:(Math.max(...monthTotals.map(a=>a.n),1)?Math.max(5,x.n/Math.max(...monthTotals.map(a=>a.n),1)*100):5)+'%'}}/></div><small>{x.m}</small></div>)}</div></section>
          <section className="panel"><div className="panel-head"><div><h3>Distribusi UPT</h3><p>UPT dengan catatan rujukan terbanyak</p></div><Building2 size={18} className="muted"/></div>{uptTotals.length? <div className="rank-list">{uptTotals.slice(0,6).map((x,i)=><div className="rank-row" key={x.u}><span className="rank-num">{String(i+1).padStart(2,'0')}</span><div className="rank-info"><b>{x.u}</b><div className="mini-track"><i style={{width:(x.n/uptTotals[0].n*100)+'%'}}/></div></div><strong>{x.n}</strong></div>)}</div>:<Empty title="Belum ada data UPT" desc="Data UPT akan dirangkum setelah laporan disimpan."/>}</section></div>
          <section className="panel table-panel"><div className="panel-head"><div><h3>Rujukan Terbaru</h3><p>Lima catatan terakhir yang masuk</p></div><button className="text-btn" onClick={()=>navTo('data')}>Lihat semua <ExternalLink size={14}/></button></div><DataTable rows={filtered.slice(0,5)} onEdit={editRow} onDelete={deleteRow} complete={complete}/></section>
        </>}
        {page==='input'&&<><div className="page-intro"><div><div className="eyebrow">FORMULIR PELAPORAN</div><h2>{editing?'Ubah Data Rujukan':'Input Laporan Rujukan'}</h2><p>Satu pasien dicatat dalam satu baris laporan. Tambahkan beberapa pasien sebelum menyimpan seluruh sesi.</p></div><span className="tag tag-blue"><ShieldCheck size={13}/> Formulir internal</span></div>
          <section className="panel form-panel"><div className="section-title"><div className="section-icon"><Users size={18}/></div><div><h3>Identitas Pasien dan UPT</h3><p>Informasi dasar pasien yang dirujuk</p></div></div><div className="form-grid">
            <Field label="Bulan laporan" required><select value={draft.month} onChange={e=>set('month',e.target.value)}>{MONTHS.map(m=><option key={m}>{m}</option>)}</select></Field>
            <Field label="Nama UPT" required><select value={draft.upt} onChange={e=>set('upt',e.target.value)}><option value="">Pilih UPT</option>{UPTS.map(u=><option key={u}>{u}</option>)}</select></Field>
            <Field label="Jumlah rujukan"><input type="number" min="1" value={draft.count} onChange={e=>set('count',e.target.value)}/></Field>
            <Field label="Nama WBP / Pasien" required><input value={draft.patient} onChange={e=>set('patient',e.target.value)} placeholder="Nama lengkap pasien"/></Field>
            <Field label="Nomor register"><input value={draft.register} onChange={e=>set('register',e.target.value)} placeholder="Nomor register"/></Field>
            <Field label="Perkara / Pasal"><input value={draft.caseInfo} onChange={e=>set('caseInfo',e.target.value)} placeholder="Contoh: Pasal 365 KUHP"/></Field>
            <Field label="Jenis kelamin"><select value={draft.sex} onChange={e=>set('sex',e.target.value)}><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></Field>
            <Field label="Usia"><input type="number" min="0" value={draft.age} onChange={e=>set('age',e.target.value)} placeholder="Usia (tahun)"/></Field>
            <Field label="Status hukum"><select value={draft.legal} onChange={e=>set('legal',e.target.value)}>{['Narapidana','Tahanan','Anak','Anak Binaan'].map(x=><option key={x}>{x}</option>)}</select></Field>
          </div><div className="section-title section-sep"><div className="section-icon teal"><Stethoscope size={18}/></div><div><h3>Informasi Rujukan</h3><p>Diagnosis, tujuan, dan jenis rujukan</p></div></div><div className="form-grid">
            <Field label="Diagnosis / Diagnosa" required wide><input value={draft.diagnosis} onChange={e=>set('diagnosis',e.target.value)} placeholder="Masukkan diagnosis pasien"/></Field>
            <Field label="Tanggal rujukan" required><input type="date" value={draft.date} onChange={e=>set('date',e.target.value)}/></Field>
            <Field label="Wilayah rujukan"><select value={draft.territory} onChange={e=>set('territory',e.target.value)}>{['Dalam Kota','Luar Kota','Antar Provinsi'].map(x=><option key={x}>{x}</option>)}</select></Field>
            <Field label="Jenis rujukan"><select value={draft.type} onChange={e=>set('type',e.target.value)}><option>Rujukan Terencana</option><option>Rujukan Darurat</option></select></Field>
            <Field label="Status pelayanan"><select value={draft.status} onChange={e=>set('status',e.target.value)}><option>Rawat Jalan</option><option>Rawat Inap</option></select></Field>
            <Field label="Rumah sakit rujukan" required wide><input value={draft.hospital} onChange={e=>set('hospital',e.target.value)} placeholder="Nama rumah sakit tujuan"/></Field>
          </div><div className="section-title section-sep"><div className="section-icon gold"><FileCheck2 size={18}/></div><div><h3>Kelengkapan Dokumen</h3><p>Nomor surat dan tautan berkas laporan rujukan</p></div></div><div className="form-grid">
            <Field label="Nomor surat laporan rujukan"><input value={draft.letter} onChange={e=>set('letter',e.target.value)} placeholder="Nomor surat"/></Field>
            <Field label="Link laporan / dokumen"><input type="url" value={draft.link} onChange={e=>set('link',e.target.value)} placeholder="https://..."/></Field>
            <Field label="Keterangan" wide><textarea rows="3" value={draft.notes} onChange={e=>set('notes',e.target.value)} placeholder="Catatan tambahan (opsional)"/></Field>
          </div><div className="form-footer"><span><b className="req">*</b> Wajib diisi. Data pasien disimpan setelah tombol simpan ditekan.</span><div><button className="btn secondary" onClick={reset}>Reset Form</button><button className="btn primary" onClick={saveDraft}><Plus size={16}/>{editing?'Simpan Perubahan':'Tambah ke Daftar Pasien'}</button></div></div></section>
          {!editing&&<section className="panel session-panel"><div className="panel-head"><div><h3>Daftar Pasien dalam Sesi Ini</h3><p>{session.length} pasien siap disimpan</p></div><span className="tag">{session.length} DRAF</span></div>{session.length?<><div className="table-wrap"><table><thead><tr><th>No.</th><th>Nama Pasien</th><th>Diagnosis</th><th>Rumah Sakit</th><th></th></tr></thead><tbody>{session.map((r,i)=><tr key={r.id}><td>{i+1}</td><td><b>{r.patient}</b><small>{r.upt}</small></td><td>{r.diagnosis}</td><td>{r.hospital}</td><td><button className="icon-btn danger" onClick={()=>setSession(s=>s.filter(x=>x.id!==r.id))}><Trash2 size={15}/></button></td></tr>)}</tbody></table></div><div className="session-footer"><button className="btn secondary" onClick={()=>setSession([])}>Kosongkan Daftar</button><button className="btn primary" onClick={saveSession}><Save size={16}/> Simpan Semua Pasien ({session.length})</button></div></>:<Empty title="Belum ada pasien dalam sesi" desc="Isi formulir di atas, lalu pilih Tambah ke Daftar Pasien."/>}</section>}
        </>}
        {page==='data'&&<><div className="page-intro"><div><div className="eyebrow">DATABASE RUJUKAN</div><h2>Data Rujukan Pasien</h2><p>Telusuri, periksa, dan kelola seluruh catatan rujukan pasien WBP.</p></div><div className="intro-actions"><button className="btn secondary" onClick={()=>fileRef.current?.click()}><Upload size={16}/> Import CSV</button><button className="btn primary" onClick={exportCsv}><ArrowDownToLine size={16}/> Export CSV</button></div></div><input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={importCsv}/><section className="panel"><div className="filter-bar"><div className="searchbox"><Search size={17}/><input placeholder="Cari nama, register, diagnosis, atau RS..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="filter-control"><Filter size={15}/><select value={monthFilter} onChange={e=>setMonthFilter(e.target.value)}><option>Semua</option>{MONTHS.map(m=><option key={m} value={m}>{monthName(m)}</option>)}</select><select value={uptFilter} onChange={e=>setUptFilter(e.target.value)}><option>Semua</option>{UPTS.map(u=><option key={u}>{u}</option>)}</select><select value={docFilter} onChange={e=>setDocFilter(e.target.value)}><option>Semua</option><option>Lengkap</option><option>Belum Lengkap</option></select></div></div><div className="result-line">Menampilkan <b>{filtered.length}</b> dari <b>{rows.length}</b> catatan</div><DataTable rows={filtered} onEdit={editRow} onDelete={deleteRow} complete={complete}/></section></>}
        {page==='upt'&&<><div className="page-intro"><div><div className="eyebrow">LAPORAN PER UNIT PELAKSANA TEKNIS</div><h2>Rekapitulasi UPT</h2><p>Perbandingan jumlah rujukan dan status pelayanan dari setiap UPT.</p></div><button className="btn secondary" onClick={print}><Printer size={16}/> Cetak Rekap</button></div><section className="panel"><div className="panel-head"><div><h3>Ringkasan Rujukan per UPT</h3><p>Total {fmt(total)} catatan dari {uptTotals.length} UPT yang telah melapor</p></div></div><div className="table-wrap"><table><thead><tr><th>Nama UPT</th><th>Total Rujukan</th><th>Darurat</th><th>Rawat Inap</th><th>Dokumen Lengkap</th><th>Kelengkapan</th></tr></thead><tbody>{UPTS.map(u=>{const a=rows.filter(r=>r.upt===u),c=a.filter(complete).length;return <tr key={u}><td><b>{u}</b></td><td>{a.length}</td><td>{a.filter(r=>r.type==='Rujukan Darurat').length}</td><td>{a.filter(r=>r.status==='Rawat Inap').length}</td><td>{c}</td><td><div className="progress-cell"><div className="mini-track"><i style={{width:(a.length?c/a.length*100:0)+'%'}}/></div><small>{a.length?Math.round(c/a.length*100):0}%</small></div></td></tr>})}</tbody></table></div></section></>}
        {page==='monthly'&&<><div className="page-intro"><div><div className="eyebrow">LAPORAN BERKALA</div><h2>Rekap Bulanan</h2><p>Ringkasan laporan rujukan berdasarkan periode bulan.</p></div><button className="btn secondary" onClick={print}><Printer size={16}/> Cetak Rekap</button></div><div className="month-grid">{MONTHS.map(m=>{const a=rows.filter(r=>r.month===m);return <div className="month-card" key={m}><div className="month-card-head"><span>{monthName(m)}</span><CalendarDays size={17}/></div><strong>{a.length}</strong><small>Jumlah rujukan</small><div className="month-meta"><span>{a.filter(r=>r.type==='Rujukan Darurat').length} darurat</span><span>{a.filter(r=>r.status==='Rawat Inap').length} rawat inap</span></div></div>})}</div></>}
        {page==='docs'&&<><div className="page-intro"><div><div className="eyebrow">VERIFIKASI ADMINISTRASI</div><h2>Kelengkapan Dokumen</h2><p>Pemantauan nomor surat dan tautan dokumen laporan rujukan.</p></div><span className="tag tag-blue"><FileCheck2 size={13}/> Validasi dokumen</span></div><div className="stat-grid two"><Stat label="Dokumen Lengkap" value={fmt(completeCount)} sub="Nomor surat dan link valid" icon={CheckCircle2} tone="green"/><Stat label="Belum Lengkap" value={fmt(total-completeCount)} sub="Perlu dilengkapi atau diperiksa" icon={AlertTriangle} tone="orange"/></div><section className="panel"><div className="panel-head"><div><h3>Daftar Pemeriksaan Dokumen</h3><p>Dokumen dianggap lengkap jika nomor surat terisi dan tautan diawali http/https.</p></div></div><DataTable rows={rows.filter(r=>!complete(r))} onEdit={editRow} onDelete={deleteRow} complete={complete}/></section></>}
        {page==='stats'&&<><div className="page-intro"><div><div className="eyebrow">ANALISIS DATA</div><h2>Statistik Rujukan</h2><p>Gambaran distribusi jenis rujukan, status pelayanan, dan wilayah rujukan.</p></div></div><div className="stat-grid"><Stat label="Total Rujukan" value={fmt(total)} sub="Seluruh periode" icon={ClipboardList}/><Stat label="Terencana" value={fmt(rows.filter(r=>r.type==='Rujukan Terencana').length)} sub="Rujukan terjadwal" icon={Clock3}/><Stat label="Darurat" value={fmt(emergency)} sub="Rujukan darurat" icon={AlertTriangle} tone="orange"/><Stat label="Rawat Inap" value={fmt(inpatient)} sub="Status rawat inap" icon={HeartPulse} tone="purple"/></div><div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h3>Jenis Rujukan</h3><p>Perbandingan berdasarkan kategori</p></div></div><Breakdown rows={[['Rujukan Terencana',rows.filter(r=>r.type==='Rujukan Terencana').length],['Rujukan Darurat',emergency]]} total={total}/></section><section className="panel"><div className="panel-head"><div><h3>Status Pelayanan</h3><p>Rawat jalan dan rawat inap</p></div></div><Breakdown rows={[['Rawat Jalan',rows.filter(r=>r.status==='Rawat Jalan').length],['Rawat Inap',inpatient]]} total={total}/></section><section className="panel"><div className="panel-head"><div><h3>Wilayah Rujukan</h3><p>Lokasi rumah sakit tujuan</p></div></div><Breakdown rows={['Dalam Kota','Luar Kota','Antar Provinsi'].map(k=>[k,rows.filter(r=>r.territory===k).length])} total={total}/></section><section className="panel"><div className="panel-head"><div><h3>Status Hukum Pasien</h3><p>Kategori pasien yang dirujuk</p></div></div><Breakdown rows={['Narapidana','Tahanan','Anak','Anak Binaan'].map(k=>[k,rows.filter(r=>r.legal===k).length])} total={total}/></section></div></>}
        {page==='settings'&&<><div className="page-intro"><div><div className="eyebrow">KONFIGURASI APLIKASI</div><h2>Pengaturan</h2><p>Informasi aplikasi, pengelolaan data, dan status koneksi.</p></div></div><div className="settings-grid"><section className="panel settings-card"><div className="settings-symbol"><Building2 size={22}/></div><h3>Identitas Instansi</h3><p>Kanwil Direktorat Jenderal Pemasyarakatan Banten</p><div className="setting-line"><span>Nama aplikasi</span><b>Sistem Informasi Pelaporan Rujukan</b></div><div className="setting-line"><span>Periode kerja</span><b>Tahun 2027</b></div><div className="setting-line"><span>Unit bidang</span><b>Watkesrehab</b></div></section><section className="panel settings-card"><div className="settings-symbol green"><ShieldCheck size={22}/></div><h3>Status Penyimpanan</h3><p>Versi saat ini menggunakan penyimpanan browser perangkat.</p><div className="status-note"><AlertTriangle size={17}/><span>Belum terhubung ke database pusat. Data tidak otomatis tersinkron ke perangkat petugas lain.</span></div><div className="setting-line"><span>Jumlah catatan</span><b>{fmt(rows.length)} data</b></div><div className="setting-line"><span>Sinkronisasi Google Sheets</span><b className="muted">Belum diintegrasikan</b></div></section><section className="panel settings-card"><div className="settings-symbol gold"><FileSpreadsheet size={22}/></div><h3>Cadangkan Data</h3><p>Unduh data untuk disimpan sebagai arsip lokal.</p><button className="btn primary full" onClick={exportCsv}><ArrowDownToLine size={16}/> Unduh Cadangan CSV</button><button className="btn danger-outline full" onClick={()=>{if(window.confirm('Hapus seluruh data rujukan dari browser ini? Pastikan Anda sudah membuat cadangan.')){setRows([]);setNotice('Seluruh data lokal telah dihapus.');}}}><Trash2 size={16}/> Hapus Seluruh Data Lokal</button></section></div></>}
      </div>
      <footer className="footer"><span>© 2027 Kanwil Direktorat Jenderal Pemasyarakatan Banten</span><span>Sistem Informasi Pelaporan Rujukan <b>v1.0.0</b></span></footer>
    </main>
    {notice&&<div className="toast"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
  </div>;
}

function Breakdown({rows,total}) {return <div className="breakdown">{rows.map(([label,n])=><div className="break-row" key={label}><div><span>{label}</span><b>{n}</b></div><div className="break-track"><i style={{width:(total?n/total*100:0)+'%'}}/></div></div>)}</div>;}
function DataTable({rows,onEdit,onDelete,complete}) {
  if(!rows.length)return <Empty title="Tidak ada catatan rujukan" desc="Belum ada data yang sesuai. Tambahkan laporan baru atau ubah filter pencarian."/>; 
  return <div className="table-wrap"><table><thead><tr><th>Bulan / UPT</th><th>WBP / Pasien</th><th>Diagnosis</th><th>Tanggal</th><th>Jenis</th><th>RS Rujukan</th><th>Status</th><th>Dokumen</th><th>Aksi</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b>{r.month}</b><small>{r.upt}</small></td><td><b>{r.patient}</b><small>Reg: {r.register||'—'}</small></td><td>{r.diagnosis}</td><td>{r.date||'—'}</td><td><span className={'pill '+(r.type==='Rujukan Darurat'?'red':'blue')}>{r.type==='Rujukan Darurat'?'Darurat':'Terencana'}</span></td><td>{r.hospital||'—'}</td><td><span className="pill neutral">{r.status}</span></td><td>{complete(r)?<span className="doc-ok"><Check size={13}/> Lengkap</span>:<span className="doc-missing"><AlertTriangle size={13}/> Belum lengkap</span>}</td><td><div className="row-actions"><button className="icon-btn" title="Edit" onClick={()=>onEdit(r)}><Pencil size={15}/></button><button className="icon-btn danger" title="Hapus" onClick={()=>onDelete(r.id)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>;
}
