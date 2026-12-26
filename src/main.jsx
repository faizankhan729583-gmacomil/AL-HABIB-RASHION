import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {supabase} from './supabase';
import './style.css';

const contacts = [
  {name:'Muhammad Kamal',phone:'0335-2210996',wa:'923352210996'},
  {name:'Muhammad Faizan',phone:'0310-2388308',wa:'923102388308'},
  {name:'Muhammad Sufiyan',phone:'0319-9267603',wa:'923199267603'}
];

function App() {
  const [session,setSession] = useState(null);
  const [admin,setAdmin] = useState(false);
  const [page,setPage] = useState('store');
  const [categories,setCategories] = useState([]);
  const [products,setProducts] = useState([]);
  const [orders,setOrders] = useState([]);
  const [qty,setQty] = useState({});
  const [cartMode,setCartMode] = useState('rashan');
  const [person,setPerson] = useState('0');
  const [name,setName] = useState('');
  const [mobile,setMobile] = useState('');
  const [note,setNote] = useState('');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [message,setMessage] = useState('');
  const [editing,setEditing] = useState(null);
  const [newCategory,setNewCategory] = useState('');
  const [selectedCategory,setSelectedCategory] = useState(null);
const [selectedProduct,setSelectedProduct] = useState(null);
const [searchTerm,setSearchTerm] = useState('');
const [cartOpen,setCartOpen] = useState(false);
const [form,setForm] = useState({
    name:'',category_id:'',description:'',
    image_url:'',price:0,is_active:true
  });

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>{
      setSession(data.session);
    });
    const {data:{subscription}} = supabase.auth.onAuthStateChange(
      (_event,s)=>setSession(s)
    );
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    loadStore();
  },[]);

  useEffect(()=>{
    if(session) checkAdmin();
    else setAdmin(false);
  },[session]);

  async function loadStore() {
    const [c,p] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active',true).order('name'),
      supabase.from('public_products').select('*').order('name')
    ]);
    if(c.error) setMessage(c.error.message);
    else setCategories(c.data||[]);
    if(p.error) setMessage(p.error.message);
    else setProducts(p.data||[]);
  }

  async function checkAdmin() {
    const {data,error} = await supabase
      .from('admin_users').select('user_id')
      .eq('user_id',session.user.id).maybeSingle();
    if (error || !data) {
      setAdmin(false);
      setMessage(error ? error.message : 'Admin permission not found');
      return;
    }
    setAdmin(true);
    setPage('admin');
    await loadAdminData();
  }

  async function login(e) {
    e.preventDefault();
    const {error} = await supabase.auth.signInWithPassword({
      email,password
    });
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage('Login successful');
    setPage('admin');
  }

  async function logout() {
    await supabase.auth.signOut();
    setPage('store');
  }

  async function loadAdminData() {
    const [c,p,o] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('products').select('*').order('name'),
      supabase.from('orders').select('*').order('created_at',{ascending:false})
    ]);
    if(c.error || p.error || o.error) {
      setMessage(c.error?.message||p.error?.message||o.error?.message);
      return;
    }
    setCategories(c.data||[]);
    setProducts(p.data||[]);
    setOrders(o.data||[]);
  }

  async function saveProduct(e) {
    e.preventDefault();
    const data = {
      ...form,
      category_id:form.category_id ? Number(form.category_id) : null,
      price:Number(form.price)||0
    };
    const result = editing
      ? await supabase.from('products').update(data).eq('id',editing)
      : await supabase.from('products').insert(data);

    if(result.error) {
      setMessage(result.error.message);
      return;
    }
    setMessage('Product saved successfully');
    setEditing(null);
    setForm({
      name:'',category_id:'',description:'',
      image_url:'',price:0,is_active:true
    });
    await loadAdminData();
  }

  function editProduct(p) {
    setEditing(p.id);
    setForm({
      name:p.name,
      category_id:String(p.category_id||''),
      description:p.description||'',
      image_url:p.image_url||'',
      price:p.price||0,
      is_active:p.is_active
    });
    window.scrollTo(0,0);
  }

  async function deleteProduct(id) {
    if(!confirm('Delete this product?')) return;
    const {error} = await supabase.from('products').delete().eq('id',id);
    setMessage(error ? error.message : 'Product deleted');
    loadAdminData();
  }

  async function addCategory(e) {
    e.preventDefault();
    if(!newCategory.trim()) return;
    const {error} = await supabase.from('categories').insert({
      name:newCategory.trim(),is_active:true
    });
    setMessage(error ? error.message : 'Category added');
    setNewCategory('');
    loadAdminData();
  }

  async function toggleCategory(c) {
    const {error} = await supabase.from('categories')
      .update({is_active:!c.is_active}).eq('id',c.id);
    setMessage(error ? error.message : 'Category updated');
    loadAdminData();
  }

  async function updateOrder(id,status) {
    const {error} = await supabase.from('orders')
      .update({status}).eq('id',id);
    setMessage(error ? error.message : 'Order updated');
    loadAdminData();
  }

  async function sendOrder() {
    const selected = products
      .map(p=>({...p,selectedQty:Number(qty[p.id])||0}))
      .filter(p=>p.selectedQty>0);

    if(!selected.length) {
      alert('Kam az kam ek product select karein');
      return;
    }
    if(!name.trim() || !mobile.trim()) {
      alert('Naam aur mobile number enter karein');
      return;
    }

    const items = selected.map(p=>({
      product_id:p.id,
      name:p.name,
      quantity:p.selectedQty,
      price:cartMode==='normal' ? Number(p.price)||0 : null
    }));

    const total = cartMode==='normal'
      ? selected.reduce((sum,p)=>sum+(Number(p.price)||0)*p.selectedQty,0)
      : 0;

    const order = {
      customer_name:name,
      mobile,
      order_type:cartMode,
      items,
      total,
      delivery_charges:0
    };

    const {error} = await supabase.from('orders').insert(order);
    if(error) {
      alert('Order save nahi hua: '+error.message);
      return;
    }

    let msg = 'AL HABIB STORE ORDER\nPresented by IBRAHIM RICE TRADERS\n\n';
    msg += 'Name: '+name+'\nMobile: '+mobile+'\n\n';
    msg += selected.map(p=>
      p.name+' - '+qty[p.id]+
      (cartMode==='normal'
        ? ' × Rs '+p.price
        : '')
    ).join('\n');
    if(cartMode==='normal') msg+='\nTotal: Rs '+total;
    msg+='\n\nNote: '+(note||'-');

    window.open(
      'https://wa.me/'+contacts[Number(person)].wa+
      '?text='+encodeURIComponent(msg),
      '_blank'
    );
    alert('Order successfully saved!');
  }

  if(page==='login') return (
    <main className="wrap">
      <section className="form">
        <h2>AL HABIB STORE — Admin Login</h2>
        <form onSubmit={login}>
          <input type="email" placeholder="Admin Email"
            value={email} onChange={e=>setEmail(e.target.value)} required/>
          <input type="password" placeholder="Password"
            value={password} onChange={e=>setPassword(e.target.value)} required/>
          <button className="primary">Login</button>
        </form>
        <button onClick={()=>setPage('store')}>Back to Store</button>
        {message && <p>{message}</p>}
      </section>
    </main>
  );

  if(page==='admin' && admin) return (
    <main className="wrap">
      <header>
        <div className="brand">AL HABIB STORE</div>
        <h3>Admin Dashboard</h3>
        <button onClick={logout}>Logout</button>
      </header>

      <section className="form">
        <h2>{editing?'Edit Product':'Add New Product'}</h2>
        <form onSubmit={saveProduct}>
          <input placeholder="Product name" required
            value={form.name}
            onChange={e=>setForm({...form,name:e.target.value})}/>

          <select value={form.category_id}
            onChange={e=>setForm({...form,category_id:e.target.value})}>
            <option value="">Select category</option>
            {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>

          <input placeholder="Brand / Weight / Size"
            value={form.description}
            onChange={e=>setForm({...form,description:e.target.value})}/>

          <input placeholder="Product image URL"
            value={form.image_url}
            onChange={e=>setForm({...form,image_url:e.target.value})}/>

          <label>Normal shopping price (Rs)</label>
          <input type="number" min="0" value={form.price}
            onChange={e=>setForm({...form,price:e.target.value})}/>

          <label>
            <input type="checkbox" checked={form.is_active}
              onChange={e=>setForm({...form,is_active:e.target.checked})}/>
            Product active
          </label>

          <button className="primary">Save Product</button>
          {editing && <button type="button" onClick={()=>{
            setEditing(null);
            setForm({name:'',category_id:'',description:'',image_url:'',price:0,is_active:true});
          }}>Cancel Edit</button>}
        </form>
      </section>

      <section className="form">
        <h2>Manage Categories</h2>
        <form onSubmit={addCategory}>
          <input placeholder="New category name"
            value={newCategory} onChange={e=>setNewCategory(e.target.value)}/>
          <button className="primary">Add Category</button>
        </form>
        {categories.map(c=>(
          <div className="product" key={c.id}>
            <b>{c.name}</b>
            <button onClick={()=>toggleCategory(c)}>
              {c.is_active?'Turn OFF':'Turn ON'}
            </button>
          </div>
        ))}
      </section>

      <section className="form">
        <h2>All Products ({products.length})</h2>
        {products.map(p=>(
          <div className="product" key={p.id}>
            <div>
              <b>{p.name}</b>
              <small>{p.description} · Rs {p.price}</small>
            </div>
            <button onClick={()=>editProduct(p)}>Edit</button>
            <button onClick={()=>deleteProduct(p.id)}>Delete</button>
          </div>
        ))}
      </section>

      <section className="form">
        <h2>Customer Orders ({orders.length})</h2>
        {orders.map(o=>(
          <div className="product" key={o.id}>
            <b>{o.customer_name} — {o.mobile}</b>
            <small>{o.order_type} · {o.status}</small>
            <small>{JSON.stringify(o.items)}</small>
            <small>Total: Rs {o.total}</small>
            <select value={o.status}
              onChange={e=>updateOrder(o.id,e.target.value)}>
              <option>Pending</option>
              <option>Confirmed</option>
              <option>Completed</option>
              <option>Cancelled</option>
            </select>
          </div>
        ))}
      </section>
      <button onClick={()=>setPage('store')}>View Store</button>
      {message && <p>{message}</p>}
    </main>
  );

  if(page==='admin' && !admin) return (
    <main className="wrap">
      <h2>Admin permission required</h2>
      <p>{session?'Your account is not registered as admin.':'Please login first.'}</p>
      <button onClick={()=>setPage('login')}>Admin Login</button>
      <button onClick={()=>setPage('store')}>Back to Store</button>
    </main>
  );

  return (
    <main className="wrap">
      <header>
        <div>
          <div className="brand">AL HABIB STORE</div>
          <h3>Everything You Need, All in One Place</h3>
          <p>Presented by IBRAHIM RICE TRADERS</p>
        </div>
        <div className="head-actions">
          <button onClick={()=>{setCartOpen(true);setSelectedProduct(null);}}>🛒 Cart ({Object.values(qty).reduce((a,b)=>a+(Number(b)||0),0)})</button>
          <button onClick={()=>setPage('login')}>Admin</button>
        </div>
      </header>

      <section className="intro">
        <h1>Welcome to AL HABIB STORE</h1>
        <p>Your everyday shopping, made simple.</p>
        <input className="search" placeholder="🔍 Search products..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/>
      </section>

      <section className="form">
        <h2>Choose Shopping Mode</h2>
        <select value={cartMode} onChange={e=>setCartMode(e.target.value)}>
          <option value="rashan">Rashan Package — Rates Hidden</option>
          <option value="normal">Normal Shopping — Prices Visible</option>
        </select>
      </section>

      {cartOpen ? (
        <section className="form">
          <button onClick={()=>setCartOpen(false)}>← Continue Shopping</button>
          <h2>🛒 Your Shopping Cart</h2>
          {products.filter(p=>(Number(qty[p.id])||0)>0).map(p=>(
            <div className="cart-row" key={p.id}>
              <b>{p.name}</b>
              <div className="qty">
                <button onClick={()=>setQty(old=>({...old,[p.id]:Math.max(0,(Number(old[p.id])||0)-1)}))}>−</button>
                <span>{qty[p.id]}</span>
                <button onClick={()=>setQty(old=>({...old,[p.id]:(Number(old[p.id])||0)+1}))}>+</button>
              </div>
              {cartMode==='normal' && <strong>Rs {(Number(p.price)||0)*(Number(qty[p.id])||0)}</strong>}
            </div>
          ))}
          <h3>Order Details</h3>
          <input placeholder="Aapka naam" value={name} onChange={e=>setName(e.target.value)}/>
          <input placeholder="Mobile number" value={mobile} onChange={e=>setMobile(e.target.value)}/>
          <textarea placeholder="Extra instruction (optional)" value={note} onChange={e=>setNote(e.target.value)}/>
          <label>WhatsApp contact:</label>
          <select value={person} onChange={e=>setPerson(e.target.value)}>
            {contacts.map((c,i)=><option key={c.wa} value={i}>{c.name} — {c.phone}</option>)}
          </select>
          <button className="primary" onClick={sendOrder}>Confirm & Share Order on WhatsApp</button>
        </section>
      ) : selectedProduct ? (
        <section className="form detail">
          <button onClick={()=>setSelectedProduct(null)}>← Back to Products</button>
          {selectedProduct.image_url && <img src={selectedProduct.image_url} alt={selectedProduct.name}/>}
          <h1>{selectedProduct.name}</h1>
          <p>{selectedProduct.description}</p>
          {cartMode==='normal' && <h2>Rs {Number(selectedProduct.price||0).toLocaleString()}</h2>}
          <h3>Select Quantity</h3>
          <div className="qty">
            <button onClick={()=>setQty(old=>({...old,[selectedProduct.id]:Math.max(0,(Number(old[selectedProduct.id])||0)-1)}))}>−</button>
            <strong>{qty[selectedProduct.id]||0}</strong>
            <button onClick={()=>setQty(old=>({...old,[selectedProduct.id]:(Number(old[selectedProduct.id])||0)+1}))}>+</button>
          </div>
          <button className="primary" onClick={()=>{setSelectedProduct(null);setCartOpen(true);}}>Add to Cart / View Cart</button>
        </section>
      ) : selectedCategory ? (
        <>
          <button onClick={()=>setSelectedCategory(null)}>← All Categories</button>
          <h2>{selectedCategory.name}</h2>
          <section className="products">
            {products.filter(p=>String(p.category_id)===String(selectedCategory.id)&&p.name.toLowerCase().includes(searchTerm.toLowerCase())).map(p=>(
              <div className="product" key={p.id} onClick={()=>setSelectedProduct(p)}>
                {p.image_url ? <img src={p.image_url} alt={p.name}/> : <div className="no-image">🛍️</div>}
                <b>{p.name}</b><small>{p.description}</small>
                {cartMode==='normal' && <strong>Rs {Number(p.price||0).toLocaleString()}</strong>}
                <button className="primary">View Product</button>
              </div>
            ))}
          </section>
        </>
      ) : (
        <>
          <h2>Shop by Category</h2>
          <section className="category-grid">
            {categories.map((c,i)=>(
              <button className="category-card" key={c.id} onClick={()=>setSelectedCategory(c)}>
                <span>{['🛒','🌾','👗','💍','👟','🧴','🧹','📱','🏠','🧸'][i%10]}</span>
                <b>{c.name}</b>
                <small>Explore Collection →</small>
              </button>
            ))}
          </section>
          <h2>Featured Products</h2>
          <section className="products">
            {products.filter(p=>p.name.toLowerCase().includes(searchTerm.toLowerCase())).map(p=>(
              <div className="product" key={p.id} onClick={()=>setSelectedProduct(p)}>
                {p.image_url ? <img src={p.image_url} alt={p.name}/> : <div className="no-image">🛍️</div>}
                <b>{p.name}</b><small>{p.description}</small>
                {cartMode==='normal' && <strong>Rs {Number(p.price||0).toLocaleString()}</strong>}
                <button className="primary">View Product</button>
              </div>
            ))}
          </section>
        </>
      )}

      <footer>
        {contacts.map(c=><p key={c.wa}>{c.name}: {c.phone}</p>)}
        <b>AL HABIB STORE | Ibrahim Rice Traders</b>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
