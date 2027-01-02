import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {supabase} from './supabase';
import NotifyButton from './NotifyButton';
import {ProductCard, groupSizes, PromoAdmin, SalesReport, InstallButton, BannerSlider,
  OrderActions, OrderHistory, rememberOrder, useFavourites, riderLink} from './Extras';
import './style.css';

const contacts = [
  {name:'Muhammad Faizan',phone:'0310-2388308',wa:'923102388308'},
  {name:'Muhammad Kamal',phone:'0335-2210996',wa:'923352210996'}
];

const emptyProduct = {
  name:'', category_id:'', description:'', brand_name:'',
  image_url:'', price:0, is_active:true
};

const DELIVERY_SLABS = [
  {max:3, charge:150},
  {max:5, charge:230},
  {max:7, charge:320},
  {max:10, charge:450}
];

// Grocery items ko naam se sahi group mein rakhta hai. Admin ki di hui
// khaas category hamesha pehle maani jati hai.
const PRODUCT_GROUPS = [
  {name:'Aata & Besan', icon:'🌾', match:/\b(atta|aata|flour|maida|besan|beson|suji|sooji|dalia)\b/i},
  {name:'Daal & Chanay', icon:'🫘', match:/\b(daal|dal|chana|chanay|channa|channay|lobia|rajma)\b/i},
  {name:'Chawal (Rice)', icon:'🍚', match:/\b(rice|chawal|basmati|sella|kainat)\b/i},
  {name:'Cheeni, Gur & Shakar', icon:'🍬', match:/\b(cheeni|chini|sugar|gur|shakar)\b/i},
  {name:'Ghee & Cooking Oil', icon:'🫙', match:/\b(ghee|oil|banaspati)\b/i},
  {name:'Chai & Doodh', icon:'☕', match:/\b(chai|tea|milk|doodh)\b/i},
  {name:'Sharbat & Drinks', icon:'🥤', match:/\b(sharbat|rooh|roh|juice|drink)\b/i},
  {name:'Masala & Namak', icon:'🌶️', match:/\b(masala|masalay|namak|salt|mirch|haldi|dhania|zeera)\b/i}
];
const GENERIC_CATEGORY = /^(food & rashan|grocery|groceries|rashan|ration|kiryana|general|other)( items?)?$/i;

function groupProducts(list, categories) {
  const groups = new Map();
  list.forEach(product=>{
    const category = categories.find(c=>Number(c.id)===Number(product.category_id))?.name?.trim();
    let name = category;
    if(!category || GENERIC_CATEGORY.test(category)) {
      const found = /hair|soap|shampoo/i.test(product.name) ? null
        : PRODUCT_GROUPS.find(g=>g.match.test(product.name));
      name = found?.name || category || 'Other Items';
    }
    if(!groups.has(name)) groups.set(name,[]);
    groups.get(name).push(product);
  });
  const order = name=>{
    const i = PRODUCT_GROUPS.findIndex(g=>g.name===name);
    return i>=0 ? i : name==='Other Items' ? 999 : 100;
  };
  return Array.from(groups,([name,items])=>({
    name, items, icon:PRODUCT_GROUPS.find(g=>g.name===name)?.icon || '🛍️'
  })).sort((a,b)=>order(a.name)-order(b.name) || a.name.localeCompare(b.name));
}

function calculateDeliveryCharge(distance) {
  const km = Number(distance);
  if(!Number.isFinite(km) || km <= 0 || km > 10) return null;
  return DELIVERY_SLABS.find(slab=>km <= slab.max)?.charge ?? null;
}


function escapeBillText(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
}

function printOrderBill(order) {
  if (!order) return;

  const win = window.open('', '_blank');
  if (!win) {
    alert('Please allow pop-ups to print or save your bill.');
    return;
  }

  const normal = order.order_type === 'normal';
  const items = Array.isArray(order.items) ? order.items : [];
  const subtotal = Number(order.total) || 0;
  const delivery = Number(order.delivery_charges) || 0;
  const discount = Number(order.delivery_adjustment_amount) || 0;
  const money = n => 'Rs ' + Number(n || 0).toLocaleString('en-PK');

  const rows = items.map(item => {
    const qty = Number(item.quantity) || 0;
    const price = item.price == null ? null : Number(item.price) || 0;
    return `<tr>
      <td>${escapeBillText(item.name)}</td>
      <td>${qty}</td>
      ${normal ? `<td>${price === null ? '-' : money(price)}</td>
      <td>${price === null ? '-' : money(price * qty)}</td>` : ''}
    </tr>`;
  }).join('');

  const finalAmount = subtotal + delivery;
  const address = [
    order.house_number, order.street, order.area, order.delivery_address
  ].filter(Boolean).join(', ');

  win.document.write(`<!doctype html>
  <html><head><meta charset="utf-8">
  <title>AL HABIB STORE - Bill</title>
  <style>
    body{font-family:Arial,sans-serif;color:#18352d;margin:30px auto;max-width:780px;padding:20px}
    header{text-align:center;border-bottom:3px solid #e99b20;padding-bottom:15px}
    .bill-brand-header{background:#fff8e6;border-radius:16px;padding:18px;border-top:7px solid #f47720}
    .bill-brand-logo{width:112px;height:112px;object-fit:contain;display:block;margin:0 auto 8px}
    .bill-brand-header h1{color:#075b42;margin:4px 0}
    h1{color:#075b48;margin-bottom:5px}
    .muted{color:#65756e;font-size:13px}
    .details{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:22px 0}
    table{width:100%;border-collapse:collapse;margin:18px 0}
    th,td{border:1px solid #ddd;padding:10px;text-align:left}
    th{background:#edf5f0;color:#075b48}
    .totals{margin-left:auto;max-width:320px}
    .totals p{display:flex;justify-content:space-between}
    .final{font-size:20px;font-weight:bold;border-top:2px solid #075b48;padding-top:12px}
    .footer{text-align:center;margin-top:35px;border-top:1px solid #ddd;padding-top:15px}
    .print-btn{background:#075b48;color:white;border:0;padding:12px 22px;border-radius:8px;cursor:pointer}
    @media print{body{margin:0 auto;padding:10px}.print-btn{display:none}}
    @media(max-width:550px){.details{grid-template-columns:1fr}}
  </style></head><body>
  <header class="bill-brand-header">
    <img src="${window.location.origin}/al-habib-logo.png" alt="AL HABIB STORE logo" class="bill-brand-logo">
    <h1>AL HABIB STORE</h1>
    <b>Everything You Need, All in One Place</b>
    <p class="muted">Presented by IBRAHIM RICE TRADERS</p>
    <h2>ORDER BILL / RECEIPT</h2>
  </header>
  <div class="details">
    <div><b>Tracking ID:</b> ${escapeBillText(order.tracking_code || '-')}</div>
    <div><b>Date:</b> ${escapeBillText(order.created_at ? new Date(order.created_at).toLocaleString() : '-')}</div>
    <div><b>Customer:</b> ${escapeBillText(order.customer_name || '-')}</div>
    <div><b>Mobile:</b> ${escapeBillText(order.mobile || '-')}</div>
    <div><b>Order Status:</b> ${escapeBillText(order.status || 'Pending')}</div>
    <div><b>Payment:</b> ${escapeBillText(order.payment_method || 'Cash on Delivery')} — ${escapeBillText(order.payment_status || 'Pending')}</div>
  </div>
  <p><b>Delivery Address:</b> ${escapeBillText(address || '-')}</p>
  <table><thead><tr><th>Product</th><th>Qty</th>
  ${normal ? '<th>Rate</th><th>Subtotal</th>' : ''}
  </tr></thead><tbody>${rows}</tbody></table>
  <div class="totals">
    ${normal || subtotal>0 ? `<p><span>Products Total</span><b>${money(subtotal)}</b></p>` :
      '<p><span>Rashan Amount</span><b>Store confirmation required</b></p>'}
    <p><span>Delivery Charges</span><b>${money(delivery)}</b></p>
    ${discount > 0 ? `<p><span>Delivery Discount</span><b>${money(discount)}</b></p>` : ''}
    ${normal || subtotal>0 ? `<p class="final"><span>Final Payable</span><b>${money(finalAmount)}</b></p>` : ''}
  </div>
  <div class="footer">
    <p>Thank you for shopping with AL HABIB STORE!</p>
    <p class="muted">For assistance, contact AL HABIB STORE.</p>
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  </body></html>`);
  win.document.close();
  win.focus();
  const billLogo = win.document.querySelector('.bill-brand-logo');
  const printReady = () => win.setTimeout(() => win.print(), 350);
  if (billLogo && !billLogo.complete) {
    billLogo.onload = printReady;
    billLogo.onerror = printReady;
  } else {
    printReady();
  }
}

