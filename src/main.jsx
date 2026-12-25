import React,{useState} from 'react';
import{createRoot}from'react-dom/client';
import'./style.css';

const products=[
['Atta','kg'],['Chawal','kg'],['Cheeni','kg'],
['Daal Chana','kg'],['Daal Masoor','kg'],['Cooking Oil','litre'],
['Safaid Channay','kg'],['Namak','packet'],['Chai Patti','gm'],
['Masalay','packet'],['Besan','kg']
];
const contacts=[
{name:'Muhammad Kamal',phone:'0335-2210996',wa:'923352210996'},
{name:'Muhammad Faizan',phone:'0310-2388308',wa:'923102388308'}
];
function App(){
const [qty,setQty]=useState({});
const [person,setPerson]=useState('0');
const [name,setName]=useState('');
const [mobile,setMobile]=useState('');
const [note,setNote]=useState('');
function send(){
const selected=products.map((p,i)=>({...p,q:Number(qty[i]||0)})).filter(p=>p.q>0);
if(!selected.length){alert('Kam az kam ek product select karein');return;}
let msg='AL HABIB RASHAN ORDER\nName: '+(name||'Customer')+'\nMobile: '+(mobile||'-')+'\n\n';
msg+=selected.map(p=>p[0]+' - '+p.q+' '+p[1]).join('\n');
msg+='\n\nNote: '+(note||'-');
window.open('https://wa.me/'+contacts[Number(person)].wa+'?text='+encodeURIComponent(msg),'_blank');
}
return <main className="wrap">
<header><div className="brand">AL HABIB</div><h3>Quality Rashan • Better Prices • More Savings</h3><p>Presented by IBRAHIM RICE TRADERS</p></header>
<h2>Apna Rashan Select Karein</h2><p>Products aur quantity choose karein. Rates aur total aapko show nahi honge.</p>
<section className="products">{products.map((p,i)=><div className="product" key={p[0]}><div><b>{p[0]}</b><small>{p[1]}</small></div><div className="qty"><button onClick={()=>setQty({...qty,[i]:Math.max(0,(qty[i]||0)-1)})}>−</button><input type="number" min="0" value={qty[i]||0} onChange={e=>setQty({...qty,[i]:Math.max(0,Number(e.target.value)||0)})}/><button onClick={()=>setQty({...qty,[i]:(qty[i]||0)+1})}>+</button></div></div>)}</section>
<section className="form"><h2>Order Details</h2>
<input placeholder="Aapka naam" value={name} onChange={e=>setName(e.target.value)}/>
<input placeholder="Mobile number" value={mobile} onChange={e=>setMobile(e.target.value)}/>
<textarea placeholder="Extra instruction (optional)" value={note} onChange={e=>setNote(e.target.value)}/>
<label>WhatsApp par order bhejein:</label>
<select value={person} onChange={e=>setPerson(e.target.value)}>{contacts.map((c,i)=><option value={i} key={c.wa}>{c.name} — {c.phone}</option>)}</select>
<button className="primary" onClick={send}>WhatsApp par Order Share Karein</button></section>
<footer>{contacts.map(c=><p key={c.wa}>{c.name}: {c.phone} · <a href={'https://wa.me/'+c.wa}>WhatsApp</a></p>)}<b>AL HABIB | Ibrahim Rice Traders</b></footer>
</main>
}
createRoot(document.getElementById('root')).render(<App/>);
