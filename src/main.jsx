import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const categories = ['All products', 'Audio', 'Desk', 'Accessories', 'Other'];
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value / 100);
const emptyForm = { name: '', category: 'Audio', description: '', price: '', image: '', keepPhoto: false };
const icons = { Audio: '🎧', Desk: '⌨️', Accessories: '🔌', Other: '📦' };

async function api(path, options = {}) {
  const { body, key, method = 'GET' } = options;
  const response = await fetch('/api' + path, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(key && { 'x-admin-key': key }) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Could not reach the server. Check that the API and MongoDB are running.');
  return data;
}

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('circuit-cart'));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch { return {}; }
}

function ProductPhoto({ product, revision }) {
  return product.hasPhoto
    ? <img src={'/api/products/' + product._id + '/photo?v=' + revision} alt={product.name} />
    : <span aria-hidden="true">{product.icon || icons[product.category]}</span>;
}

function App() {
  const [products, setProducts] = useState([]);
  const [config, setConfig] = useState({});
  const [revision, setRevision] = useState(0);
  const [category, setCategory] = useState(categories[0]);
  const [query, setQuery] = useState('');
  const [aiIds, setAiIds] = useState(null);
  const [cart, setCart] = useState(readCart);
  const [checkoutId, setCheckoutId] = useState('');
  const [view, setView] = useState('shop');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [adminKey, setAdminKey] = useState('');
  const [admin, setAdmin] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState('');
  const [order, setOrder] = useState(null);

  async function refresh() {
    setProducts(await api('/products'));
    setRevision(value => value + 1);
  }

  function page(next) {
    setView(next);
    setError('');
    setNotice('');
  }

  async function run(action) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function changeCart(id, qty) {
    setCheckoutId('');
    setCart(previous => {
      const next = { ...previous };
      if (qty > 0) next[id] = Math.min(10, qty);
      else delete next[id];
      return next;
    });
  }

  useEffect(() => {
    Promise.all([refresh(), api('/config').then(setConfig)])
      .catch(err => setError(err.message)).finally(() => setLoading(false));
    const params = new URLSearchParams(location.search);
    if (params.has('order')) {
      setView('order');
      const session = encodeURIComponent(params.get('session_id') || '');
      api('/orders/' + encodeURIComponent(params.get('order')) + '?session=' + session)
        .then(result => {
          setOrder(result);
          if (result.status === 'paid') setCart({});
        })
        .catch(err => setError(err.message));
    }
    if (params.has('canceled')) {
      setView('cart');
      setNotice('Stripe checkout was canceled. Your cart is still here.');
      history.replaceState(null, '', '/');
    }
  }, []);

  useEffect(() => { localStorage.setItem('circuit-cart', JSON.stringify(cart)); }, [cart]);

  const keyword = query.trim().toLowerCase();
  const matches = aiIds
    ? aiIds.map(id => products.find(product => product._id === id)).filter(Boolean)
    : products.filter(product => [product.name, product.category, product.description].join(' ').toLowerCase().includes(keyword));
  const visible = matches.filter(product => category === categories[0] || product.category === category);
  const lines = products.filter(product => cart[product._id]).map(product => ({ ...product, qty: cart[product._id] }));
  const count = lines.reduce((sum, item) => sum + item.qty, 0);
  const total = lines.reduce((sum, item) => sum + item.qty * item.price, 0);

  function aiSearch(event) {
    event.preventDefault();
    run(async () => {
      const result = await api('/search', { method: 'POST', body: { query: query.trim() } });
      setAiIds(result.ids);
      setCategory(categories[0]);
      setNotice(result.ids.length ? 'Showing AI-ranked matches.' : 'AI search found no matching products.');
    });
  }

  function checkout() {
    run(async () => {
      const id = checkoutId || crypto.randomUUID();
      setCheckoutId(id);
      const result = await api('/checkout', {
        method: 'POST',
        body: { id, items: lines.map(item => ({ id: item._id, qty: item.qty })) }
      });
      if (result.url) return location.assign(result.url);
      setOrder(result.order);
      setCart({});
      setCheckoutId('');
      page('order');
    });
  }

  function edit(product) {
    setEditing(product._id);
    setForm({ ...product, price: String(product.price / 100), image: '', keepPhoto: Boolean(product.hasPhoto) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function selectPhoto(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2097152) {
      setError('Choose a JPG, PNG or WebP up to 2 MB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { setForm(value => ({ ...value, image: reader.result })); setError(''); };
    reader.onerror = () => setError('The product photo could not be read.');
    reader.readAsDataURL(file);
  }

  function updateForm(event) {
    setForm(value => ({ ...value, [event.target.name]: event.target.value }));
  }

  function save(event) {
    event.preventDefault();
    run(async () => {
      await api('/admin/products' + (editing ? '/' + editing : ''), {
        method: editing ? 'PUT' : 'POST', key: adminKey,
        body: { ...form, price: Math.round(Number(form.price) * 100) }
      });
      setNotice(editing ? 'Product updated.' : 'Product added.');
      setForm(emptyForm);
      setEditing('');
      await refresh();
    });
  }

  return <>
    <header><div className="shell header-inner">
      <button className="brand" onClick={() => page('shop')}><span>ϟ</span> Circuit<span className="wordmark">Shop</span></button>
      <nav aria-label="Main navigation">
        <button onClick={() => page('shop')} aria-current={view === 'shop' ? 'page' : undefined}>Shop</button>
        <button onClick={() => page('admin')} aria-current={view === 'admin' ? 'page' : undefined}>Admin</button>
        <button className="cart-button" onClick={() => page('cart')}>Cart <b>{count}</b></button>
      </nav>
    </div></header>
    <main className="shell">
      {error && <p className="message error" role="alert">{error}</p>}
      {notice && <p className="message" role="status">{notice}</p>}
      {view === 'shop' && <>
        <section className="hero">
          <h1>Everyday tech,<br />better picked.</h1>
          <p>Find audio gear, desk essentials and accessories for your setup.</p>
          <a className="button primary" href="#catalog">Explore products ↓</a>
        </section>
        <section className="catalog" id="catalog">
          <div className="section-title"><h2>Shop the collection</h2><span>{visible.length} products</span></div>
          <form className="search" onSubmit={aiSearch}>
            <input aria-label="Search products" placeholder="Search products or try ‘audio under ₹2,000’" value={query} maxLength={200}
              onChange={event => { setQuery(event.target.value); setAiIds(null); setNotice(''); }} />
            <button className="primary" disabled={!config.ai || !query.trim() || busy} title={config.ai ? undefined : 'Configure an OpenAI API key to enable AI search'}>✦ AI search</button>
          </form>
          {!loading && config.ai === false && <p className="muted">Keyword search is available. Add an OpenAI key to enable AI search.</p>}
          <div className="filters" aria-label="Product categories">{categories.map(value =>
            <button key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>
          )}</div>
          {loading ? <p>Loading products…</p> : visible.length ? <div className="grid">{visible.map(product =>
            <article className="product" key={product._id}>
              <div className={'product-photo ' + product.category.toLowerCase()}><ProductPhoto product={product} revision={revision} /></div>
              <div className="product-info">
                <small>{product.category}</small>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <div className="product-bottom"><strong>{money(product.price)}</strong>
                  <button onClick={() => changeCart(product._id, (cart[product._id] || 0) + 1)} disabled={cart[product._id] >= 10}>
                    {cart[product._id] ? 'In cart · ' + cart[product._id] : '+ Add'}
                  </button>
                </div>
              </div>
            </article>
          )}</div> : <p className="message">{query ? 'No products matched your search.' : 'No products in this category yet.'}</p>}
        </section>
      </>}
      {view === 'cart' && <section className="panel">
        <h1>Your cart</h1>
        {!lines.length ? <><p>Your cart is empty.</p><button onClick={() => page('shop')}>Browse products</button></> : <>
          {lines.map(item => <div className="row" key={item._id}>
            <div><strong>{item.name}</strong><p>{money(item.price)} each</p></div>
            <div className="row-actions">
              <label>Qty <select value={item.qty} onChange={event => changeCart(item._id, Number(event.target.value))}>
                {Array.from({ length: 10 }, (_, index) => <option key={index}>{index + 1}</option>)}
              </select></label>
              <button onClick={() => changeCart(item._id, 0)}>Remove</button>
            </div>
          </div>)}
          <p className="total">Total <strong>{money(total)}</strong></p>
          <button className="primary" onClick={checkout} disabled={busy}>{busy ? 'Preparing checkout…' : config.stripe ? 'Stripe test checkout' : 'Place demo order'}</button>
          <p className="muted">{config.stripe ? 'Stripe test mode. Use a Stripe test card.' : 'Demo mode records a simulated order without taking payment.'}</p>
        </>}
      </section>}
      {view === 'order' && <section className="panel">
        <h1>{order?.status === 'pending' ? 'Payment pending' : order ? 'Order received' : 'Order status'}</h1>
        {order && <>
          <p>Order <code>{order._id}</code></p>
          {order.items.map(item => <div className="row" key={item.id}><span>{item.name} × {item.qty}</span><strong>{money(item.price * item.qty)}</strong></div>)}
          <p className="total">Total <strong>{money(order.total)}</strong></p>
          <p>{order.status === 'simulated' ? 'Simulated payment' : order.status === 'paid' ? 'Stripe test payment verified' : 'Awaiting Stripe test payment confirmation'}</p>
        </>}
        <button onClick={() => { history.replaceState(null, '', '/'); page('shop'); }}>Back to shop</button>
      </section>}
      {view === 'admin' && <section className="panel">
        <h1>Product admin</h1>
        {!admin ? <form className="fields" onSubmit={event => {
          event.preventDefault();
          run(async () => { await api('/admin', { key: adminKey }); setAdmin(true); });
        }}>
          <label>Admin key<input required type="password" value={adminKey} onChange={event => setAdminKey(event.target.value)} /></label>
          <button className="primary" disabled={busy}>Unlock admin</button>
        </form> : <>
          <h2>{editing ? 'Edit product' : 'Add product'}</h2>
          <form className="fields" onSubmit={save}>
            <div className="field-row">
              <label>Product name<input name="name" required maxLength={100} value={form.name} onChange={updateForm} /></label>
              <label>Category<select name="category" value={form.category} onChange={updateForm}>{categories.slice(1).map(value => <option key={value}>{value}</option>)}</select></label>
              <label>Price in ₹<input name="price" required type="number" min="1" max="100000" step="0.01" value={form.price} onChange={updateForm} /></label>
            </div>
            <label>Product photo<input key={editing + ':' + revision} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectPhoto} /></label>
            {(form.image || form.keepPhoto) && <div className="photo-preview"><img src={form.image || '/api/products/' + editing + '/photo?v=' + revision} alt="Product preview" />
              <button type="button" onClick={event => {
                const picker = event.currentTarget.form.querySelector('input[type=file]');
                picker.value = '';
                setForm(value => ({ ...value, image: '', keepPhoto: false }));
              }}>Remove photo</button></div>}
            <button type="button" disabled={busy || !config.ai || (!form.image && !form.keepPhoto)} onClick={() => run(async () => {
              let image = form.image;
              if (!image) {
                const response = await fetch('/api/products/' + editing + '/photo');
                if (!response.ok) throw new Error('Could not load the saved photo.');
                const blob = await response.blob();
                image = await new Promise((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(reader.result);
                  reader.onerror = reject;
                  reader.readAsDataURL(blob);
                });
              }
              const result = await api('/admin/describe', { method: 'POST', key: adminKey, body: { image, name: form.name, category: form.category } });
              setForm(value => ({ ...value, description: result.description }));
              setNotice('AI draft generated. Review it before saving.');
            })}>✦ Generate description</button>
            {config.ai === false && <p className="muted">Set the server OpenAI key to generate descriptions from photos.</p>}
            <label>Description<textarea name="description" required rows="4" maxLength={1200} value={form.description} onChange={updateForm} /></label>
            <div className="row-actions"><button className="primary" disabled={busy}>Save product</button>
              {editing && <button type="button" disabled={busy} onClick={() => { setEditing(''); setForm(emptyForm); }}>Cancel edit</button>}
            </div>
          </form>
          <h2>Manage catalog</h2>
          {products.map(product => <div className="row" key={product._id}><strong>{product.name}</strong><div className="row-actions">
            <button disabled={busy} onClick={() => edit(product)}>Edit</button>
            <button disabled={busy} onClick={() => {
              if (!confirm('Delete ' + product.name + '?')) return;
              run(async () => {
                await api('/admin/products/' + product._id, { method: 'DELETE', key: adminKey });
                if (editing === product._id) { setEditing(''); setForm(emptyForm); }
                await refresh();
                setNotice('Product deleted.');
              });
            }}>Delete</button>
          </div></div>)}
        </>}
      </section>}
    </main>
    <footer className="shell">Circuit Shop <span>Smart e-commerce demo</span></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