const PRODUCT_CATALOG = [
  {
    aliases:['rooh afza','roohafza'],
    brand:'Hamdard',
    image:'https://www.hamdard.com.pk/upload/product/1669877413174-356.jpg',
    sizes:['250 ml','800 ml','1.5 litre']
  },
  {
    aliases:['tapal danedar','danedar tapal'],
    brand:'Tapal',
    image:'https://alfatah.pk/cdn/shop/files/rn-image_picker_lib_temp_2b319378-0be0-4e42-9d4e-06359ecffb82.jpg?v=1783965110',
    sizes:['95 gm','170 gm','430 gm','900 gm']
  },
  {
    aliases:['fizz up','fizzup','fiz up'],
    brand:'Fizz Up',
    image:'https://alfatah.pk/cdn/shop/products/8964001179443_1.jpg?v=1710846846',
    sizes:['250 ml','345 ml','500 ml','1 litre','1.5 litre']
  },
  {
    aliases:['egg','eggs','anda','anday'],
    brand:'',
    image:'',
    sizes:['6 eggs','12 eggs','30 eggs']
  },
  {
    aliases:['bread','plain bread'],
    brand:'',
    image:'',
    sizes:['Small','Large','Family pack']
  },
  {
    aliases:['chawal','rice','basmati rice'],
    brand:'',
    image:'',
    sizes:['1 kg','2 kg','5 kg','10 kg','25 kg']
  },
  {
    aliases:['daal chana','chana daal','chana dal','daal masoor','masoor daal','masoor dal','daal moong','moong daal','daal mash','mash daal'],
    brand:'',
    image:'',
    sizes:['500 gm','1 kg','2 kg','5 kg']
  },
  {
    aliases:['besan'],
    brand:'',
    image:'',
    sizes:['500 gm','1 kg','2 kg','5 kg']
  },
  {
    aliases:['cheeni','sugar'],
    brand:'',
    image:'',
    sizes:['1 kg','2 kg','5 kg','10 kg']
  },
  {
    aliases:['atta','flour'],
    brand:'',
    image:'',
    sizes:['1 kg','5 kg','10 kg','20 kg']
  }
];

const UNIVERSAL_PRODUCT_SIZES = [
  '50 gm','100 gm','150 gm','200 gm','250 gm','300 gm','400 gm',
  '500 gm','750 gm','1 kg','2 kg','3 kg','5 kg','10 kg','20 kg','25 kg',
  '100 ml','200 ml','250 ml','300 ml','345 ml','500 ml','750 ml',
  '800 ml','1 litre','1.5 litre','2 litre','5 litre',
  '1 piece','2 pieces','3 pieces','6 pieces','12 pieces',
  '1 pack','2 packs','3 packs','6 packs','12 packs','Family pack',
  'Small','Medium','Large','XL','XXL',
  'Size 6','Size 7','Size 8','Size 9','Size 10',
  'Custom size'
];

function normalizeProductName(value='') {
  return String(value).toLowerCase().trim()
    .replace(/[^a-z0-9]/g,'');
}

function getProductInfo(name='') {
  const normalized = normalizeProductName(name);
  if (!normalized) return null;
  return PRODUCT_CATALOG.find(item =>
    item.aliases.some(alias =>
      normalizeProductName(alias) === normalized
    )
  ) || null;
}

function findAutoProductImage(name='') {
  return getProductInfo(name)?.image || '';
}


