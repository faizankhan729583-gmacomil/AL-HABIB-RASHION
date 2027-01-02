import React, {useEffect, useState} from 'react';
import {supabase} from './supabase';

const rs = n => 'Rs ' + Math.round(Number(n)||0).toLocaleString('en-PK');

// Ek hi naam ke products ek card mein, size dropdown ke saath.
export function ProductCard({sizes, icon, qty, changeQty, showPrice, favourites=[], toggleFavourite}) {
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
      {toggleFavourite && (
        <button type="button" className="fav" aria-label={'Pasandeeda '+p.name} aria-pressed={favourites.includes(sizes[0].id)}
          onClick={()=>toggleFavourite(sizes[0].id)}>{favourites.includes(sizes[0].id)?'❤️':'🤍'}</button>
      )}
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
  // Installed app ke andar button ki zaroorat nahi.
  if(window.matchMedia('(display-mode: standalone)').matches) return null;

  return <button type="button" className="install-app-button" onClick={async()=>{
    if(installEvent){
      await installEvent.prompt();
      installEvent = null;
      setReady(false);
    } else if(/iphone|ipad|ipod/i.test(navigator.userAgent)) {
      alert('iPhone par: Safari mein Share button dabayein, phir "Add to Home Screen" chunein.');
    } else {
      alert('Install karne ke liye Chrome menu ⋮ kholein aur "Install app" ya "Add to Home screen" chunein.');
    }
  }}>📲 Download App</button>;
}

// Tracking page: Pending order cancel karna aur delivery ke baad rating.
export function OrderActions({order, mobile, onCancelled}) {
  const [rating,setRating] = useState(5);
  const [feedback,setFeedback] = useState('');
  const [note,setNote] = useState('');
  const [busy,setBusy] = useState(false);
  const args = {p_tracking_code:order.tracking_code, p_mobile:mobile.trim()};

  async function call(name, params, success, failure, after) {
    setBusy(true);
    const {data,error} = await supabase.rpc(name,params);
    setBusy(false);
    setNote(error ? error.message : data ? success : failure);
    if(data && after) after();
  }

  return (
    <div>
      {order.status==='Pending' && order.payment_status!=='Paid' && (
        <button type="button" disabled={busy} onClick={()=>{
          if(window.confirm('Kya aap ye order cancel karna chahte hain?'))
            call('cancel_customer_order',args,'Order cancel ho gaya.','Ye order ab cancel nahi ho sakta.',onCancelled);
        }}>❌ Order cancel karein</button>
      )}
      {(order.status==='Delivered' || order.status==='Completed') && (
        <form onSubmit={e=>{
          e.preventDefault();
          call('rate_customer_order',{...args,p_rating:rating,p_feedback:feedback},
            'Shukriya! Aapki rating mil gayi.','Is order ki rating pehle di ja chuki hai.');
        }}>
          <label>Hamari service kaisi thi?</label>
          <select value={rating} onChange={e=>setRating(Number(e.target.value))}>
            {[5,4,3,2,1].map(n=><option key={n} value={n}>{'⭐'.repeat(n)}</option>)}
          </select>
          <textarea maxLength="500" placeholder="Koi mashwara? (optional)" value={feedback} onChange={e=>setFeedback(e.target.value)}/>
          <button className="primary" disabled={busy}>Rating bhejein</button>
        </form>
      )}
      {note && <p className="notice">{note}</p>}
    </div>
  );
}

const read = key => {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
};
const write = (key,value) => { try { localStorage.setItem(key,JSON.stringify(value)); } catch {} };

export const rememberOrder = (code,mobile) => write('alhabib_orders',
  [{code,mobile,date:Date.now()},...read('alhabib_orders').filter(o=>o.code!==code)].slice(0,10));

export function OrderHistory({onOpen}) {
  const orders = read('alhabib_orders');
  if(!orders.length) return null;
  return (
    <div>
      <h3>Is phone se kiye gaye orders</h3>
      {orders.map(o=><div className="package-admin-row" key={o.code}>
        <span><b>{o.code}</b><small>{new Date(o.date).toLocaleDateString('en-GB')}</small></span>
        <button type="button" onClick={()=>onOpen(o)}>Dekhein</button>
      </div>)}
    </div>
  );
}

export function useFavourites() {
  const [ids,setIds] = useState(()=>read('alhabib_favourites'));
  const toggle = id => setIds(old=>{
    const next = old.includes(id) ? old.filter(x=>x!==id) : [...old,id];
    write('alhabib_favourites',next);
    return next;
  });
  return [ids,toggle];
}

export function riderLink(o) {
  const due = o.payment_status==='Paid' ? 'Paid (kuch nahi lena)'
    : o.order_type!=='normal' && !(Number(o.total)>0) ? 'Raqam store se confirm karein'
    : rs((Number(o.total)||0)+(Number(o.delivery_charges)||0));
  return 'https://wa.me/?text='+encodeURIComponent([
    'DELIVERY: '+(o.tracking_code||o.id),
    'Customer: '+o.customer_name+' - '+o.mobile,
    'Address: '+[o.house_number,o.street,o.area,o.delivery_address].filter(Boolean).join(', '),
    'Instructions: '+(o.delivery_instructions||'-'),
    'Wasool karna hai: '+due,
    '',
    ...(o.items||[]).map(i=>'- '+i.name+(i.description?' ('+i.description+')':'')+' x '+i.quantity)
  ].join('\n'));
}

// Banner slider: pehli slide store ka banner, phir har product ki slide.
export function BannerSlider({children, products, showPrice, onAdd}) {
  const slides = groupSizes(products.filter(p=>p.image_url && p.in_stock!==false)).map(sizes=>sizes[0]);
  const total = slides.length + 1;
  const [index,setIndex] = useState(0);
  const [paused,setPaused] = useState(false);
  const [touchX,setTouchX] = useState(null);
  const current = index % total;
  const move = step => setIndex((current+step+total)%total);

  useEffect(()=>{
    if(paused || total<2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(()=>move(1), current===0 ? 6000 : 3500);
    return ()=>window.clearTimeout(timer);
  },[current,paused,total]);

  const p = current>0 ? slides[current-1] : null;

  return (
    <div className="slider" aria-roledescription="carousel"
      onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
      onTouchStart={e=>{setPaused(true); setTouchX(e.touches[0].clientX);}}
      onTouchEnd={e=>{
        const distance = e.changedTouches[0].clientX - touchX;
        if(Math.abs(distance)>40) move(distance<0 ? 1 : -1);
        setPaused(false);
      }}>
      {!p ? children : (
        <section className="slide" key={p.id}>
          <div className="slide-copy">
            <span>HAMARE PRODUCTS</span>
            <h2>{p.name}</h2>
            {(p.brand_name || p.description) && <p>{[p.brand_name,p.description].filter(Boolean).join(' • ')}</p>}
            {showPrice && <strong>{rs(p.price)}</strong>}
            <button type="button" onClick={()=>onAdd(p.id)}>🛒 Cart mein daalein</button>
          </div>
          <img src={p.image_url} alt={p.name}/>
        </section>
      )}
      {total>1 && (
        <>
          <button type="button" className="slide-arrow prev" aria-label="Pichli slide" onClick={()=>move(-1)}>‹</button>
          <button type="button" className="slide-arrow next" aria-label="Agli slide" onClick={()=>move(1)}>›</button>
          <span className="slide-count">{current+1} / {total}</span>
        </>
      )}
    </div>
  );
}
