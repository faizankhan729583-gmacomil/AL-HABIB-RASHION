import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const products = [
  {name:'Atta', unit:'kg', qty:5},
  {name:'Chawal', unit:'kg', qty:2},
  {name:'Cheeni', unit:'kg', qty:2},
  {name:'Daal Chana', unit:'kg', qty:1},
  {name:'Daal Masoor', unit:'kg', qty:1},
  {name:'Cooking Oil', unit:'litre', qty:2},
  {name:'Safaid Channay', unit:'kg', qty:1},
  {name:'Namak', unit:'packet', qty:1},
  {name:'Chai Patti', unit:'gm', qty:150},
  {name:'Masalay', unit:'packet', qty:2},
  {name:'Besan', unit:'kg', qty:2}
];

const contacts = [
  {name:'Muhammad Kamal', phone:'0335-2210996', wa:'923352210996'},
  {name:'Muhammad Faizan', phone:'0310-2388308', wa:'923102388308'}
];

function App() {
  const [qty,setQty] = useState(
    Object.fromEntries(products.map((p,i)=>[i,p.qty]))
  );
  const [person,setPerson] = useState('0');
  const [name,setName] = useState('');
  const [mobile,setMobile] = useState('');
  const [note,setNote] = useState('');

  function changeQty(i,value) {
    setQty(old=>({...old,[i]:Math.max(0,Number(value)||0)}));
  }

  function send() {
    const selected = products
      .map((p,i)=>({...p,selectedQty:qty[i]||0}))
      .filter(p=>p.selectedQty>0);

    if(!selected.length) {
      alert('Kam az kam ek product select karein');
      return;
    }

    let msg = 'AL HABIB RASHAN ORDER\n';
    msg += 'Presented by IBRAHIM RICE TRADERS\n\n';
    msg += 'Name: '+(name||'Customer')+'\n';
    msg += 'Mobile: '+(mobile||'-')+'\n\n';
    msg += selected.map(p=>p.name+' - '+p.selectedQty+' '+p.unit).join('\n');
    msg += '\n\nNote: '+(note||'-');

    window.open(
      'https://wa.me/'+contacts[Number(person)].wa+'?text='+encodeURIComponent(msg),
      '_blank'
    );
  }

  return (
    <main className="wrap">
      <header>
        <div className="brand">AL HABIB</div>
        <h3>Quality Rashan • Better Prices • More Savings</h3>
        <p>Presented by IBRAHIM RICE TRADERS</p>
      </header>

      <section className="intro">
        <h1>Apna Rashan Select Karein</h1>
        <p>Apni zaroorat ke mutabiq products aur quantity choose karein. Rates aur total customer ko show nahi honge.</p>
      </section>

      <section className="products">
        {products.map((p,i)=>(
          <div className="product" key={p.name}>
            <div>
              <b>{p.name}</b>
              <small>Unit: {p.unit}</small>
            </div>
            <div className="qty">
              <button onClick={()=>changeQty(i,(qty[i]||0)-1)}>−</button>
              <input
                type="number"
                min="0"
                value={qty[i]||0}
                onChange={e=>changeQty(i,e.target.value)}
              />
              <button onClick={()=>changeQty(i,(qty[i]||0)+1)}>+</button>
            </div>
          </div>
        ))}
      </section>

      <section className="form">
        <h2>Order Details</h2>
        <input placeholder="Aapka naam" value={name} onChange={e=>setName(e.target.value)}/>
        <input placeholder="Mobile number" value={mobile} onChange={e=>setMobile(e.target.value)}/>
        <textarea placeholder="Extra instruction (optional)" value={note} onChange={e=>setNote(e.target.value)}/>
        <label>WhatsApp par order bhejein:</label>
        <select value={person} onChange={e=>setPerson(e.target.value)}>
          {contacts.map((c,i)=>(
            <option value={i} key={c.wa}>{c.name} — {c.phone}</option>
          ))}
        </select>
        <button className="primary" onClick={send}>WhatsApp par Order Share Karein</button>
      </section>

      <footer>
        {contacts.map(c=>(
          <p key={c.wa}>{c.name}: {c.phone} · <a href={'https://wa.me/'+c.wa}>WhatsApp</a></p>
        ))}
        <b>AL HABIB | Ibrahim Rice Traders</b>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