function App() {
  const [session,setSession] = useState(null);
  const [admin,setAdmin] = useState(false);
  const [page,setPage] = useState('store');
  const [categories,setCategories] = useState([]);
  const [products,setProducts] = useState([]);
  const [orders,setOrders] = useState([]);
  const [packages,setPackages] = useState([]);
  const [deliveryAreas,setDeliveryAreas] = useState([]);
  const [newAreaName,setNewAreaName] = useState('');
  const [newAreaDistance,setNewAreaDistance] = useState('');
  const [qty,setQty] = useState(()=>{
    try {
      return JSON.parse(localStorage.getItem('alhabib_cart_qty') || '{}');
    } catch { return {}; }
  });

  useEffect(()=>{
    try {
      localStorage.setItem('alhabib_cart_qty', JSON.stringify(qty));
    } catch {}
  },[qty]);

  const [checkoutDraft] = useState(()=>{
    try {
      return JSON.parse(sessionStorage.getItem('alhabib_checkout_draft') || '{}');
    } catch { return {}; }
  });
  const [cartMode,setCartMode] = useState('normal');
  const [person,setPerson] = useState('0');
  const [name,setName] = useState(checkoutDraft.name || '');
  const [mobile,setMobile] = useState(checkoutDraft.mobile || '');
  const [houseNumber,setHouseNumber] = useState(checkoutDraft.houseNumber || '');
  const [street,setStreet] = useState(checkoutDraft.street || '');
  const [area,setArea] = useState(checkoutDraft.area || '');
  const [deliveryAddress,setDeliveryAddress] = useState(checkoutDraft.deliveryAddress || '');
  const [deliveryInstructions,setDeliveryInstructions] = useState(checkoutDraft.deliveryInstructions || '');
  const [note,setNote] = useState(checkoutDraft.note || '');
  const [paymentMethod,setPaymentMethod] = useState(checkoutDraft.paymentMethod || 'Cash on Delivery');

  // Preserve incomplete customer checkout details across page refreshes.
  useEffect(()=>{
    try {
      sessionStorage.setItem('alhabib_checkout_draft', JSON.stringify({
        name, mobile, houseNumber, street, area,
        deliveryAddress, deliveryInstructions, note, paymentMethod
      }));
    } catch {}
  },[name,mobile,houseNumber,street,area,deliveryAddress,deliveryInstructions,note,paymentMethod]);

  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [message,setMessage] = useState('');
  const [orderPlaced,setOrderPlaced] = useState(false);
  const [promo,setPromo] = useState('');
  const [favourites,toggleFavourite] = useFavourites();
  const [discount,setDiscount] = useState(0);
  const [promoNote,setPromoNote] = useState('');
  const [deliveryTime,setDeliveryTime] = useState('Jitni jaldi ho sake');
  const [lastOrder,setLastOrder] = useState(()=>{
    try { return JSON.parse(localStorage.getItem('alhabib_last_order') || 'null'); } catch { return null; }
  });
  const [trackingCode,setTrackingCode] = useState('');
  const [trackingMobile,setTrackingMobile] = useState('');
  const [trackingResult,setTrackingResult] = useState(null);
  const [trackingLoading,setTrackingLoading] = useState(false);
  const [trackingError,setTrackingError] = useState('');
  const [editing,setEditing] = useState(null);
  const [newCategory,setNewCategory] = useState('');
  const [searchTerm,setSearchTerm] = useState('');
  const [activeGroup,setActiveGroup] = useState('All');
  const [cartOpen,setCartOpen] = useState(false);
  const [submitting,setSubmitting] = useState(false);
  const [customize,setCustomize] = useState(false);
  const [productForm,setProductForm] = useState(emptyProduct);
  const [productImageFile,setProductImageFile] = useState(null);
  const [productImagePreview,setProductImagePreview] = useState('');
  const [packageName,setPackageName] = useState('');
  const [packageDescription,setPackageDescription] = useState('');
  const [packageItems,setPackageItems] = useState({});
  const [editingPackage,setEditingPackage] = useState(null);

  // Automatically refresh customer order tracking every 10 seconds.
  useEffect(()=>{
    if(page !== 'tracking' || !trackingCode.trim() || !trackingMobile.trim()) return;

    const refreshTracking = async ()=>{
      const {data,error} = await supabase.rpc('track_customer_order',{
        p_tracking_code:trackingCode.trim().toUpperCase(),
        p_mobile:trackingMobile.trim()
      });

      if(!error && data?.found) {
        setTrackingResult(data);
        setTrackingError('');
      }
    };

    const timer = window.setInterval(refreshTracking,10000);
    return ()=>window.clearInterval(timer);
  },[page,trackingCode,trackingMobile]);

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange(
      (_event,s)=>setSession(s)
    );
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{ loadStore(); },[]);

  // Cart badle to discount dobara check karna hoga.
  useEffect(()=>{ setDiscount(0); setPromoNote(''); },[qty,promo,cartMode]);

  // Admin login sirf link ke aakhir mein #admin lagane se khulta hai.
  useEffect(()=>{
    const openAdmin = ()=>{
      if(window.location.hash==='#admin') setPage(current=>current==='admin' ? current : 'login');
    };
    openAdmin();
    window.addEventListener('hashchange',openAdmin);
    return ()=>window.removeEventListener('hashchange',openAdmin);
  },[]);

  // Admin ke naye orders har 20 second mein khud refresh hote hain.
  useEffect(()=>{
    if(!admin || page!=='admin') return;
    const timer = window.setInterval(async ()=>{
      const {data,error} = await supabase.from('orders').select('*').order('created_at',{ascending:false});
      if(!error) setOrders(data||[]);
    },20000);
    return ()=>window.clearInterval(timer);
  },[admin,page]);

  useEffect(()=>{
    if(session) checkAdmin();
    else setAdmin(false);
  },[session]);

  async function loadStore() {
    const [c,p,r,d] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active',true).order('name'),
      supabase.from('public_products').select('*').order('name'),
      supabase.from('rashan_packages').select('*').eq('is_active',true).order('created_at'),
      supabase.from('delivery_areas').select('*').eq('is_active',true).order('area_name')
    ]);
    if(c.error) setMessage(c.error.message);
    else setCategories(c.data||[]);
    if(p.error) setMessage(p.error.message);
    else setProducts(p.data||[]);
    if(r.error) setMessage(r.error.message);
    else setPackages(r.data||[]);
    if(d.error) setMessage(d.error.message);
    else setDeliveryAreas(d.data||[]);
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
    // Admin page sirf admin link par (ya home screen wali app mein) khulta hai.
    if(window.location.hash==='#admin' || window.matchMedia('(display-mode: standalone)').matches) {
      setPage('admin');
      await loadAdminData();
    }
  }

  useEffect(()=>{
    if(admin && page==='login' && window.location.hash==='#admin') {
      setPage('admin');
      loadAdminData();
    }
  },[admin,page]);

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
    const [c,p,o,r,d] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('products').select('*').order('name'),
      supabase.from('orders').select('*').order('created_at',{ascending:false}),
      supabase.from('rashan_packages').select('*').order('created_at',{ascending:false}),
      supabase.from('delivery_areas').select('*').order('area_name')
    ]);
    const error = c.error || p.error || o.error || r.error || d.error;
    if(error) { setMessage(error.message); return; }
    setCategories(c.data||[]);
    setProducts(p.data||[]);
    setOrders(o.data||[]);
    setPackages(r.data||[]);
    setDeliveryAreas(d.data||[]);
  }

  async function addDeliveryArea(e) {
    e.preventDefault();

    const distance = Number(newAreaDistance);
    const charge = calculateDeliveryCharge(distance);

    if(!newAreaName.trim()) {
      setMessage('Area ka naam enter karein');
      return;
    }
    if(charge === null) {
      setMessage('Distance 0 se zyada aur 10 km tak honi chahiye');
      return;
    }

    const {error} = await supabase.from('delivery_areas').insert({
      area_name:newAreaName.trim(),
      distance_km:distance,
      delivery_charge:charge,
      is_active:true
    });

    if(error) {
      setMessage(error.message);
      return;
    }

    setNewAreaName('');
    setNewAreaDistance('');
    setMessage('Delivery area aur distance successfully added');
    await loadAdminData();
    await loadStore();
  }

  async function saveDeliveryDistance(id,value) {
    const distance = Number(value);
    const charge = calculateDeliveryCharge(distance);

    if(charge === null) {
      setMessage('Distance 0 se zyada aur 10 km tak honi chahiye');
      await loadAdminData();
      return;
    }

    const {error} = await supabase.from('delivery_areas')
      .update({
        distance_km:distance,
        delivery_charge:charge
      }).eq('id',id);

    setMessage(error ? error.message : 'Distance aur delivery charge updated');
    await loadAdminData();
    await loadStore();
  }

  async function toggleDeliveryArea(a) {
    const {error} = await supabase.from('delivery_areas')
      .update({is_active:!a.is_active}).eq('id',a.id);
    setMessage(error ? error.message : 'Delivery area updated');
    await loadAdminData();
    await loadStore();
  }

  async function saveProduct(e) {
    e.preventDefault();
    const info = getProductInfo(productForm.name);
    let finalImageUrl = productForm.image_url.trim();

    if(productImageFile) {
      if(!['image/jpeg','image/png','image/webp'].includes(productImageFile.type)) {
        setMessage('Sirf JPG, PNG ya WebP image upload karein.');
        return;
      }
      if(productImageFile.size > 5 * 1024 * 1024) {
        setMessage('Image 5 MB se chhoti honi chahiye.');
        return;
      }

      const extension = productImageFile.type === 'image/png' ? 'png'
        : productImageFile.type === 'image/webp' ? 'webp' : 'jpg';
      const filePath = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

      const {error:uploadError} = await supabase.storage
        .from('product-images')
        .upload(filePath, productImageFile, {
          contentType:productImageFile.type,
          upsert:false
        });

      if(uploadError) {
        setMessage('Image upload error: ' + uploadError.message);
        return;
      }

      const {data:publicImage} = supabase.storage
        .from('product-images')
        .getPublicUrl(filePath);
      finalImageUrl = publicImage.publicUrl;
    }

    const data = {
      ...productForm,
      image_url:finalImageUrl || info?.image || '',
      category_id:productForm.category_id ? Number(productForm.category_id) : null,
      price:Number(productForm.price)||0,
      brand_name:productForm.brand_name.trim() || info?.brand || null
    };
    const result = editing
      ? await supabase.from('products').update(data).eq('id',editing)
      : await supabase.from('products').insert(data);
    if(result.error) { setMessage(result.error.message); return; }
    setMessage('Product and image saved successfully');
    setEditing(null);
    setProductForm(emptyProduct);
    setProductImageFile(null);
    setProductImagePreview('');
    await loadAdminData();
    await loadStore();
  }

  function editProduct(p) {
    setEditing(p.id);
    setProductForm({
      name:p.name||'', category_id:String(p.category_id||''),
      description:p.description||'', brand_name:p.brand_name||'',
      image_url:p.image_url||'', price:p.price||0,
      is_active:p.is_active
    });
    setProductImageFile(null);
    setProductImagePreview('');
    window.scrollTo(0,0);
  }

  async function toggleStock(p) {
    const {error} = await supabase.from('products').update({in_stock:p.in_stock===false}).eq('id',p.id);
    setMessage(error ? error.message : 'Stock update ho gaya');
    await loadAdminData();
    await loadStore();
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

  async function updatePaymentStatus(id,payment_status) {
    const {error} = await supabase
      .from('orders')
      .update({payment_status})
      .eq('id',id);

    setMessage(error ? error.message : 'Payment status updated');
    if(!error) await loadAdminData();
  }

  async function setRashanAmount(id,value) {
    const total = Number(value);
    if(!Number.isFinite(total) || total<=0) { setMessage('Sahi raqam likhein'); return; }
    const {error} = await supabase.from('orders').update({total}).eq('id',id);
    setMessage(error ? error.message : 'Rashan ki raqam save ho gayi');
    if(!error) await loadAdminData();
  }

  async function adjustDeliveryCharge(order,type) {
    const base = Number(
      order.calculated_delivery_charge ?? order.delivery_charges
    ) || 0;

    let finalCharge = base;
    let adjustmentAmount = 0;

    if(type==='half') {
      finalCharge = base / 2;
    } else if(type==='percent') {
      const value = window.prompt('Discount percentage enter karein (0-100):');
      if(value===null) return;
      const percent = Number(value);
      if(!Number.isFinite(percent) || percent<0 || percent>100) {
        alert('Valid percentage enter karein');
        return;
      }
      adjustmentAmount = base * percent / 100;
      finalCharge = base - adjustmentAmount;
    } else if(type==='discount') {
      const value = window.prompt('Discount amount Rs mein enter karein:');
      if(value===null) return;
      adjustmentAmount = Number(value);
      if(!Number.isFinite(adjustmentAmount) || adjustmentAmount<0 || adjustmentAmount>base) {
        alert('Valid discount amount enter karein');
        return;
      }
      finalCharge = base - adjustmentAmount;
    } else if(type==='free') {
      finalCharge = 0;
      adjustmentAmount = base;
    } else if(type==='custom') {
      const value = window.prompt('Final delivery charge Rs mein enter karein:');
      if(value===null) return;
      finalCharge = Number(value);
      if(!Number.isFinite(finalCharge) || finalCharge<0) {
        alert('Valid delivery charge enter karein');
        return;
      }
      adjustmentAmount = base-finalCharge;
    }

    finalCharge = Math.round(finalCharge);
    adjustmentAmount = Math.round(base-finalCharge);

    const {error} = await supabase.from('orders').update({
      delivery_charges:finalCharge,
      delivery_adjustment_type:type,
      delivery_adjustment_amount:adjustmentAmount
    }).eq('id',order.id);

    if(error) {
      setMessage('Delivery charge update nahi hua: '+error.message);
      return;
    }

    setMessage('Delivery charge successfully updated');
    await loadAdminData();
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

  function sendWhatsAppBackup(homeOnly=false) {
    const selected = products
      .map(p=>({...p,selectedQty:Number(qty[p.id])||0}))
      .filter(p=>p.selectedQty>0);

    if(!homeOnly && !selected.length) {
      alert('Pehle cart mein products add karein.');
      return;
    }

    const contact = contacts[homeOnly ? 0 : Math.max(0,Math.min(Number(person)||0,contacts.length-1))];

    let message = homeOnly
      ? 'Assalam-o-Alaikum, mujhe AL HABIB STORE se order karna hai. Please order mein meri rehnumai karein.'
      : [
          'ASSALAM-O-ALAIKUM! AL HABIB STORE WHATSAPP ORDER',
          '',
          'Customer Name: '+(name.trim()||'Not provided'),
          'Mobile: '+(mobile.trim()||'Not provided'),
          'House / Flat: '+(houseNumber||'Not provided'),
          'Street / Road: '+(street||'Not provided'),
          'Delivery Area: '+(area||'Not provided'),
          'Complete Address: '+(deliveryAddress||'Not provided'),
          'Delivery Instructions: '+(deliveryInstructions||'None'),
          '',
          'Order Type: '+(cartMode==='normal'?'Normal Shopping':'Rashan Package'),
          'Products:',
          ...selected.map(p=>
            '- '+p.name+' | Qty: '+p.selectedQty+
            (cartMode==='normal'?' | Rs '+((Number(p.price)||0)*p.selectedQty).toLocaleString():'')
          ),
          '',
          'Payment Method: '+paymentMethod,
          'Extra Note: '+(note||'None'),
          cartMode==='normal'
            ? 'Products Total: Rs '+selected.reduce((sum,p)=>sum+(Number(p.price)||0)*p.selectedQty,0).toLocaleString()
            : 'Rashan amount: Store confirmation required',
          'Delivery Charges: Store confirmation required',
          '',
          'Please confirm my order. Thank you!'
        ].join('\n');

    window.open('https://wa.me/'+contact.wa+'?text='+encodeURIComponent(message),'_blank');
  }

  async function sendOrder() {
    if(submitting) return;

    const selected = products
      .map(p=>({...p,selectedQty:Number(qty[p.id])||0}))
      .filter(p=>p.selectedQty>0);

    if(!selected.length) {
      alert('Kam az kam ek product select karein');
      return;
    }

    const missingFields = [];
    if(!name.trim()) missingFields.push('Customer Name');
    if(!mobile.trim()) missingFields.push('Mobile Number');
    if(!area.trim()) missingFields.push('Delivery Area');
    if(!deliveryAddress.trim()) missingFields.push('Complete Delivery Address');

    if(missingFields.length) {
      alert('Please fill these required fields:\n'+missingFields.join('\n'));
      return;
    }

    const selectedArea = deliveryAreas.find(a=>a.area_name===area);
    if(!selectedArea) {
      alert('Please dropdown se delivery area select karein');
      return;
    }

    const deliveryDistance = Number(selectedArea.distance_km)||0;
    const deliveryCharge = calculateDeliveryCharge(deliveryDistance);

    if(deliveryCharge === null) {
      alert('Is area ka delivery distance set nahi hai ya 10 km se zyada hai.');
      return;
    }

    const items = selected.map(p=>({
      product_id:p.id,
      name:p.name,
      quantity:p.selectedQty,
      description:p.description||'',
      price:cartMode==='normal' ? Number(p.price)||0 : null
    }));

    const total = cartMode==='normal'
      ? selected.reduce((sum,p)=>sum+(Number(p.price)||0)*p.selectedQty,0)
      : 0;

    if(cartMode==='normal' && total+deliveryCharge<1000) {
      alert('Normal Shopping ka minimum order Rs 1,000 hai. Mazeed products add karein.');
      return;
    }

    setSubmitting(true);

    try {
      const {data:created,error} = await supabase.rpc('create_order',{
        p_customer_name:name.trim(),
        p_mobile:mobile.trim(),
        p_house_number:houseNumber,
        p_street:street,
        p_area:area,
        p_delivery_address:deliveryAddress,
        p_delivery_instructions:['Delivery time: '+deliveryTime,deliveryInstructions,note].filter(Boolean).join(' | '),
        p_order_type:cartMode,
        p_payment_method:paymentMethod,
        p_items:items.map(i=>({product_id:i.product_id,quantity:i.quantity})),
        ...(promo.trim() && cartMode==='normal' ? {p_promo:promo.trim()} : {})
      });
      if(error) {
        alert('Order save nahi hua: '+error.message);
        return;
      }

      const newTrackingCode = created.tracking_code;
      setOrderPlaced(true);
      setPromo(''); setDiscount(0); setPromoNote('');
      const saved = {trackingCode:newTrackingCode,mobile:mobile.trim(),mode:cartMode,
        qty:Object.fromEntries(items.map(i=>[i.product_id,i.quantity]))};
      setLastOrder(saved);
      rememberOrder(newTrackingCode,mobile.trim());
      try { localStorage.setItem('alhabib_last_order',JSON.stringify(saved)); } catch {}

      const {data:trackingData,error:trackingLookupError} = await supabase.rpc('track_customer_order',{
        p_tracking_code:newTrackingCode,
        p_mobile:mobile.trim()
      });

      const fallbackResult = {
        found:true,
        tracking_code:newTrackingCode,
        customer_name:name.trim(),
        order_type:cartMode,
        status:'Pending',
        created_at:new Date().toISOString(),
        delivery_type:'standard',
        delivery_estimate:'Order received. Delivery estimate will be confirmed by the store.',
        items:created.items,
        total:created.total,
        delivery_charges:created.delivery_charges
      };

      setTrackingCode(newTrackingCode);
      setTrackingMobile(mobile.trim());
      setTrackingResult(
        !trackingLookupError && trackingData?.found ? trackingData : fallbackResult
      );
      setTrackingError('');
      try { sessionStorage.removeItem('alhabib_checkout_draft'); } catch {}
      setName('');
      setMobile('');
      setHouseNumber('');
      setStreet('');
      setArea('');
      setDeliveryAddress('');
      setDeliveryInstructions('');
      setNote('');
      setPaymentMethod('Cash on Delivery');
      setQty({});
      setCartOpen(false);
      setMessage('Order successfully saved!');
      setPage('tracking');
    } catch(error) {
      alert('Order mein error: '+error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function trackOrder(e) {
    e.preventDefault();
    setTrackingLoading(true);
    setTrackingError('');
    setTrackingResult(null);

    try {
      const {data,error} = await supabase.rpc('track_customer_order',{
        p_tracking_code:trackingCode.trim().toUpperCase(),
        p_mobile:trackingMobile.trim()
      });

      if(error) throw error;

      if(!data || !data.found) {
        setTrackingError('Order nahi mila. Tracking ID aur mobile number check karein.');
      } else {
        setTrackingResult(data);
      }
    } catch(error) {
      setTrackingError('Tracking error: '+error.message);
    } finally {
      setTrackingLoading(false);
    }
  }

  async function updateOrderDelivery(order,type) {
    if(type==='urgent' && !window.confirm(
      'Urgent delivery confirm karte hain? Customer ko 1-2 hours estimate dikhega.'
    )) return;

    const created = new Date(order.created_at);
    const karachiHour = Number(created.toLocaleString('en-US',{
      timeZone:'Asia/Karachi',
      hour:'2-digit',
      hourCycle:'h23'
    }));

    const estimate = type==='urgent'
      ? 'Urgent delivery: Estimated 1-2 hours (Admin confirmed)'
      : (karachiHour < 18
          ? 'Estimated delivery in 4-6 hours'
          : 'Expected delivery: Next day');

    const {error} = await supabase.from('orders').update({
      delivery_type:type,
      delivery_estimate:estimate
    }).eq('id',order.id);

    setMessage(error ? error.message : 'Delivery estimate updated');
    await loadAdminData();
  }

  const visibleProducts = products.filter(p=>
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const productGroups = groupProducts(visibleProducts,categories);
  const shownGroups = productGroups.some(g=>g.name===activeGroup)
    ? productGroups.filter(g=>g.name===activeGroup)
    : productGroups;

  const cartCount = products.filter(p=>(Number(qty[p.id])||0)>0).length;

  function openGroup(name) {
    setCartOpen(false);
    setCartMode('normal');
    setCustomize(false);
    setSearchTerm('');
    setActiveGroup(name);
    window.scrollTo({top:0,behavior:'smooth'});
  }

  function goHome() { openGroup('All'); }

  const cartTotal = products.reduce((sum,p)=>sum+(Number(p.price)||0)*(Number(qty[p.id])||0),0);

  async function applyPromo() {
    const {data,error} = await supabase.rpc('check_promo',{p_code:promo,p_total:cartTotal});
    const value = Number(data)||0;
    setDiscount(value);
    setPromoNote(error ? error.message : value>0 ? 'Rs '+value+' discount lag gaya.' : 'Ye code is order par lagu nahi.');
  }

  function repeatLastOrder() {
    const available = Object.fromEntries(Object.entries(lastOrder.qty)
      .filter(([id])=>products.some(p=>String(p.id)===id)));
    if(!Object.keys(available).length) { setMessage('Pichle order ke products ab available nahi.'); return; }
    setQty(available);
    setCartMode(lastOrder.mode);
    setCartOpen(true);
    window.scrollTo(0,0);
  }

  if(page==='policy') return (
    <main className="wrap">
      <section className="form">
        <button onClick={()=>setPage('store')}>← Back to Store</button>
        <h2>Delivery, Return aur Rabta</h2>
        <h3>Delivery</h3>
        <p>Delivery charges area ke faasle ke hisaab se checkout par dikhaye jate hain. Delivery ka waqt store confirm karta hai.</p>
        <h3>Return / Exchange</h3>
        <p>Saman lete waqt check karein. Ghalat ya kharab item ho to usi din rabta karein, store check karke badal dega ya raqam adjust karega.</p>
        <h3>Aapki maloomat</h3>
        <p>Naam, mobile aur address sirf order aur delivery ke liye istemal hote hain.</p>
        <h3>Rabta</h3>
        {contacts.map(c=><p key={c.wa}>{c.name}: <a href={'tel:'+c.phone.replace('-','')}>{c.phone}</a>{' · '}
          <a href={'https://wa.me/'+c.wa} target="_blank" rel="noreferrer">WhatsApp</a></p>)}
      </section>
    </main>
  );

  async function openHistory(o) {
    setPage('tracking'); setTrackingResult(null); setTrackingError('');
    setTrackingCode(o.code); setTrackingMobile(o.mobile);
    const {data,error} = await supabase.rpc('track_customer_order',{p_tracking_code:o.code,p_mobile:o.mobile});
    if(data?.found) setTrackingResult(data);
    else setTrackingError(error ? error.message : 'Order nahi mila.');
  }

  if(page==='offers') return (
    <main className="wrap">
      <section className="form">
        <button onClick={()=>setPage('store')}>← Back to Store</button>
        <h2>🏷️ Offers</h2>
        <p>Agar aapke paas <b>promo code</b> hai to Cart mein likh kar discount lein.</p>
        <h3>Rashan Packages</h3>
        <p>Mahine ka rashan tayyar package mein mangwayein.</p>
        <button className="primary" onClick={()=>{
          setPage('store'); setCartOpen(false); setSearchTerm(''); setCartMode('rashan'); setCustomize(false);
          window.setTimeout(()=>document.getElementById('shop')?.scrollIntoView({behavior:'smooth'}),100);
        }}>Packages dekhein</button>
      </section>
    </main>
  );

  if(page==='account') return (
    <main className="wrap">
      <section className="form">
        <button onClick={()=>setPage('store')}>← Back to Store</button>
        <h2>👤 Mera Account</h2>
        <p>Is phone se kiye gaye orders yahan mehfooz rehte hain. Alag login ki zaroorat nahi.</p>
        <p>❤️ Pasandeeda items: <b>{favourites.length}</b></p>
        <OrderHistory onOpen={openHistory}/>
        <button onClick={()=>{setPage('policy');window.scrollTo(0,0);}}>Return Policy & Contact</button>
      </section>
    </main>
  );

  if(page==='tracking') return (
    <main className="wrap">
      <header>
        <div>
          <div className="brand">AL HABIB STORE</div>
          <h3>Track Your Order</h3>
          <p>Presented by IBRAHIM RICE TRADERS</p>
        </div>
      </header>

      <section className="form tracking-section">
        <button onClick={()=>{setPage('store');setTrackingResult(null);setTrackingError('');setOrderPlaced(false);}}>
          ← Back to Store
        </button>
        <h2>📦 Track Your Order</h2>
        {orderPlaced && (
          <p className="notice">✅ Aapka order lag gaya hai! Neeche di hui Tracking ID note kar lein.</p>
        )}
        <p>Apna Tracking ID aur order mein diya gaya mobile number enter karein.</p>

        <form onSubmit={trackOrder}>
          <label>Tracking ID</label>
          <input
            placeholder="Example: AH-1234567890ABCDEF"
            value={trackingCode}
            onChange={e=>setTrackingCode(e.target.value.toUpperCase())}
            required
          />
          <label>Mobile Number</label>
          <input
            type="tel"
            placeholder="03XXXXXXXXX"
            value={trackingMobile}
            onChange={e=>setTrackingMobile(e.target.value)}
            required
          />
          <button className="primary" disabled={trackingLoading}>
            {trackingLoading?'Checking Order...':'Track Order'}
          </button>
        </form>

        {trackingError && <p className="tracking-error">{trackingError}</p>}

        {!trackingResult && <OrderHistory onOpen={async o=>{
          setTrackingCode(o.code); setTrackingMobile(o.mobile); setTrackingError('');
          const {data,error} = await supabase.rpc('track_customer_order',{p_tracking_code:o.code,p_mobile:o.mobile});
          if(data?.found) setTrackingResult(data);
          else setTrackingError(error ? error.message : 'Order nahi mila.');
        }}/>}

        {trackingResult && (
          <div className="tracking-result">
            <h3>Order Details</h3>
            <p><b>Tracking ID:</b> {trackingResult.tracking_code}</p>
            <p><b>Customer:</b> {trackingResult.customer_name}</p>
            <p><b>Order Date:</b> {trackingResult.created_at ? new Date(trackingResult.created_at).toLocaleString() : '-'}</p>
            <p><b>Order Status:</b> {trackingResult.status||'Pending'}</p>
            <p><b>Payment Method:</b> {trackingResult.payment_method||'Cash on Delivery'}</p>
            <p><b>Payment Status:</b> {trackingResult.payment_status||'Pending'}</p>
            {trackingResult.payment_status==='Rejected' && (
              <p className="payment-rejected-message">
                Your payment was rejected. Please contact AL HABIB STORE
                or submit valid payment proof.
              </p>
            )}
            <p><b>Delivery Type:</b> {trackingResult.delivery_type||'standard'}</p>
            <p><b>Delivery Estimate:</b> {trackingResult.delivery_estimate||'Awaiting confirmation'}</p>
            <h4>Products</h4>
            {(Array.isArray(trackingResult.items)?trackingResult.items:[]).map((item,i)=>(
              <p key={i}>{item.name} — Qty: {item.quantity}</p>
            ))}
            <p><b>Products Total:</b> Rs {Number(trackingResult.total||0).toLocaleString()}</p>
            <p><b>Delivery Charges:</b> Rs {Number(trackingResult.delivery_charges||0).toLocaleString()}</p>
            {(trackingResult.order_type==='normal' || Number(trackingResult.total)>0) &&
              <h3>Final Payable: Rs {(Number(trackingResult.total||0)+Number(trackingResult.delivery_charges||0)).toLocaleString()}</h3>}
            {trackingResult.order_type!=='normal' && !(Number(trackingResult.total)>0) &&
              <p>Final rashan amount store confirmation par bataya jayega.</p>}
            <button type="button" className="primary bill-action"
              onClick={()=>printOrderBill({...trackingResult,mobile:trackingResult.mobile||trackingMobile.trim()})}>
              Print Bill / Save PDF
            </button>
            <NotifyButton key={trackingResult.tracking_code} role="customer"
              trackingCode={trackingResult.tracking_code} mobile={trackingMobile}/>
            <OrderActions key={'a'+trackingResult.tracking_code} order={trackingResult} mobile={trackingMobile}
              onCancelled={()=>setTrackingResult(r=>r && {...r,status:'Cancelled'})}/>
          </div>
        )}
      </section>
    </main>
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

      <div className="stats">
        {(()=>{
          const today = d=>new Date(d).toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'});
          const todays = orders.filter(o=>today(o.created_at)===today(Date.now()) && o.status!=='Cancelled');
          return [
            ['Aaj ke orders',todays.length],
            ['Pending',orders.filter(o=>(o.status||'Pending')==='Pending').length],
            ['Aaj ki order value','Rs '+todays.reduce((sum,o)=>sum+(Number(o.total)||0)+(Number(o.delivery_charges)||0),0).toLocaleString()]
          ].map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>);
        })()}
      </div>
      <NotifyButton role="admin"/>
      <nav className="admin-quick-nav">
        <button onClick={()=>setPage('store')}>View Store</button>
        <button onClick={()=>document.getElementById('admin-sales')?.scrollIntoView({behavior:'smooth'})}>Sales Report</button>
        <button onClick={()=>document.getElementById('admin-promos')?.scrollIntoView({behavior:'smooth'})}>Promo Codes</button>
        <button onClick={()=>document.getElementById('admin-product-form')?.scrollIntoView({behavior:'smooth'})}>Add Product</button>
        <button onClick={()=>document.getElementById('admin-packages')?.scrollIntoView({behavior:'smooth'})}>Rashan Packages</button>
        <button onClick={()=>document.getElementById('admin-delivery')?.scrollIntoView({behavior:'smooth'})}>Delivery Areas</button>
        <button onClick={()=>document.getElementById('admin-categories')?.scrollIntoView({behavior:'smooth'})}>Categories</button>
        <button onClick={()=>document.getElementById('admin-products')?.scrollIntoView({behavior:'smooth'})}>All Products</button>
        <button onClick={()=>document.getElementById('admin-orders')?.scrollIntoView({behavior:'smooth'})}>Customer Orders</button>
      </nav>

      <SalesReport orders={orders}/>
      <PromoAdmin/>

      <section className="form admin-jump-target" id="admin-product-form">
        <h2>{editing?'Edit Product':'Add New Product'}</h2>
        <form onSubmit={saveProduct}>
          <input placeholder="Product name" required value={productForm.name}
            onChange={e=>{
              const nextName=e.target.value;
              const info=getProductInfo(nextName);
              const autoBrands=['Hamdard','Tapal','Fizz Up'];
              const oldAutoBrand=autoBrands.includes(productForm.brand_name);
              const oldAutoImage=PRODUCT_CATALOG.some(x=>x.image===productForm.image_url);
              setProductForm({
                ...productForm,
                name:nextName,
                brand_name:info ? info.brand : (oldAutoBrand ? '' : productForm.brand_name),
                image_url:info?.image && (!productForm.image_url || oldAutoImage)
                  ? info.image : productForm.image_url,
                description:info?.sizes ? '' : productForm.description
              });
            }}/>
          <select value={productForm.category_id}
            onChange={e=>setProductForm({...productForm,category_id:e.target.value})}>
            <option value="">Select category</option>
            {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input placeholder="Brand Name (optional)"
            value={productForm.brand_name}
            onChange={e=>setProductForm({...productForm,brand_name:e.target.value})}/>
          <label>Packing / Quantity / Size</label>
          <input
            list="product-size-options"
            placeholder="Select suggestion or type your own"
            value={productForm.description}
            onChange={e=>setProductForm({...productForm,description:e.target.value})}
          />
          <datalist id="product-size-options">
            {(Array.from(new Set([
              ...(getProductInfo(productForm.name)?.sizes || []),
              ...UNIVERSAL_PRODUCT_SIZES
            ]))).map(size=>(
              <option key={size} value={size}/>
            ))}
          </datalist>
          <label>Upload Product Photo (JPG, PNG, WebP — max 5 MB)</label>
          <input type="file" accept="image/jpeg,image/png,image/webp"
            onChange={e=>{
              const file=e.target.files?.[0] || null;
              setProductImageFile(file);
              setProductImagePreview(file ? URL.createObjectURL(file) : '');
            }}/>
          {(productImagePreview || productForm.image_url) && (
            <div className="admin-image-preview">
              <img src={productImagePreview || productForm.image_url} alt="Product preview"/>
            </div>
          )}
          <label>Ya image URL paste karein (optional)</label>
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
            setProductImageFile(null);setProductImagePreview('');
          }}>Cancel Edit</button>}
        </form>
      </section>

      <section className="form admin-jump-target" id="admin-packages">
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

      <section className="form admin-jump-target" id="admin-delivery">
        <h2>Manage Delivery Areas & Distance Slabs</h2>
        <p>One-way distance Eidgah Ground, Nazimabad No. 3 se enter karein.</p>
        <div className="product">
          <b>Delivery Rate Slabs</b>
          <small>0–3 km: Rs 150</small>
          <small>Above 3–5 km: Rs 230</small>
          <small>Above 5–7 km: Rs 320</small>
          <small>Above 7–10 km: Rs 450</small>
          <small>10 km se zyada: Delivery unavailable</small>
        </div>
        <form onSubmit={addDeliveryArea}>
          <input placeholder="Delivery area name"
            required value={newAreaName}
            onChange={e=>setNewAreaName(e.target.value)}/>
          <input type="number" min="0.1" max="10" step="0.1"
            required placeholder="One-way distance (KM)"
            value={newAreaDistance}
            onChange={e=>setNewAreaDistance(e.target.value)}/>
          <button className="primary">Add Delivery Area</button>
        </form>
        {deliveryAreas.map(a=>(
          <div className="product" key={a.id}>
            <b>{a.area_name}</b>
            <label>One-way distance from Eidgah Ground (KM)</label>
            <input type="number" min="0.1" max="10" step="0.1"
              value={a.distance_km ?? ''}
              onChange={e=>setDeliveryAreas(old=>old.map(x=>
                x.id===a.id?{...x,distance_km:e.target.value}:x
              ))}
              onBlur={e=>saveDeliveryDistance(a.id,e.target.value)}/>
            <b>Calculated Delivery Charge: Rs {a.delivery_charge}</b>
            <small>Status: {a.is_active?'Active':'Inactive'}</small>
            <button type="button" onClick={()=>toggleDeliveryArea(a)}>
              {a.is_active?'Turn OFF':'Turn ON'}
            </button>
          </div>
        ))}
        {!deliveryAreas.length && <p>Abhi koi delivery area add nahi hua.</p>}
      </section>

      <section className="form admin-jump-target" id="admin-categories">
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

      <section className="form admin-jump-target" id="admin-products">
        <h2>All Products ({products.length})</h2>
        {products.map(p=><div className="product" key={p.id}>
          <div><b>{p.name}</b><small>{p.brand_name||''} · {p.description||''} · Rs {p.price}{p.in_stock===false?' · OUT OF STOCK':''}</small></div>
          <div className="admin-actions">
            <button onClick={()=>toggleStock(p)}>{p.in_stock===false?'✅ Stock mein hai':'⛔ Out of stock'}</button>
            <button onClick={()=>{
              editProduct(p);
              setEditing(null);
              setProductForm({name:p.name||'',category_id:String(p.category_id||''),description:'',
                brand_name:p.brand_name||'',image_url:p.image_url||'',price:0,is_active:true});
              setMessage('Naya size: size (jaise 5kg) aur qeemat likh kar save karein.');
              document.getElementById('admin-product-form')?.scrollIntoView({behavior:'smooth'});
            }}>➕ Naya size</button>
            <button onClick={()=>editProduct(p)}>Edit</button>
            <button onClick={()=>deleteProduct(p.id)}>Delete</button>
          </div>
        </div>)}
      </section>

      <section className="form admin-jump-target" id="admin-orders">
        <h2>Customer Orders ({orders.length})</h2>
        {orders.map(o=>{
          const orderItems = Array.isArray(o.items) ? o.items : [];
          const subtotal = Number(o.total)||0;
          const charges = Number(o.delivery_charges)||0;
          return <div className="product order-receipt" key={o.id}>
            <h3>AL HABIB STORE — Order Receipt</h3>
            <p><b>Order ID:</b> {o.id}</p>
            <p><b>Date:</b> {o.created_at ? new Date(o.created_at).toLocaleString() : '-'}</p>
            <p><b>Customer:</b> {o.customer_name} — {o.mobile}</p>
            <p><b>Order Type:</b> {o.order_type}</p>
            <p><b>Payment Method:</b> {o.payment_method||'Cash on Delivery'}</p>
            <p><b>Payment Status:</b> {o.payment_status||'Pending'}</p>
            <label>Update Payment Verification:</label>
            <select
              value={o.payment_status||'Pending'}
              onChange={e=>updatePaymentStatus(o.id,e.target.value)}
            >
              <option value="Pending">Pending — Not Verified</option>
              <option value="Paid">Paid — Verified</option>
              <option value="Rejected">Rejected — Not Verified</option>
            </select>
            <p><b>Tracking ID:</b> {o.tracking_code||'Not available'}</p>
            <p><b>Delivery Type:</b> {o.delivery_type||'standard'}</p>
            <p><b>Customer Delivery Estimate:</b> {o.delivery_estimate||'-'}</p>

            <h4>Delivery Address</h4>
            <p><b>House/Flat:</b> {o.house_number||'-'}</p>
            <p><b>Street:</b> {o.street||'-'}</p>
            <p><b>Area:</b> {o.area||'-'}</p>
            <p><b>Complete Address:</b> {o.delivery_address||'-'}</p>
            <p><b>Instructions:</b> {o.delivery_instructions||'-'}</p>
            {o.order_type!=='normal' && (
              <form className="amount-form" onSubmit={e=>{
                e.preventDefault();
                setRashanAmount(o.id,e.target.elements.amount.value);
              }}>
                <label>Rashan ki final raqam (Rs, delivery ke baghair)</label>
                <input name="amount" type="number" min="1" required defaultValue={Number(o.total)||''}/>
                <button className="primary">Raqam save karein</button>
              </form>
            )}

            <h4>Order Products</h4>
            <div style={{overflowX:'auto'}}>
              <table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}>
                <thead>
                  <tr>
                    <th style={{padding:'8px',borderBottom:'1px solid #ccc'}}>Product</th>
                    <th style={{padding:'8px',borderBottom:'1px solid #ccc'}}>Qty</th>
                    <th style={{padding:'8px',borderBottom:'1px solid #ccc'}}>Rate</th>
                    <th style={{padding:'8px',borderBottom:'1px solid #ccc'}}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {orderItems.map((item,i)=>{
                    const price = item.price==null ? null : Number(item.price)||0;
                    return <tr key={i}>
                      <td style={{padding:'8px',borderBottom:'1px solid #eee'}}>{item.name}</td>
                      <td style={{padding:'8px',borderBottom:'1px solid #eee'}}>{item.quantity}</td>
                      <td style={{padding:'8px',borderBottom:'1px solid #eee'}}>{price===null ? '-' : 'Rs '+price}</td>
                      <td style={{padding:'8px',borderBottom:'1px solid #eee'}}>{price===null ? '-' : 'Rs '+(price*(Number(item.quantity)||0))}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>

            <div style={{marginTop:'15px',textAlign:'right'}}>
              <p>Products Total: Rs {subtotal+(Number(o.discount)||0)}</p>
              {Number(o.discount)>0 && <p>Promo {o.promo_code}: − Rs {Number(o.discount)}</p>}
              <p>Original Calculated Delivery: Rs {Number(o.calculated_delivery_charge ?? charges)||0}</p>
              <p>Final Delivery Charges: Rs {charges}</p>
              {o.delivery_adjustment_type && o.delivery_adjustment_type!=='none' &&
                <p>Admin Adjustment: {o.delivery_adjustment_type} (Rs {Number(o.delivery_adjustment_amount)||0})</p>}
              <h3>Final Payable: Rs {subtotal+charges}</h3>
            </div>

            <div className="admin-actions">
              <b>Adjust Delivery Charges:</b>
              <button onClick={()=>adjustDeliveryCharge(o,'full')}>Full Charge</button>
              <button onClick={()=>adjustDeliveryCharge(o,'half')}>Half Charge</button>
              <button onClick={()=>adjustDeliveryCharge(o,'percent')}>Discount %</button>
              <button onClick={()=>adjustDeliveryCharge(o,'discount')}>Discount Rs</button>
              <button onClick={()=>adjustDeliveryCharge(o,'free')}>Free Delivery</button>
              <button onClick={()=>adjustDeliveryCharge(o,'custom')}>Custom Charge</button>
            </div>

            {o.rating && <p><b>Customer rating:</b> {'⭐'.repeat(o.rating)} {o.feedback}</p>}
            <button type="button" onClick={()=>window.open(riderLink(o),'_blank','noopener')}>🛵 Rider ko WhatsApp karein</button>

            <label>Order Status:</label>
            <select value={o.status||'Pending'} onChange={e=>updateOrder(o.id,e.target.value)}>
              <option>Pending</option>
              <option>Confirmed</option>
              <option>Preparing Your Order</option>
              <option>Out for Delivery</option>
              <option>Delivered</option>
              <option>Cancelled</option>
              {o.status==='Completed' && <option>Completed</option>}
            </select>

            <label>Delivery Type / Estimate:</label>
            <select
              value={o.delivery_type||'standard'}
              onChange={e=>updateOrderDelivery(o,e.target.value)}
            >
              <option value="standard">Standard Delivery</option>
              <option value="urgent">Urgent Delivery (1-2 Hours)</option>
            </select>
            <button type="button" className="primary bill-action"
              onClick={()=>printOrderBill(o)}>
              Print Bill / Save PDF
            </button>
          </div>;
        })}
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
    <main className="wrap shop">
      <header className="site-header">
        <svg className="site-waves" viewBox="0 0 1200 190" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#fbe7b5" d="M0 0H330C230 40 260 120 150 150 90 166 30 150 0 130z"/>
          <path fill="#f8a62b" d="M0 104C90 190 260 176 420 190H0z"/>
          <path fill="#0f6b30" d="M0 128C90 196 230 178 330 190H0z"/>
          <path fill="#fbe7b5" d="M1200 0H900c100 40 80 130 190 140 50 4 90-10 110-30z"/>
          <path fill="#f8a62b" d="M1200 62C1120 170 960 140 800 190h400z"/>
          <path fill="#0f6b30" d="M1200 92C1130 184 990 162 880 190h320z"/>
          <path fill="#8cc63f" d="M1122 166c4-34 30-50 62-48-4 32-28 52-62 48z"/>
        </svg>
        <img className="site-logo" src="/al-habib-logo-web.webp" alt="AL HABIB STORE logo"/>
        <div className="site-title">
          <div className="site-name">AL HABIB STORE</div>
          <div className="site-tag">Everything You Need, All in One Place</div>
          <span className="site-pill">Presented by IBRAHIM RICE TRADERS</span>
        </div>
        <input className="site-search" aria-label="Search products" placeholder="🔍 Aata, daal, chawal dhoondein..."
          value={searchTerm}
          onChange={e=>{
            setSearchTerm(e.target.value);
            setActiveGroup('All');
            setCartOpen(false);
            setCartMode('normal');
          }}/>
        <nav className="site-menu" aria-label="Store menu">
          <button type="button" onClick={goHome}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>Home</button>
          <button type="button" onClick={()=>{
            goHome();
            window.setTimeout(()=>document.getElementById('shop')?.scrollIntoView({behavior:'smooth'}),100);
          }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h3l.7 3H22l-2.5 9H8L5 5H3zm6 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm9 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>Shop</button>
          <button type="button" onClick={()=>{setPage('offers');window.scrollTo(0,0);}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h8l10 10-8 8L3 11zm4 2.5a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z"/></svg>Offers</button>
          <button type="button" onClick={()=>setPage('tracking')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h3v3H3zm5 0h13v3H8zM3 10.5h3v3H3zm5 0h13v3H8zM3 16h3v3H3zm5 0h13v3H8z"/></svg>Orders</button>
          <button type="button" onClick={()=>{setPage('account');window.scrollTo(0,0);}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM3 21c0-4 4-6 9-6s9 2 9 6z"/></svg>Account</button>
        </nav>
        <div className="site-actions">
          <button type="button" className="site-wa" onClick={()=>sendWhatsAppBackup(true)}>WhatsApp Help</button>
          <InstallButton/>
        </div>
      </header>

      {!cartOpen && !searchTerm && (
        <>
          <BannerSlider products={products} showPrice={cartMode==='normal'}
            onAdd={id=>{
              setCartMode('normal');
              changeQty(id,1);
              setMessage('Cart mein add ho gaya.');
            }}>
          <section className="hero">
            <div className="hero-copy">
              <span className="hero-kicker">WELCOME TO AL HABIB STORE</span>
              <h1>Ghar ka Rashan,<br/>Ghar tak!</h1>
              <p>Quality Products • Best Prices • Fast Delivery</p>
              <button type="button" onClick={()=>{setCartMode('rashan');setCustomize(false);}}>
                Rashan Packages dekhein →
              </button>
              <small>Presented by IBRAHIM RICE TRADERS</small>
            </div>
            <img className="hero-logo" src="/al-habib-logo-web.webp" alt=""/>
          </section>
          </BannerSlider>

          <div className="repeat-card">
            <button type="button" onClick={()=>lastOrder ? repeatLastOrder()
              : setMessage('Abhi is phone se koi order nahi hua.')}>🔁 Pichla order dobara</button>
            <button type="button" onClick={()=>{
              if(!lastOrder) { setPage('tracking'); return; }
              openHistory({code:lastOrder.trackingCode,mobile:lastOrder.mobile});
            }}>📦 Aakhri order dekhein</button>
          </div>

          <nav className="category-circles" id="categories" aria-label="Categories">
            {[{name:'All',icon:'🛍️',items:[]},...groupProducts(products,categories)].map(g=>{
              const photo = g.items.find(p=>p.image_url)?.image_url;
              return (
                <button type="button" key={g.name}
                  className={cartMode==='normal' && activeGroup===g.name ? 'circle-active' : ''}
                  onClick={()=>openGroup(g.name)}>
                  <span className="circle">
                    {photo ? <img src={photo} alt=""/> : g.icon}
                  </span>
                  <span>{g.name==='All'?'Sab Items':g.name}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {!cartOpen && (
        <section className="mode-choices" id="shop">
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
        <section className="form checkout-section">
          <button onClick={()=>setCartOpen(false)}>← Back to Shopping</button>
          <h2>🛒 Your Shopping Cart</h2>

          {products.filter(p=>(Number(qty[p.id])||0)>0).length===0 ? (
            <div className="cart-empty">
              <h3>Your cart is empty</h3>
              <p>Shopping continue karein aur products select karein.</p>
              <button className="primary" onClick={()=>setCartOpen(false)}>
                Continue Shopping
              </button>
            </div>
          ) : (
            <>
              <div className="cart-summary">
                <h3>Selected Products</h3>

                {products.filter(p=>(Number(qty[p.id])||0)>0).map(p=>(
                  <div className="cart-row" key={p.id}>
                    {p.image_url
                      ? <img className="cart-product-image" src={p.image_url} alt={p.name}/>
                      : <div className="cart-product-image cart-no-image">🛍️</div>}
                    <div className="cart-item-name">
                      <b>{p.name}</b>
                      {cartMode==='normal' && (
                        <small>Rs {Number(p.price)||0} each</small>
                      )}
                    </div>

                    <div className="qty">
                      <button disabled={submitting}
                        onClick={()=>changeQty(p.id,-1)}>−</button>
                      <strong>{qty[p.id]} × {p.description||'item'}</strong>
                      <button disabled={submitting}
                        onClick={()=>changeQty(p.id,1)}>+</button>
                    </div>

                    {cartMode==='normal' && (
                      <strong>
                        Rs {((Number(p.price)||0)*(Number(qty[p.id])||0)).toLocaleString()}
                      </strong>
                    )}
                  </div>
                ))}

                <button type="button" disabled={submitting}
                  onClick={()=>setQty({})}>
                  Clear Cart
                </button>
              </div>

              <h3>Order Details</h3>

              <input placeholder="Aapka naam" value={name}
                onChange={e=>setName(e.target.value)}/>

              <input placeholder="Mobile number" value={mobile}
                onChange={e=>setMobile(e.target.value)}/>

              <input placeholder="House / Flat Number" value={houseNumber}
                onChange={e=>setHouseNumber(e.target.value)}/>

              <input placeholder="Street / Road" value={street}
                onChange={e=>setStreet(e.target.value)}/>

              <label>Delivery Area (Required)</label>
              <select value={area} onChange={e=>setArea(e.target.value)}>
                <option value="">Select your delivery area</option>
                {deliveryAreas.map(a=>(
                  <option key={a.id} value={a.area_name}>
                    {a.area_name}
                  </option>
                ))}
              </select>

              {!deliveryAreas.length && (
                <p>Delivery areas abhi available nahi hain.</p>
              )}

              <textarea placeholder="Complete Delivery Address (Required)"
                value={deliveryAddress}
                onChange={e=>setDeliveryAddress(e.target.value)}/>

              <textarea placeholder="Delivery Instructions (Optional)"
                value={deliveryInstructions}
                onChange={e=>setDeliveryInstructions(e.target.value)}/>

              <textarea placeholder="Extra Order Note (Optional)"
                value={note} onChange={e=>setNote(e.target.value)}/>

              <label>Delivery kab chahiye?</label>
              <select value={deliveryTime} onChange={e=>setDeliveryTime(e.target.value)}>
                <option>Jitni jaldi ho sake</option>
                <option>Aaj shaam (4 se 8 baje)</option>
                <option>Kal subah (10 se 1 baje)</option>
                <option>Kal shaam (4 se 8 baje)</option>
              </select>

              <label>Payment Method (Required)</label>
              <select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>
                <option value="Cash on Delivery">Cash on Delivery</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
              </select>

              {(paymentMethod==='Easypaisa' || paymentMethod==='JazzCash') && (
                <div className="checkout-total">
                  <h3>{paymentMethod} Payment Details</h3>
                  <p><b>Account Number:</b> 0310-2388308</p>
                  <p><b>Account Title:</b> Muhammad Faizan</p>
                  <p>Payment karne ke baad transaction ID ya screenshot order note mein share karein.</p>
                </div>
              )}

              <div className="checkout-total">
                <h3>Order Summary</h3>
                {cartMode==='normal' && (
                  <div className="promo-row">
                    <input placeholder="Promo code" value={promo} onChange={e=>setPromo(e.target.value.toUpperCase())}/>
                    <button type="button" disabled={!promo.trim()} onClick={applyPromo}>Lagayein</button>
                  </div>
                )}
                {promoNote && <p>{promoNote}</p>}

                {cartMode==='normal' ? (
                  <>
                    <p>Products Total: Rs {
                      products.reduce((sum,p)=>
                        sum+(Number(p.price)||0)*(Number(qty[p.id])||0),0
                      ).toLocaleString()
                    }</p>

                    <p>Delivery Charges: Rs {
                      Number(deliveryAreas.find(a=>a.area_name===area)?.delivery_charge)||0
                    }</p>

                    {discount>0 && <p>Promo Discount: − Rs {discount.toLocaleString()}</p>}

                    <h2>Final Payable: Rs {
                      (
                        -discount+
                        products.reduce((sum,p)=>
                          sum+(Number(p.price)||0)*(Number(qty[p.id])||0),0
                        )+
                        (Number(deliveryAreas.find(a=>a.area_name===area)?.delivery_charge)||0)
                      ).toLocaleString()
                    }</h2>
                  </>
                ) : (
                  <>
                    <p>Individual product prices are not displayed in Rashan mode.</p>
                    <p>Delivery Charges: Rs {
                      Number(deliveryAreas.find(a=>a.area_name===area)?.delivery_charge)||0
                    }</p>
                    <p>Rashan ka final amount store confirmation ke baad bataya jayega.</p>
                  </>
                )}
              </div>

              <button className="primary"
                disabled={submitting}
                onClick={sendOrder}>
                {submitting ? 'Please wait — Saving Order...' : 'Confirm Order'}
              </button>
            </>
          )}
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
                  return <li key={i}>{product?.name||'Product'} × {item.quantity}{product?.description ? ' ('+product.description+')' : ''}</li>;
                })}</ul>
                <button className="primary" onClick={()=>addPackage(pkg)}>Select Package</button>
              </article>
            ))}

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
          {cartMode==='rashan' && (
            <div className="section-heading">
              <button onClick={()=>setCustomize(false)}>← Back</button>
              <h2>Customize Your Rashan</h2>
            </div>
          )}

          {(shownGroups.length>1 ? [
            ...(favourites.length ? [{name:'Pasandeeda',icon:'❤️',
              items:visibleProducts.filter(p=>groupSizes(visibleProducts).some(g=>favourites.includes(g[0].id) && g.includes(p)))}] : []),
            ...shownGroups
          ] : shownGroups).filter(g=>g.items.length).map(group=>(
            <section className="category-section" key={group.name}>
              <h3 className="category-title">
                <span>{group.icon}</span> {group.name}
                <small>{group.items.length} items</small>
              </h3>
              <div className="products">
                {groupSizes(group.items).map(sizes=>(
                  <ProductCard key={sizes[0].id} sizes={sizes} icon={group.icon}
                    qty={qty} changeQty={changeQty} showPrice={cartMode==='normal'}
                    favourites={favourites} toggleFavourite={toggleFavourite}/>
                ))}
              </div>
            </section>
          ))}
          {!visibleProducts.length && <p className="empty-state">No products found.</p>}

        </>
      )}

      <footer>
        {contacts.map(c=><p key={c.wa}>{c.name}: {c.phone}</p>)}
        <b>AL HABIB STORE | Ibrahim Rice Traders</b>
        <p>
          <button className="admin-link" onClick={()=>setPage('tracking')}>Track Your Order</button>
          <button className="admin-link" onClick={()=>{setPage('policy');window.scrollTo(0,0);}}>Return Policy & Contact</button>
        </p>
      </footer>
      {message && <p className="notice">{message}</p>}

      <nav className="bottom-nav" aria-label="Main menu">
        <button type="button" onClick={goHome}><span>🏠</span>Home</button>
        <button type="button" onClick={()=>{
          goHome();
          window.setTimeout(()=>document.getElementById('categories')?.scrollIntoView({behavior:'smooth',block:'center'}),100);
        }}><span>🗂️</span>Categories</button>
        <button type="button" onClick={()=>{setCartOpen(true);window.scrollTo(0,0);}}>
          <span>🛒</span>Cart{cartCount>0 && <b className="badge">{cartCount}</b>}
        </button>
        <button type="button" onClick={()=>setPage('tracking')}><span>📦</span>Track</button>
      </nav>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
