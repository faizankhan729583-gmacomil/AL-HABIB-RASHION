import React, {useEffect, useState} from 'react';
import {supabase} from './supabase';

const rs = n => 'Rs ' + Math.round(Number(n)||0).toLocaleString('en-PK');

// Ek hi naam ke products ek card mein, size dropdown ke saath.
export function ProductCard({sizes, icon, qty, changeQty, showPrice}) {
  const [chosen,setChosen] = useState(null);
  const p = sizes.find(x=>x.id===chosen) || sizes.find(x=>(qty[x.id]||0)>0)
    || sizes.find(x=>x.in_stock!==false) || sizes[0];
  const out = p.in_stock===false;
  const count = qty[p.id]||0;
  return (
    <article className={'product product-card'+(count>0?' in-cart':'')+(out?' sold-out':'')}>
      {p.image_url
        ? <img src={p.image_url} alt={p.name} loading="lazy"/>
        : <div className="no-image">{icon}</div>}
      <b>{p.name}</b>
      {sizes.length>1 ? (
        <select aria-label={p.name+' size'} value={p.id}
          onChange={e=>setChosen(sizes.find(x=>String(x.id)===e.target.value).id)}>
          {sizes.map(x=><option key={x.id} value={x.id}>
            {(x.description||'Standard')+(x.in_stock===false?' (khatam)':'')}
          </option>)}
        </select>
      ) : p.description && <small>{p.description}</small>}
      {p.brand_name && <small className="brand-name">{p.brand_name}</small>}
      {showPrice && <strong>{rs(p.price)}</strong>}
      {out && <span className="sold-label">Out of stock</span>}
      <div className="qty">
        <button aria-label={'Remove '+p.name} disabled={!count} onClick={()=>changeQty(p.id,-1)}>−</button>
        <strong>{count}</strong>
        <button aria-label={'Add '+p.name} disabled={out} onClick={()=>changeQty(p.id,1)}>+</button>
      </div>
    </article>
  );
}

export function groupSizes(items) {
  const map = new Map();
  items.forEach(p=>{
    const key = (p.name+'|'+(p.brand_name||'')).trim().toLowerCase();
    if(!map.has(key)) map.set(key,[]);
    map.get(key).push(p);
  });
  return Array.from(map.values(), list=>list.sort((a,b)=>Number(a.price)-Number(b.price)));
}

export function PromoAdmin() {
  const [list,setList] = useState([]);
  const [code,setCode] = useState('');
  const [percent,setPercent] = useState('');
  const [minOrder,setMinOrder] = useState('');
  const [error,setError] = useState('');

  async function load() {
    const {data,error} = await supabase.from('promo_codes').select('*').order('code');
    if(error) setError(error.message); else setList(data||[]);
  }
  useEffect(()=>{ load(); },[]);

  async function run(request) {
    const {error} = await request;
    setError(error ? error.message : '');
    await load();
  }

  async function add(e) {
    e.preventDefault();
    await run(supabase.from('promo_codes').upsert({
      code:code.trim().toUpperCase(), percent:Number(percent), min_order:Number(minOrder)||0, is_active:true
    }));
    setCode(''); setPercent(''); setMinOrder('');
  }

  return (
    <section className="form admin-jump-target" id="admin-promos">
      <h2>Promo Codes</h2>
      <form onSubmit={add}>
        <input placeholder="Code, jaise EID10" minLength="3" maxLength="20" required value={code} onChange={e=>setCode(e.target.value)}/>
        <input type="number" min="1" max="50" placeholder="Discount % (1 se 50)" required value={percent} onChange={e=>setPercent(e.target.value)}/>
        <input type="number" min="0" placeholder="Kam az kam order (Rs)" value={minOrder} onChange={e=>setMinOrder(e.target.value)}/>
        <button className="primary">Code save karein</button>
      </form>
      {error && <p className="tracking-error">{error}</p>}
      {list.map(x=><div className="package-admin-row" key={x.code}>
        <span><b>{x.code}</b> · {x.percent}% · min {rs(x.min_order)} · {x.is_active?'Active':'Band'}</span>
        <button onClick={()=>run(supabase.from('promo_codes').update({is_active:!x.is_active}).eq('code',x.code))}>
          {x.is_active?'Band karein':'Chalu karein'}
        </button>
      </div>)}
    </section>
  );
}

export function SalesReport({orders}) {
  const day = d => new Date(d).toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'});
  const delivered = orders.filter(o=>o.status==='Delivered' || o.status==='Completed');
  const value = list => list.reduce((s,o)=>s+(Number(o.total)||0)+(Number(o.delivery_charges)||0),0);
  const days = Array.from({length:7},(_,i)=>day(Date.now()-i*86400000));
  const week = delivered.filter(o=>days.includes(day(o.created_at)));
  const month = delivered.filter(o=>day(o.created_at).slice(0,7)===day(Date.now()).slice(0,7));
  const sold = {};
  month.forEach(o=>(o.items||[]).forEach(i=>{
    const name = i.name+(i.description?' ('+i.description+')':'');
    sold[name] = (sold[name]||0)+(Number(i.quantity)||0);
  }));
  const top = Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5);

  return (
    <section className="form admin-jump-target" id="admin-sales">
      <h2>Sales Report</h2>
      <p><small>Sirf Delivered orders. Delivery charges shamil hain.</small></p>
      <div className="stats">
        <div><small>Aaj</small><b>{rs(value(delivered.filter(o=>day(o.created_at)===days[0])))}</b></div>
        <div><small>7 din</small><b>{rs(value(week))}</b></div>
        <div><small>Is mahine</small><b>{rs(value(month))}</b></div>
      </div>
      <table className="report"><thead><tr><th>Date</th><th>Orders</th><th>Sales</th></tr></thead>
        <tbody>{days.map(d=>{
          const list = delivered.filter(o=>day(o.created_at)===d);
          return <tr key={d}><td>{d}</td><td>{list.length}</td><td>{rs(value(list))}</td></tr>;
        })}</tbody>
      </table>
      <h3>Is mahine sab se zyada bikne wale</h3>
      {top.length ? <ol>{top.map(([name,n])=><li key={name}>{name}: {n}</li>)}</ol> : <p>Abhi data nahi.</p>}
    </section>
  );
}

// Browser ka install prompt app load hote hi aa sakta hai, is liye yahin pakarte hain.
let installEvent = null;
window.addEventListener('beforeinstallprompt', e=>{
  e.preventDefault();
  installEvent = e;
  window.dispatchEvent(new Event('alhabib-installable'));
});

export function InstallButton() {
  const [ready,setReady] = useState(!!installEvent);
  useEffect(()=>{
    const show = ()=>setReady(true);
    window.addEventListener('alhabib-installable',show);
    return ()=>window.removeEventListener('alhabib-installable',show);
  },[]);
  if(!ready) return null;
  return <button type="button" className="primary" onClick={async()=>{
    await installEvent.prompt();
    installEvent = null;
    setReady(false);
  }}>📲 AL HABIB App install karein</button>;
}
