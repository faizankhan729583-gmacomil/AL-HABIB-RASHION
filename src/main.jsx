import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {supabase} from './supabase';
import './style.css';

const contacts = [
  {name:'Muhammad Kamal',phone:'0335-2210996',wa:'923352210996'},
  {name:'Muhammad Faizan',phone:'0310-2388308',wa:'923102388308'},
  {name:'Muhammad Sufiyan',phone:'0319-9267603',wa:'923199267603'}
];

const emptyProduct = {
  name:'', category_id:'', description:'', brand_name:'',
  image_url:'', price:0, is_active:true
};

function App() {
  const [session,setSession] = useState(null);
  const [admin,setAdmin] = useState(false);
  const [page,setPage] = useState('store');
  const [categories,setCategories] = useState([]);
  const [products,setProducts] = useState([]);
  const [orders,setOrders] = useState([]);
  const [packages,setPackages] = useState([]);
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
  const [searchTerm,setSearchTerm] = useState('');
  const [cartOpen,setCartOpen] = useState(false);
  const [customize,setCustomize] = useState(false);
  const [productForm,setProductForm] = useState(emptyProduct);
  const [packageName,setPackageName] = useState('');
  const [packageDescription,setPackageDescription] = useState('');
  const [packageItems,setPackageItems] = useState({});
  const [editingPackage,setEditingPackage] = useState(null);

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange(
      (_event,s)=>setSession(s)
    );
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{ loadStore(); },[]);

  useEffect(()=>{
    if(session) checkAdmin();
    else setAdmin(false);
  },[session]);

  async function loadStore() {
    const [c,p,r] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active',true).order('name'),
      supabase.from('public_products').select('*').order('name'),
      supabase.from('rashan_packages').select('*').eq('is_active',true).order('created_at')
    ]);
    if(c.error) setMessage(c.error.message);
    else setCategories(c.data||[]);
    if(p.error) setMessage(p.error.message);
    else setProducts(p.data||[]);
    if(r.error) setMessage(r.error.message);
    else setPackages(r.data||[]);
  }

  async function checkAdmin() {
    const {data,error} = await supabase.from('admin_users')
      .select('user_id').eq('user_id',session.user.id).maybeSingle();
    if(error || !data) {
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
    const {error} = await supabase.auth.signInWithPassword({email,password});
    if(error) { setMessage(error.message); return; }
    setMessage('Login successful');
  }

  async function logout() {
    await supabase.auth.signOut();
    setPage('store');
  }

  async function loadAdminData() {
    const [c,p,o,r] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('products').select('*').order('name'),
      supabase.from('orders').select('*').order('created_at',{ascending:false}),
      supabase.from('rashan_packages').select('*').order('created_at',{ascending:false})
    ]);
    const error = c.error || p.error || o.error || r.error;
    if(error) { setMessage(error.message); return; }
    setCategories(c.data||[]);
    setProducts(p.data||[]);
    setOrders(o.data||[]);
    setPackages(r.data||[]);
  }

  async function saveProduct(e) {
    e.preventDefault();
    const data = {
      ...productForm,
      category_id:productForm.category_id ? Number(productForm.category_id) : null,
      price:Number(productForm.price)||0,
      brand_name:productForm.brand_name.trim() || null
    };
    const result = editing
      ? await supabase.from('products').update(data).eq('id',editing)
      : await supabase.from('products').insert(data);
    if(result.error) { setMessage(result.error.message); return; }
    setMessage('Product saved successfully');
    setEditing(null);
    setProductForm(emptyProduct);
    await loadAdminData();
  }

  function editProduct(p) {
    setEditing(p.id);
    setProductForm({
      name:p.name||'', category_id:String(p.category_id||''),
      description:p.description||'', brand_name:p.brand_name||'',
      image_url:p.image_url||'', price:p.price||0,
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

  async function savePackage(e) {
    e.preventDefault();
    const items = Object.entries(packageItems)
      .filter(([,n])=>Number(n)>0)
      .map(([id,n])=>({product_id:Number(id),quantity:Number(n)}));
    if(!items.length) {
      setMessage('Package mein kam az kam ek product ki quantity dein.');
      return;
    }
    const data = {
      name:packageName.trim(),
      description:packageDescription.trim(),
      items,
      is_active:true
    };
    const result = editingPackage
      ? await supabase.from('rashan_packages').update(data).eq('id',editingPackage)
      : await supabase.from('rashan_packages').insert(data);
    if(result.error) { setMessage(result.error.message); return; }
    setMessage('Rashan package saved successfully');
    resetPackageForm();
    await loadAdminData();
  }

  function resetPackageForm() {
    setEditingPackage(null);
    setPackageName('');
    setPackageDescription('');
    setPackageItems({});
  }

  function editPackage(pkg) {
    setEditingPackage(pkg.id);
    setPackageName(pkg.name||'');
    setPackageDescription(pkg.description||'');
    const values = {};
    (pkg.items||[]).forEach(item=>{
      values[item.product_id] = item.quantity;
    });
    setPackageItems(values);
    window.scrollTo(0,0);
  }

  async function togglePackage(pkg) {
    const {error} = await supabase.from('rashan_packages')
      .update({is_active:!pkg.is_active}).eq('id',pkg.id);
    setMessage(error ? error.message : 'Package status updated');
    loadAdminData();
  }

  async function deletePackage(id) {
    if(!confirm('Delete this package?')) return;
    const {error} = await supabase.from('rashan_packages').delete().eq('id',id);
    setMessage(error ? error.message : 'Package deleted');
    loadAdminData();
  }

  async function updateOrder(id,status) {
    const {error} = await supabase.from('orders').update({status}).eq('id',id);
    setMessage(error ? error.message : 'Order updated');
    loadAdminData();
  }

  function changeQty(id,amount) {
    setQty(old=>({...old,[id]:Math.max(0,(Number(old[id])||0)+amount)}));
  }

  function addPackage(pkg) {
    const next = {...qty};
    (pkg.items||[]).forEach(item=>{
      next[item.product_id] = (Number(next[item.product_id])||0)+Number(item.quantity||0);
    });
    setQty(next);
    setMessage(pkg.name+' added to your cart');
    setCartOpen(true);
  }

  async function sendOrder() {
    const selected = products
      .map(p=>({...p,selectedQty:Number(qty[p.id])||0}))
      .filter(p=>p.selectedQty>0);
    if(!selected.length) { alert('Kam az kam ek product select karein'); return; }
    if(!name.trim() || !mobile.trim()) {
      alert('Naam aur mobile number enter karein'); return;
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
    if(error) { alert('Order save nahi hua: '+error.message); return; }

    let msg = 'AL HABIB STORE ORDER\nPresented by IBRAHIM RICE TRADERS\n\n';
    msg += 'Name: '+name+'\nMobile: '+mobile+'\n\n';
    msg += selected.map(p=>p.name+' - '+p.selectedQty+
      (cartMode==='normal'?' × Rs '+p.price:'')).join('\n');
    if(cartMode==='normal') msg+='\nTotal: Rs '+total;
    msg+='\n\nNote: '+(note||'-');
    window.open('https://wa.me/'+contacts[Number(person)].wa+
      '?text='+encodeURIComponent(msg),'_blank');
    alert('Order successfully saved!');
  }

  const visibleProducts = products.filter(p=>
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if(page==='login') return (
    <main className="wrap">
      <section className="form">
        <h2>AL HABIB STORE — Admin Login</h2>
        <form onSubmit={login}>
          <input type="email" placeholder="Admin Email" value={email}
            onChange={e=>setEmail(e.target.value)} required/>
          <input type="password" placeholder="Password" value={password}
            onChange={e=>setPassword(e.target.value)} required/>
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
        <div><div className="brand">AL HABIB STORE</div><h3>Admin Dashboard</h3></div>
        <button onClick={logout}>Logout</button>
      </header>

      <section className="form">
        <h2>{editing?'Edit Product':'Add New Product'}</h2>
        <form onSubmit={saveProduct}>
          <input placeholder="Product name" required value={productForm.name}
            onChange={e=>setProductForm({...productForm,name:e.target.value})}/>
          <select value={productForm.category_id}
            onChange={e=>setProductForm({...productForm,category_id:e.target.value})}>
            <option value="">Select category</option>
            {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input placeholder="Brand Name (optional)"
            value={productForm.brand_name}
            onChange={e=>setProductForm({...productForm,brand_name:e.target.value})}/>
          <input placeholder="Weight / Size / Details (optional)"
            value={productForm.description}
            onChange={e=>setProductForm({...productForm,description:e.target.value})}/>
          <input placeholder="Product image URL" value={productForm.image_url}
            onChange={e=>setProductForm({...productForm,image_url:e.target.value})}/>
          <label>Normal shopping price (Rs)</label>
          <input type="number" min="0" value={productForm.price}
            onChange={e=>setProductForm({...productForm,price:e.target.value})}/>
          <label><input type="checkbox" checked={productForm.is_active}
            onChange={e=>setProductForm({...productForm,is_active:e.target.checked})}/> Product active</label>
          <button className="primary">Save Product</button>
          {editing && <button type="button" onClick={()=>{
            setEditing(null);setProductForm(emptyProduct);
          }}>Cancel Edit</button>}
        </form>
      </section>

      <section className="form">
        <h2>Manage Rashan Packages</h2>
        <form onSubmit={savePackage}>
          <input placeholder="Package name (e.g. Family Rashan)" required
            value={packageName} onChange={e=>setPackageName(e.target.value)}/>
          <textarea placeholder="Package details (optional)"
            value={packageDescription}
            onChange={e=>setPackageDescription(e.target.value)}/>
          <h3>Products aur quantities select karein</h3>
          {products.map(p=>(
            <div className="package-admin-row" key={p.id}>
              <span>{p.name}</span>
              <input aria-label={p.name+' quantity'} type="number" min="0"
                placeholder="Qty" value={packageItems[p.id]||''}
                onChange={e=>setPackageItems(old=>({...old,[p.id]:e.target.value}))}/>
            </div>
          ))}
          <button className="primary">{editingPackage?'Update Package':'Create Package'}</button>
          {editingPackage && <button type="button" onClick={resetPackageForm}>Cancel Edit</button>}
        </form>
        <h3>Saved Packages ({packages.length})</h3>
        {packages.map(pkg=>(
          <div className="product" key={pkg.id}>
            <b>{pkg.name}</b>
            <small>{pkg.description}</small>
            <small>{(pkg.items||[]).map(item=>{
              const p=products.find(x=>Number(x.id)===Number(item.product_id));
              return (p?.name||'Product')+' × '+item.quantity;
            }).join(' • ')}</small>
            <div className="admin-actions">
              <button onClick={()=>editPackage(pkg)}>Edit</button>
              <button onClick={()=>togglePackage(pkg)}>{pkg.is_active?'Turn OFF':'Turn ON'}</button>
              <button onClick={()=>deletePackage(pkg.id)}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      <section className="form">
        <h2>Manage Categories</h2>
        <form onSubmit={addCategory}>
          <input placeholder="New category name" value={newCategory}
            onChange={e=>setNewCategory(e.target.value)}/>
          <button className="primary">Add Category</button>
        </form>
        {categories.map(c=><div className="product" key={c.id}>
          <b>{c.name}</b>
          <button onClick={()=>toggleCategory(c)}>{c.is_active?'Turn OFF':'Turn ON'}</button>
        </div>)}
      </section>

      <section className="form">
        <h2>All Products ({products.length})</h2>
        {products.map(p=><div className="product" key={p.id}>
          <div><b>{p.name}</b><small>{p.brand_name||''} · {p.description||''} · Rs {p.price}</small></div>
          <div className="admin-actions">
            <button onClick={()=>editProduct(p)}>Edit</button>
            <button onClick={()=>deleteProduct(p.id)}>Delete</button>
          </div>
        </div>)}
      </section>

      <section className="form">
        <h2>Customer Orders ({orders.length})</h2>
        {orders.map(o=><div className="product" key={o.id}>
          <b>{o.customer_name} — {o.mobile}</b>
          <small>{o.order_type} · {o.status}</small>
          <small>{JSON.stringify(o.items)}</small>
          <small>Total: Rs {o.total}</small>
          <select value={o.status||'Pending'} onChange={e=>updateOrder(o.id,e.target.value)}>
            <option>Pending</option><option>Confirmed</option>
            <option>Completed</option><option>Cancelled</option>
          </select>
        </div>)}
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
        <button onClick={()=>setCartOpen(true)}>🛒 Cart ({Object.values(qty).reduce((a,b)=>a+(Number(b)||0),0)})</button>
      </header>

      <section className="intro">
        <h1>Welcome to AL HABIB STORE</h1>
        <p>Your everyday shopping, made simple.</p>
        <input className="search" placeholder="🔍 Search products..."
          value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/>
      </section>

      {!cartOpen && (
        <section className="mode-choices">
          <button className={cartMode==='rashan'?'mode-active':''}
            onClick={()=>{setCartMode('rashan');setCustomize(false);}}>
            🌾 Rashan Package
          </button>
          <button className={cartMode==='normal'?'mode-active':''}
            onClick={()=>{setCartMode('normal');setCustomize(false);}}>
            🛍️ Normal Shopping
          </button>
        </section>
      )}

      {cartOpen ? (
        <section className="form">
          <button onClick={()=>setCartOpen(false)}>← Back to Shopping</button>
          <h2>🛒 Your Shopping Cart</h2>
          {products.filter(p=>(Number(qty[p.id])||0)>0).map(p=>(
            <div className="cart-row" key={p.id}>
              <b>{p.name}</b>
              <div className="qty">
                <button onClick={()=>changeQty(p.id,-1)}>−</button>
                <strong>{qty[p.id]}</strong>
                <button onClick={()=>changeQty(p.id,1)}>+</button>
              </div>
              {cartMode==='normal' && <strong>Rs {(Number(p.price)||0)*(Number(qty[p.id])||0)}</strong>}
            </div>
          ))}
          {cartMode==='normal' && <h3>Total: Rs {products.reduce((sum,p)=>sum+(Number(p.price)||0)*(Number(qty[p.id])||0),0)}</h3>}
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
      ) : cartMode==='rashan' && !customize ? (
        <>
          <div className="section-heading">
            <h2>Choose Your Rashan Package</h2>
            <p>Select a ready package or make your own list.</p>
          </div>
          <section className="package-grid">
            {packages.map(pkg=>(
              <article className="package-card" key={pkg.id}>
                <div className="package-icon">🌾</div>
                <h3>{pkg.name}</h3>
                {pkg.description && <p>{pkg.description}</p>}
                <ul>{(pkg.items||[]).map((item,i)=>{
                  const product=products.find(p=>Number(p.id)===Number(item.product_id));
                  return <li key={i}>{product?.name||'Product'} × {item.quantity}</li>;
                })}</ul>
                <button className="primary" onClick={()=>addPackage(pkg)}>Select Package</button>
              </article>
            ))}
            {!packages.length && <p>Abhi packages available nahi hain. Admin panel se packages add kiye ja sakte hain.</p>}
            <article className="package-card customize-card">
              <div className="package-icon">🧺</div>
              <h3>Customize My Rashan</h3>
              <p>Apni zaroorat ke mutabiq products aur quantities select karein.</p>
              <button className="primary" onClick={()=>setCustomize(true)}>Customize My Rashan</button>
            </article>
          </section>
        </>
      ) : (
        <>
          <div className="section-heading">
            <button onClick={()=>{
              if(cartMode==='rashan') setCustomize(false);
              else setCartMode('rashan');
            }}>← Back</button>
            <h2>{cartMode==='rashan'?'Customize Your Rashan':'Shop Products'}</h2>
          </div>
          <section className="products">
            {visibleProducts.map(p=>(
              <article className="product product-card" key={p.id}>
                {p.image_url
                  ? <img src={p.image_url} alt={p.name}/>
                  : <div className="no-image">🛍️</div>}
                <b>{p.name}</b>
                {p.brand_name && <small className="brand-name">{p.brand_name}</small>}
                {cartMode==='normal' && <strong>Rs {Number(p.price||0).toLocaleString()}</strong>}
                <div className="qty">
                  <button onClick={()=>changeQty(p.id,-1)}>−</button>
                  <strong>{qty[p.id]||0}</strong>
                  <button onClick={()=>changeQty(p.id,1)}>+</button>
                </div>
              </article>
            ))}
            {!visibleProducts.length && <p>No products found.</p>}
          </section>
          <button className="primary sticky-cart" onClick={()=>setCartOpen(true)}>
            View Cart ({Object.values(qty).reduce((a,b)=>a+(Number(b)||0),0)} items)
          </button>
        </>
      )}

      <footer>
        {contacts.map(c=><p key={c.wa}>{c.name}: {c.phone}</p>)}
        <b>AL HABIB STORE | Ibrahim Rice Traders</b>
        <p><button className="admin-link" onClick={()=>setPage('login')}>Admin Login</button></p>
      </footer>
      {message && <p className="notice">{message}</p>}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
