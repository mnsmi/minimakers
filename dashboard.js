const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const titles = {
    home: ['Home', 'Welkom bij je webshopbeheer'],
    analyse: ['Analyse', 'Bestellingen en omzet analyseren'],
    reviews: ['Reviews', 'Klantbeoordelingen bekijken'],
    producten: ['Productbeheer', 'Producten van de webshop beheren'],
    instellingen: ['Firebase instellingen', 'Authenticatie en database configureren'],
    contact: ['Contact opnemen', 'Stuur een bericht naar ICT']
};

function go(view) {
    const target = $('#v-' + view);
    if (!target || !titles[view]) return;
    $$('[id^="v-"]').forEach(section => { section.hidden = true; });
    target.hidden = false;
    $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === view));
    $('#pageTitle').textContent = titles[view][0];
    $('#pageSub').textContent = titles[view][1];
    $('#sidebar').classList.remove('open');
    $('#sidebarOverlay').classList.remove('show');
    if (view === 'reviews') loadReviews();
}

$$('.nav-item').forEach(button => button.addEventListener('click', () => go(button.dataset.view)));
$$('[data-go]').forEach(button => button.addEventListener('click', () => go(button.dataset.go)));
$('#menuToggle')?.addEventListener('click', () => {
    $('#sidebar').classList.toggle('open');
    $('#sidebarOverlay').classList.toggle('show', $('#sidebar').classList.contains('open'));
});
$('#sidebarOverlay')?.addEventListener('click', () => {
    $('#sidebar').classList.remove('open');
    $('#sidebarOverlay').classList.remove('show');
});

let auth = null;
let db = null;

function showFirebaseError(message) {
    const error = $('#loginError');
    if (error) error.textContent = message;
}

if (window.firebase && window.MINIMAKERS_FIREBASE_CONFIG?.apiKey) {
    try {
        if (!firebase.apps.length) firebase.initializeApp(window.MINIMAKERS_FIREBASE_CONFIG);
        auth = firebase.auth();
        db = firebase.firestore();

        auth.onAuthStateChanged(user => {
            if (user) {
                $('#login-screen').hidden = true;
                $('#app').classList.add('ready');
                $('#userName').textContent = user.displayName || 'Admin';
                $('#userEmail').textContent = user.email || '';
                loadQuicklinks();
            } else {
                $('#app').classList.remove('ready');
                $('#login-screen').hidden = false;
                $('#userName').textContent = 'Admin';
                $('#userEmail').textContent = '';
                $('#quickGrid')?.querySelectorAll('.custom-quick').forEach(card => card.remove());
            }
        }, error => {
            console.error('Firebase-authenticatiecontrole mislukt:', error);
            showFirebaseError('Inloggen controleren is mislukt. Herlaad de pagina of probeer opnieuw.');
        });
    } catch (error) {
        console.error('Firebase initialiseren mislukt:', error);
        showFirebaseError('Firebase-configuratiefout: ' + error.message);
    }
} else {
    showFirebaseError('Firebase-configuratie ontbreekt. Plaats firebase-config.js naast dashboard.html en controleer of dit bestand de MINIMAKERS_FIREBASE_CONFIG bevat.');
}

$('#loginForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!auth) {
        showFirebaseError('Firebase is nog niet ingesteld. Controleer firebase-config.js.');
        return;
    }
    const button = $('#loginForm button[type="submit"], #loginForm button:not([type])');
    if (button) button.disabled = true;
    showFirebaseError('');
    try {
        await auth.signInWithEmailAndPassword($('#loginEmail').value.trim(), $('#loginPass').value);
        $('#loginPass').value = '';
    } catch (error) {
        console.error('Inloggen mislukt:', error);
        const messages = {
            'auth/invalid-credential': 'E-mailadres of wachtwoord is onjuist.',
            'auth/user-not-found': 'Dit account bestaat niet.',
            'auth/wrong-password': 'E-mailadres of wachtwoord is onjuist.',
            'auth/too-many-requests': 'Te veel inlogpogingen. Wacht even en probeer opnieuw.'
        };
        showFirebaseError(messages[error.code] || 'Inloggen mislukt: ' + error.message);
    } finally {
        if (button) button.disabled = false;
    }
});

$('#logoutBtn').addEventListener('click', async () => {
    if (!auth) return;
    try { await auth.signOut(); }
    catch (error) { showFirebaseError('Uitloggen mislukt: ' + error.message); }
});

// Original CSV analysis logic from the supplied dashboard, retained.
/* ========== CSV / DASHBOARD LOGIC (preserved) ========== */
const P = { dag: { n: 30, text: '30 dagen' }, week: { n: 12, text: '12 weken' }, maand: { n: 12, text: '12 maanden' }, jaar: { n: 5, text: '5 jaar' } };
const COLORS = ['Zwart', 'Wit', 'Rood', 'Groen', 'Oranje', 'Donkerblauw', 'Lichtblauw', 'Grijs', 'Bruin'];
const CATS = { Feestdagen: 'Feestdagen', fidgets: 'Fidgets & Toys', gadgets: 'Gadgets' };
let period = 'dag', metric = 'rev', orders = [], csv = null, shopHtml = '', added = 0;

const eur = v => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(Number(v) || 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (a, k) => a.reduce((t, x) => t + x[k], 0);

function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const first = text.split(/\r?\n/)[0];
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); f = '';
      if (row.some(x => x !== '')) rows.push(row);
      row = [];
    } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); if (row.some(x => x !== '')) rows.push(row); }
  return rows;
}

function parseDate(s, mdy) {
  s = String(s || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4] || 0, +m[5] || 0);
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/);
  if (m) {
    const a = +m[1], b = +m[2];
    return new Date(+m[3], (mdy ? a : b) - 1, mdy ? b : a, +m[4] || 0, +m[5] || 0);
  }
  const t = Date.parse(s);
  return isNaN(t) ? null : new Date(t);
}

function applyCSV() {
  const H = csv.headers;
  const find = re => H.findIndex(x => re.test(x));
  const di = +$('#dateCol').value;
  const ii = find(/orderitems|items|producten/i);
  const ti = find(/total|totaal|bedrag|amount/i);
  const mdy = $('#dateFmt').value === 'mdy';
  orders = [];
  for (const row of csv.rows) {
    const d = parseDate(row[di], mdy);
    if (!d || isNaN(d)) continue;
    let total = ti >= 0 ? parseFloat(String(row[ti] || '').replace(',', '.')) : 0;
    const items = [];
    if (ii >= 0 && row[ii]) {
      try {
        const raw = row[ii];
        let parsed;
        try { parsed = JSON.parse(raw); } catch { parsed = null; }
        if (Array.isArray(parsed)) {
          for (const it of parsed) {
            const name = it.name || it.Name || it.product || it.title || 'Onbekend';
            const price = parseFloat(it.price || it.Price || it.prijs || 0) || 0;
            const qty = parseInt(it.quantity || it.qty || it.aantal || 1, 10) || 1;
            items.push({ name, price, quantity: qty });
          }
        } else {
          // fallback simple split
          const parts = String(raw).split(/[;|]/).map(s => s.trim()).filter(Boolean);
          for (const p of parts) {
            const m = p.match(/(.+?)\s*[x×]\s*(\d+)/i) || [null, p, 1];
            items.push({ name: m[1].trim(), price: 0, quantity: +m[2] || 1 });
          }
        }
      } catch {}
    }
    if (!total && items.length) total = items.reduce((a, b) => a + b.price * b.quantity, 0);
    orders.push({ created_at: d, total: total || 0, items });
  }
  $('#loadNote').textContent = `${orders.length} bestellingen geladen.`;
  $('#demoBanner').hidden = true;
  try { localStorage.setItem('mm_csv', JSON.stringify({ headers: csv.headers, rows: csv.rows })); } catch {}
  render();
}

function loadCSVText(text, save) {
  const rows = parseCSV(text);
  if (rows.length < 2) return alert('Geen geldige CSV gevonden.');
  const headers = rows[0].map(h => String(h).trim());
  csv = { headers, rows: rows.slice(1) };
  const sel = $('#dateCol');
  sel.innerHTML = headers.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('');
  const di = headers.findIndex(h => /datum|date|created|tijd/i.test(h));
  if (di >= 0) sel.value = di;
  if (save !== false) applyCSV();
  else {
    // restore from storage
    applyCSV();
  }
}

$('#csvFile').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => loadCSVText(r.result, true);
  r.readAsText(f);
};

$('#dateCol').onchange = () => { if (csv) applyCSV(); };
$('#dateFmt').onchange = () => { if (csv) applyCSV(); };

function bucketKey(d, p) {
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
  if (p === 'dag') return `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (p === 'week') {
    const t = new Date(d); t.setHours(0, 0, 0, 0);
    t.setDate(t.getDate() + 3 - (t.getDay() + 6) % 7);
    const w1 = new Date(t.getFullYear(), 0, 4);
    const w = 1 + Math.round(((t - w1) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7);
    return `${t.getFullYear()}-W${String(w).padStart(2, '0')}`;
  }
  if (p === 'maand') return `${y}-${String(m + 1).padStart(2, '0')}`;
  return String(y);
}

function labelFor(k, p) {
  if (p === 'dag') {
    const [y, m, d] = k.split('-');
    return `${+d}/${+m}`;
  }
  if (p === 'week') return k.replace(/^\d+-W/, 'W');
  if (p === 'maand') {
    const months = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    const [y, m] = k.split('-');
    return months[+m - 1] || k;
  }
  return k;
}

function render() {
  if (!orders.length) {
    $('#dash').hidden = true;
    return;
  }
  $('#dash').hidden = false;
  const conf = P[period];
  const now = new Date();
  const buckets = {};
  const keys = [];
  for (let i = conf.n - 1; i >= 0; i--) {
    const d = new Date(now);
    if (period === 'dag') d.setDate(d.getDate() - i);
    else if (period === 'week') d.setDate(d.getDate() - i * 7);
    else if (period === 'maand') d.setMonth(d.getMonth() - i);
    else d.setFullYear(d.getFullYear() - i);
    const k = bucketKey(d, period);
    if (!buckets[k]) { buckets[k] = { rev: 0, qty: 0, orders: 0 }; keys.push(k); }
  }
  const cutoff = new Date(now);
  if (period === 'dag') cutoff.setDate(cutoff.getDate() - conf.n);
  else if (period === 'week') cutoff.setDate(cutoff.getDate() - conf.n * 7);
  else if (period === 'maand') cutoff.setMonth(cutoff.getMonth() - conf.n);
  else cutoff.setFullYear(cutoff.getFullYear() - conf.n);

  let totalRev = 0, totalQty = 0, totalOrders = 0;
  const productMap = {};
  for (const o of orders) {
    if (o.created_at < cutoff) continue;
    totalRev += o.total;
    totalOrders++;
    const k = bucketKey(o.created_at, period);
    if (buckets[k]) {
      buckets[k].rev += o.total;
      buckets[k].orders++;
    }
    for (const it of o.items) {
      totalQty += it.quantity;
      if (buckets[k]) buckets[k].qty += it.quantity;
      if (!productMap[it.name]) productMap[it.name] = { name: it.name, qty: 0, rev: 0 };
      productMap[it.name].qty += it.quantity;
      productMap[it.name].rev += it.price * it.quantity;
    }
  }

  $('#kpis').innerHTML = `
    <div><strong>${eur(totalRev)}</strong><span>Omzet (${conf.text})</span></div>
    <div><strong>${totalOrders}</strong><span>Bestellingen</span></div>
    <div><strong>${totalQty}</strong><span>Producten verkocht</span></div>
    <div><strong>${totalOrders ? eur(totalRev / totalOrders) : eur(0)}</strong><span>Gem. orderwaarde</span></div>
  `;

  const vals = keys.map(k => metric === 'rev' ? buckets[k].rev : buckets[k].qty);
  const max = Math.max(...vals, 1);
  $('#chartTitle').textContent = metric === 'rev' ? `Omzet · ${conf.text}` : `Aantal verkocht · ${conf.text}`;
  $('#chart').innerHTML = `<div class="ymax">${metric === 'rev' ? eur(max) : max}</div>` +
    keys.map((k, i) => {
      const h = Math.max(2, (vals[i] / max) * 100);
      return `<div class="col"><div class="barwrap"><div class="bar" style="height:${h}%"></div></div><span>${labelFor(k, period)}</span></div>`;
    }).join('');

  const best = Object.values(productMap).sort((a, b) => b.qty - a.qty).slice(0, 8);
  const maxQ = best[0] ? best[0].qty : 1;
  $('#bestTitle').textContent = `Bestsellers · ${conf.text}`;
  $('#best').innerHTML = best.length
    ? best.map(p => `
      <div class="best-row">
        <span>${esc(p.name)}</span>
        <div class="track"><div class="fill" style="width:${(p.qty / maxQ) * 100}%"></div></div>
        <b>${p.qty}×</b>
      </div>`).join('')
    : '<p class="muted">Nog geen productdata in deze periode.</p>';
}

$$('#periodTabs button').forEach(b => {
  b.onclick = () => {
    period = b.dataset.p;
    $$('#periodTabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
    render();
  };
});
$$('#metricTabs button').forEach(b => {
  b.onclick = () => {
    metric = b.dataset.m;
    $$('#metricTabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
    render();
  };
});

$('#demoBtn').onclick = () => {
  const list = [['Multiclicker', 2.5], ['Hexagon Fidget', 2.5], ['Joy Fidget', 1.5], ['Infinity Cube', 2], ['Christmas Tree', 2.5], ['Sinterklaas Bowl', 5], ['Phone Holder', 1.5], ['Key Organizer', 10], ['Pringles Tray', 5], ['Egg Seperator', 2.5]];
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  orders = [];
  for (let i = 0; i < 260; i++) {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(r() * r() * 500));
    const count = 1 + Math.floor(r() * 3);
    const items = [];
    for (let k = 0; k < count; k++) {
      const p = list[Math.floor(r() * r() * list.length)];
      items.push({ name: p[0], price: p[1], quantity: 1 + Math.floor(r() * 2) });
    }
    orders.push({ created_at: d, total: items.reduce((a, b) => a + b.price * b.quantity, 0), items });
  }
  $('#demoBanner').hidden = false;
  $('#loadNote').textContent = '';
  render();
};

try {
  const saved = localStorage.getItem('mm_csv');
  if (saved) {
    const data = JSON.parse(saved);
    csv = data;
    const sel = $('#dateCol');
    sel.innerHTML = data.headers.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('');
    const di = data.headers.findIndex(h => /datum|date|created|tijd/i.test(h));
    if (di >= 0) sel.value = di;
    applyCSV();
  }
} catch (e) {}


function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function stars(n){n=Math.max(0,Math.min(5,Number(n)||0));return '★'.repeat(n)+'☆'.repeat(5-n);}
async function loadReviews(){
 const el=$('#reviewsList'),status=$('#reviewsStatus');
 if(!db){status.textContent='Firestore is niet beschikbaar. Controleer firebase-config.js.';return;}
 if(!auth?.currentUser){status.textContent='Log in als beheerder om reviews te bekijken.';return;}
 status.textContent='Reviews laden…';el.innerHTML='';
 try{
  const snap=await db.collection('reviews').orderBy('createdAt','desc').get();
  status.textContent=snap.empty?'Er zijn nog geen reviews.':snap.size+' review(s) gevonden.';
  snap.forEach(doc=>{
   const r=doc.data(),card=document.createElement('article');card.className='review-card';
   const date=r.createdAt?.toDate?r.createdAt.toDate():new Date(r.date||Date.now());
   const name=document.createElement('b');name.textContent=r.name||'Anoniem';
   const meta=document.createElement('div');meta.className='review-meta';meta.textContent=date.toLocaleDateString('nl-NL')+' · '+stars(r.rating);
   const top=document.createElement('div');top.className='review-card-top';const who=document.createElement('div');who.append(name,meta);top.append(who);
   const body=document.createElement('div');body.className='review-text';body.textContent=r.text||'';
   const actions=document.createElement('div');actions.className='review-actions';
   const button=document.createElement('button');button.type='button';button.className='btn btn-danger';button.dataset.delete=doc.id;button.textContent='Review verwijderen';actions.append(button);
   card.append(top,body,actions);el.append(card);
  });
 }catch(error){status.textContent='Reviews laden mislukt: '+error.message+' Controleer of de admin in firestore.rules is toegestaan.';}
}
$('#reviewsList').addEventListener('click',async event=>{
 const button=event.target.closest('button[data-delete]');if(!button)return;
 if(!db||!auth?.currentUser){$('#reviewsStatus').textContent='Je bent niet ingelogd. Log opnieuw in als beheerder.';return;}
 if(!confirm('Weet je zeker dat je deze review definitief wilt verwijderen?'))return;
 const original=button.textContent;button.disabled=true;button.textContent='Verwijderen…';
 try{
  await db.collection('reviews').doc(button.dataset.delete).delete();
  await loadReviews();
  $('#reviewsStatus').textContent='Review succesvol verwijderd.';
 }catch(error){button.disabled=false;button.textContent=original;$('#reviewsStatus').textContent='Verwijderen mislukt: '+error.message+' Controleer de Firestore-regels en het admin-e-mailadres.';}
});
$('#refreshReviews').addEventListener('click',loadReviews);

// Productstudio — werkt rechtstreeks op de echte webshopstructuur en laat alle overige dashboardmodules ongemoeid.
(() => {
 const $p = s => document.querySelector(s);
 const $$p = s => [...document.querySelectorAll(s)];
 const state = {
  doc:null, originalHtml:'', fileName:'index.html', products:[], selected:new Set(),
  categories:[], categoryLabels:{}, categoryOrder:[], filament:[], assets:{},
  editing:null, editorImages:[], editorVariants:[], editorTab:'general',
  view:'table', history:[], historyIndex:-1, manager:null, dirty:false, autosaveTimer:null
 };
 const defaultFilament=[
  {name:'Zwart',hex:'#202124'},{name:'Wit',hex:'#f5f5f2'},{name:'Rood',hex:'#e53935'},
  {name:'Lichtgroen',hex:'#8bc34a'},{name:'Oranje',hex:'#ff9800'},{name:'Donkerblauw',hex:'#173a70'},
  {name:'Lichtblauw',hex:'#64b5f6'},{name:'Grijs',hex:'#9e9e9e'},{name:'Bruin',hex:'#795548'}
 ];
 const euro=v=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(Number(v)||0);
 const safeText=v=>String(v??'');
 const esc=v=>safeText(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const validAssetPath=v=>/^(https?:\/\/[^\s]+|\/?[A-Za-z0-9_./-]+)$/i.test(String(v||''))&&!String(v||'').split('/').includes('..')&&!String(v||'').includes('\\');
 const slug=v=>safeText(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'product';
 const uniqueId=()=>{const used=new Set(getCards().map(c=>c.querySelector('.add-to-cart-btn')?.dataset.id).filter(Boolean));let n=1;while(used.has(String(n)))n++;return String(n);};
 const getGrid=()=>state.doc?.querySelector('.products-grid');
 const getCards=()=>getGrid()?[...getGrid().querySelectorAll(':scope > .product-card')]:[];
 const imagePath=card=>card.querySelector('.product-image')?.getAttribute('src')||'';
 function plainDescription(card){
  const node=card.querySelector('.product-description');if(!node)return '';
  const copy=node.cloneNode(true);copy.querySelectorAll('.eco-tag').forEach(x=>x.remove());return copy.textContent.trim();
 }
 function getVariantGroups(card){
  return [...card.querySelectorAll('.color-select-group .color-select')].flatMap(group=>{
   const select=group.querySelector('select.select-box,select,input.select-box');
   if(!select)return [];
   const label=group.querySelector('label')?.textContent.trim().replace(/^\d+\.\s*/,'')||select.dataset.colorLabel||'Variant';
   return [{name:label,type:select.dataset.inputType|| (select.tagName==='INPUT'?'text':'dropdown'),required:select.required!==false,defaultValue:select.value||select.options?.[0]?.value||'',options:[...(select.options||[])].map(o=>({label:o.textContent.trim(),value:o.value||o.textContent.trim(),hex:o.dataset.colorHex||''}))}];
  });
 }
 function dataFromCard(card,index){
  const cart=card.querySelector('.add-to-cart-btn'), price=Number(String(cart?.dataset.price??'').replace(',','.'))||0;
  const title=card.querySelector('.product-title')?.textContent.trim()||'';
  const badge=card.querySelector('.badge')?.textContent.trim()||'';
  const image=imagePath(card);
  let images=[];try{images=JSON.parse(card.dataset.mmImages||'[]');}catch{}
  if(!images.length&&image)images=[{src:image,alt:card.querySelector('.product-image')?.alt||title,primary:true}];
  return {
   id:cart?.dataset.id||card.dataset.productId||'',cartImage:cart?.dataset.image||image,
   name:title,price,priceLabel:card.querySelector('.price-tag,.product-price')?.textContent.trim()||euro(price),
   comparePrice:card.dataset.comparePrice||'',shortDescription:card.dataset.shortDescription||'',
   description:plainDescription(card),category:card.dataset.category||'',
   image,images,variants:getVariantGroups(card),badge,
   active:!card.hidden&&!card.hasAttribute('hidden'),featured:card.dataset.featured==='true',
   isNew:card.dataset.new==='true'||/new|nieuw/i.test(badge),popular:card.dataset.popular==='true'||/populair/i.test(badge),
   soldOut:card.dataset.soldOut==='true',searchable:true,
   order:Number(card.dataset.order??index),modified:Number(card.dataset.modified)||0,
   card
  };
 }
 function categoryInfo(){
  const grid=getGrid();if(!grid)return;
  let current='';
  [...grid.children].forEach(child=>{
   if(child.classList?.contains('category-header')){
    const nextCard=child.nextElementSibling?.classList?.contains('product-card')?child.nextElementSibling:null;
    current=nextCard?.dataset.category||'';
    if(current){state.categoryLabels[current]=child.querySelector('h2')?.textContent.trim()||current;}
   }
  });
  const found=[...new Set(getCards().map(c=>c.dataset.category).filter(Boolean))];
  state.categories=found;
  state.categoryOrder=[...found];
  found.forEach(c=>{if(!state.categoryLabels[c])state.categoryLabels[c]=c;});
 }
 function refreshProductData(){state.products=getCards().map(dataFromCard);}
 function parseCategories(){
  categoryInfo();
  const select=state.doc.querySelector('#category-select');
  if(select){[...select.options].forEach(o=>{if(o.value&&o.value!=='alle'&&!state.categoryLabels[o.value])state.categoryLabels[o.value]=o.textContent.trim();});}
  const colors=new Map();
  getCards().forEach(card=>getVariantGroups(card).forEach(group=>group.options.forEach(o=>{
   if(!colors.has(o.value))colors.set(o.value,{name:o.label||o.value,hex:defaultFilament.find(c=>c.name.toLowerCase()===o.value.toLowerCase())?.hex||'#9e9e9e'});
  })));
  state.filament=[...colors.values()];
  if(!state.filament.length)state.filament=defaultFilament.map(x=>({...x}));
 }
 function renderSummary(){
  const cards=state.products, variants=cards.filter(p=>p.variants.length).length, images=cards.filter(p=>p.image).length;
  const kpis=[['inventory_2',cards.length,'Producten'],['category',state.categories.length,'Categorieën'],['image',images,'Met afbeelding'],['tune',variants,'Met varianten']];
  $p('#productKpis').innerHTML=kpis.map(([ico,n,label])=>`<div class="product-kpi"><span class="material-symbols-outlined">${ico}</span><strong>${n}</strong><span>${label}</span></div>`).join('');
  $p('#analysisSummary').hidden=false;
  $p('#analysisSummary').innerHTML=`<strong>Analyse voltooid</strong><span>${cards.length} producten</span><span>${state.categories.length} categorieën</span><span>${images} afbeeldingen</span><span>${variants} met varianten</span>`;
  $p('#productCount').textContent=`${cards.length} producten herkend in ${state.fileName}`;
 }
 function refreshCategorySelects(){
  const options=state.categories.map(c=>`<option value="${esc(c)}">${esc(state.categoryLabels[c]||c)}</option>`).join('');
  $p('#categoryFilter').innerHTML='<option value="all">Alle categorieën</option>'+options;
  $p('#bulkCategory').innerHTML='<option value="">Categorie wijzigen…</option>'+options;
  $p('#categorySuggestions').innerHTML=options;
 }
 function visibleProducts(){
  let list=[...state.products],q=$p('#productSearch').value.trim().toLowerCase(),filter=$p('#productFilter').value,cat=$p('#categoryFilter').value;
  if(q)list=list.filter(p=>[p.name,p.id,p.category,p.description].join(' ').toLowerCase().includes(q));
  if(cat!=='all')list=list.filter(p=>p.category===cat);
  if(filter==='active')list=list.filter(p=>p.active);
  if(filter==='hidden')list=list.filter(p=>!p.active);
  if(filter==='no-image')list=list.filter(p=>!p.image);
  if(filter==='no-description')list=list.filter(p=>!p.description);
  if(filter==='variants')list=list.filter(p=>p.variants.length>0);
  const sort=$p('#productSort').value;
  if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'nl'));
  if(sort==='price-asc')list.sort((a,b)=>a.price-b.price);
  if(sort==='price-desc')list.sort((a,b)=>b.price-a.price);
  if(sort==='category')list.sort((a,b)=>a.category.localeCompare(b.category,'nl')||a.name.localeCompare(b.name,'nl'));
  if(sort==='modified')list.sort((a,b)=>b.modified-a.modified);
  if(sort==='order')list.sort((a,b)=>a.order-b.order);
  return list;
 }
 function actionButton(label,action,icon,kind=''){
  const b=document.createElement('button');b.type='button';b.className='table-action '+kind;b.dataset.productAction=action;b.title=label;b.setAttribute('aria-label',label);
  const i=document.createElement('span');i.className='material-symbols-outlined';i.textContent=icon;b.append(i);return b;
 }
 function renderProductList(){
  if(!state.doc)return;
  refreshProductData();renderSummary();refreshCategorySelects();
  const list=visibleProducts(),tbody=$p('#productsBody'),cards=$p('#productsCards');
  tbody.replaceChildren();cards.replaceChildren();
  list.forEach(product=>{
   const tr=document.createElement('tr');tr.dataset.productId=product.id;
   const check=document.createElement('input');check.type='checkbox';check.checked=state.selected.has(product.id);check.dataset.selectProduct=product.id;check.setAttribute('aria-label',product.name+' selecteren');
   const tdCheck=document.createElement('td');tdCheck.append(check);
   const tdImg=document.createElement('td'),img=document.createElement('img');img.className='table-product-image';img.src=product.image;img.alt=product.name;img.onerror=()=>img.classList.add('image-missing');tdImg.append(img);
   const tdName=document.createElement('td'),name=document.createElement('strong'),meta=document.createElement('small');name.textContent=product.name||'Naamloos product';meta.textContent='ID '+(product.id||'—');tdName.append(name,meta);
   const tdCat=document.createElement('td');tdCat.textContent=state.categoryLabels[product.category]||product.category||'—';
   const tdPrice=document.createElement('td');tdPrice.textContent=euro(product.price);
   const tdVars=document.createElement('td');tdVars.textContent=product.variants.length?`${product.variants.length} groep(en)`:'—';
   const tdStatus=document.createElement('td'),status=document.createElement('span');status.className='status-pill '+(product.active?'status-active':'status-hidden');status.textContent=product.active?'Actief':'Verborgen';tdStatus.append(status);
   const tdActions=document.createElement('td'),actions=document.createElement('div');actions.className='table-actions';
   actions.append(actionButton('Bewerken','edit','edit'),actionButton('Dupliceren','duplicate','content_copy'),actionButton('Verwijderen','delete','delete','danger'));tdActions.append(actions);
   [tdCheck,tdImg,tdName,tdCat,tdPrice,tdVars,tdStatus,tdActions].forEach(td=>tr.append(td));tbody.append(tr);
   const card=document.createElement('article');card.className='product-admin-card';card.dataset.productId=product.id;
   const cimg=document.createElement('img');cimg.className='admin-card-image';cimg.src=product.image;cimg.alt=product.name;cimg.onerror=()=>cimg.classList.add('image-missing');
   const body=document.createElement('div');body.className='admin-card-body';
   const h=document.createElement('h3');h.textContent=product.name;const info=document.createElement('p');info.textContent=`${euro(product.price)} · ${state.categoryLabels[product.category]||product.category} · ${product.variants.length} variantgroep(en)`;
   const badge=document.createElement('span');badge.className='status-pill '+(product.active?'status-active':'status-hidden');badge.textContent=product.active?'Actief':'Verborgen';
   const cardActions=document.createElement('div');cardActions.className='table-actions';cardActions.append(actionButton('Bewerken','edit','edit'),actionButton('Dupliceren','duplicate','content_copy'),actionButton('Verwijderen','delete','delete','danger'));
   body.append(h,info,badge,cardActions);card.prepend(cimg);card.append(body);cards.append(card);
  });
  $p('#productsTableWrap').hidden=state.view!=='table';cards.hidden=state.view!=='cards';
  $p('#productsEmpty').hidden=list.length>0;
  $p('#selectAllProducts').checked=list.length>0&&list.every(p=>state.selected.has(p.id));
  updateBulkBar();
 }
 function updateBulkBar(){
  $p('#bulkBar').hidden=state.selected.size===0;
  $p('#selectedCount').textContent=state.selected.size;
 }
 function rebuildCategoryHeaders(){
  const grid=getGrid();if(!grid)return;
  const allCards=[...grid.querySelectorAll('.product-card')];
  const other=[...grid.children].filter(n=>!n.classList.contains('product-card')&&!n.classList.contains('category-header'));
  grid.querySelectorAll('.product-card,.category-header').forEach(n=>n.remove());
  const ordered=[...state.categoryOrder.filter(c=>state.categories.includes(c)),...state.categories.filter(c=>!state.categoryOrder.includes(c))];
  ordered.forEach(cat=>{
   const group=allCards.filter(card=>card.dataset.category===cat).sort((a,b)=>(Number(a.dataset.order)||0)-(Number(b.dataset.order)||0));if(!group.length)return;
   const header=state.categoryHeaderTemplates?.[cat]?.cloneNode(true)||document.createElement('div');
   header.classList.add('category-header');
   if(!header.querySelector('h2')){const h=state.doc.createElement('h2');header.append(h);}
   header.querySelector('h2').textContent=state.categoryLabels[cat]||cat;
   if(!header.querySelector('.category-line')){const line=state.doc.createElement('div');line.className='category-line';header.append(line);}
   grid.append(header,...group);
  });
  other.forEach(n=>grid.append(n));
 }
 function markDirty(){
  state.dirty=true;$p('#autosaveStatus').innerHTML='<span class="material-symbols-outlined">edit</span> Niet-opgeslagen wijzigingen';
  clearTimeout(state.autosaveTimer);state.autosaveTimer=setTimeout(saveLocal,500);
 }
 function snapshot(){
  return {html:state.doc?.documentElement.outerHTML||'',assets:structuredCloneSafe(state.assets),categories:[...state.categories],labels:{...state.categoryLabels},order:[...state.categoryOrder],filament:structuredCloneSafe(state.filament)};
 }
 function structuredCloneSafe(v){return JSON.parse(JSON.stringify(v??{}));}
 function pushHistory(){
  if(!state.doc)return;
  const snap=snapshot();state.history=state.history.slice(0,state.historyIndex+1);state.history.push(snap);
  if(state.history.length>40)state.history.shift();
  state.historyIndex=state.history.length-1;updateHistoryButtons();
 }
 function restoreSnapshot(snap){
  state.doc=new DOMParser().parseFromString(snap.html,'text/html');state.assets=structuredCloneSafe(snap.assets);
  state.categories=[...snap.categories];state.categoryLabels={...snap.labels};state.categoryOrder=[...snap.order];state.filament=structuredCloneSafe(snap.filament);
  renderProductList();renderManagers();updatePreview();markDirty();
 }
 function updateHistoryButtons(){
  $p('#undoProduct').disabled=state.historyIndex<=0;$p('#redoProduct').disabled=state.historyIndex>=state.history.length-1;
 }
 function undoRedo(direction){
  const next=state.historyIndex+direction;if(next<0||next>=state.history.length)return;
  state.historyIndex=next;restoreSnapshot(state.history[next]);updateHistoryButtons();
 }
 function openEditor(productId=null){
  state.editing=productId;
  const p=productId?state.products.find(x=>x.id===productId):null;
  if(productId&&!p)return;
  $p('#editorTitle').textContent=p?'Product bewerken':'Nieuw product toevoegen';
  $p('#editorSubtitle').textContent=p?`Product-ID ${p.id}`:'Nieuw product aan je webshop toevoegen';
  $p('#pName').value=p?.name||'';
  $p('#pId').value=p?.id||uniqueId();
  $p('#pPrice').value=p?.price??'';
  $p('#pPriceLabel').value=p?.priceLabel||'';
  $p('#pComparePrice').value=p?.comparePrice||'';
  $p('#pPriceLabel').value=p?.priceLabel||'';
  $p('#pCategory').value=p?.category||state.categories[0]||'Gadgets';
  $p('#pOrder').value=p?.order??state.products.length;
  $p('#pShortDescription').value=p?.shortDescription||'';
  $p('#pDescription').value=p?.description||'';
  $p('#pBadge').value=p?.badge||'';
  $p('#pImage').value=p?.image||'';
  $p('#pActive').checked=p?.active??true;$p('#pFeatured').checked=p?.featured??false;
  $p('#pNew').checked=p?.isNew??false;$p('#pPopular').checked=p?.popular??false;
  $p('#pSoldOut').checked=p?.soldOut??false;
  state.editorImages=structuredCloneSafe(p?.images||[]);
  state.editorVariants=structuredCloneSafe(p?.variants||[]);
  renderImageManager();renderVariantGroups();setEditorTab('general');
  $p('#editorValidation').textContent='';$p('#productModal').hidden=false;
  document.body.classList.add('modal-open');updatePreview();$p('#pName').focus();
 }
 function closeEditor(){
  $p('#productModal').hidden=true;document.body.classList.remove('modal-open');state.editing=null;
 }
 function setEditorTab(tab){
  state.editorTab=tab;
  $$p('[data-editor-tab]').forEach(b=>b.classList.toggle('active',b.dataset.editorTab===tab));
  $$p('[data-editor-panel]').forEach(p=>p.classList.toggle('active',p.dataset.editorPanel===tab));
 }
 function renderImageManager(){
  const wrap=$p('#imageManager');wrap.replaceChildren();
  if(!state.editorImages.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='Nog geen afbeeldingen toegevoegd.';wrap.append(empty);return;}
  state.editorImages.forEach((image,index)=>{
   const item=document.createElement('div');item.className='image-manager-item';item.draggable=true;item.dataset.imageIndex=index;
   const img=document.createElement('img');img.src=image.preview||image.dataUrl||image.src;img.alt=image.alt||'Productafbeelding';
   const info=document.createElement('div'),name=document.createElement('strong'),alt=document.createElement('input');name.textContent=image.src||`Afbeelding ${index+1}`;alt.value=image.alt||'';alt.placeholder='Alternatieve tekst';alt.addEventListener('input',()=>{state.editorImages[index].alt=alt.value;});
   const primary=document.createElement('button');primary.type='button';primary.className='btn btn-ghost';primary.textContent=image.primary?'Hoofdafbeelding':'Instellen als hoofdafbeelding';primary.addEventListener('click',()=>{state.editorImages.forEach((x,i)=>x.primary=i===index);$p('#pImage').value=state.editorImages[index].src;renderImageManager();});
   const remove=document.createElement('button');remove.type='button';remove.className='btn btn-danger';remove.textContent='Verwijderen';remove.addEventListener('click',()=>{state.editorImages.splice(index,1);if(state.editorImages.length&&!state.editorImages.some(x=>x.primary))state.editorImages[0].primary=true;$p('#pImage').value=state.editorImages.find(x=>x.primary)?.src||'';renderImageManager();});
   info.append(name,alt,primary,remove);item.append(img,info);
   item.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',String(index));});
   item.addEventListener('dragover',e=>e.preventDefault());
   item.addEventListener('drop',e=>{e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain'));if(!Number.isInteger(from)||from===index)return;const [moved]=state.editorImages.splice(from,1);state.editorImages.splice(index,0,moved);renderImageManager();});
   wrap.append(item);
  });
 }
 function renderVariantGroups(){
  const wrap=$p('#variantGroups');wrap.replaceChildren();
  if(!state.editorVariants.length){const p=document.createElement('p');p.className='empty-inline';p.textContent='Dit product heeft nog geen varianten. Voeg een variantgroep toe, bijvoorbeeld Kleur of Hoofdkleur.';wrap.append(p);}
  state.editorVariants.forEach((group,index)=>{
   const box=document.createElement('div');box.className='variant-group-card';
   const top=document.createElement('div');top.className='variant-group-head';
   const name=document.createElement('input');name.value=group.name||'';name.placeholder='Naam variantgroep';name.addEventListener('input',()=>{group.name=name.value;updatePreview();});
   const type=document.createElement('select');[['dropdown','Dropdown'],['swatches','Kleurbolletjes'],['buttons','Selectieknoppen'],['text','Tekstinvoer']].forEach(([v,l])=>{const o=document.createElement('option');o.value=v;o.textContent=l;type.append(o);});type.value=group.type||'dropdown';type.addEventListener('change',()=>{group.type=type.value;updatePreview();});
   const required=document.createElement('label');required.className='inline-check';const req=document.createElement('input');req.type='checkbox';req.checked=group.required!==false;req.addEventListener('change',()=>{group.required=req.checked;updatePreview();});required.append(req,document.createTextNode('Verplicht'));
   const del=document.createElement('button');del.type='button';del.className='btn btn-danger';del.textContent='Verwijderen';del.addEventListener('click',()=>{state.editorVariants.splice(index,1);renderVariantGroups();});
   top.append(name,type,required,del);box.append(top);
   const options=document.createElement('div');options.className='variant-options';
   (group.options||[]).forEach((option,oi)=>{
    const row=document.createElement('div');row.className='variant-option-row';
    const value=document.createElement('input');value.value=option.value;value.placeholder='Optiewaarde';value.addEventListener('input',()=>{option.value=value.value;option.label=value.value;updatePreview();});
    const label=document.createElement('input');label.value=option.label||option.value;label.placeholder='Weergavenaam';label.addEventListener('input',()=>{option.label=label.value;updatePreview();});
    const def=document.createElement('input');def.type='radio';def.name='variant-default-'+index;def.checked=(group.defaultValue||group.options?.[0]?.value)===option.value;def.title='Standaardwaarde';def.addEventListener('change',()=>group.defaultValue=option.value);
    const rm=document.createElement('button');rm.type='button';rm.className='icon-button';rm.innerHTML='<span class="material-symbols-outlined">close</span>';rm.addEventListener('click',()=>{group.options.splice(oi,1);if(group.defaultValue===option.value)group.defaultValue=group.options[0]?.value||'';renderVariantGroups();});
    row.append(value,label,def,rm);options.append(row);
   });
   const controls=document.createElement('div');controls.className='variant-group-controls';
   const add=document.createElement('button');add.type='button';add.className='btn btn-ghost';add.textContent='+ Optie toevoegen';add.addEventListener('click',()=>{group.options.push({value:'Nieuwe optie',label:'Nieuwe optie'});renderVariantGroups();});
   const useColors=document.createElement('button');useColors.type='button';useColors.className='btn btn-ghost';useColors.textContent='Filamentkleuren gebruiken';useColors.addEventListener('click',()=>{group.options=state.filament.map(c=>({value:c.name,label:c.name,hex:c.hex}));group.defaultValue=group.options[0]?.value||'';group.type='swatches';renderVariantGroups();});
   controls.append(add,useColors);box.append(options,controls);wrap.append(box);
  });
  if(!$p('#productModal').hidden)updatePreview();
 }
 function safeSvg(fileText){
  const parsed=new DOMParser().parseFromString(fileText,'image/svg+xml'),root=parsed.documentElement;
  if(root.nodeName.toLowerCase()!=='svg'||parsed.querySelector('parsererror'))throw new Error('Dit SVG-bestand is ongeldig.');
  root.querySelectorAll('script,style,foreignObject,iframe,object,embed').forEach(n=>n.remove());
  root.querySelectorAll('*').forEach(el=>[...el.attributes].forEach(a=>{
   if(/^on/i.test(a.name)||((a.name==='href'||a.name.endsWith(':href'))&&!/^(#|data:image\/)/i.test(a.value)))el.removeAttribute(a.name);
  }));
  return new XMLSerializer().serializeToString(root);
 }
 function dataUrlToBytes(dataUrl){
  const base64=dataUrl.split(',')[1]||'',binary=atob(base64),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes;
 }
 async function addImageFiles(files){
  for(const file of files){
   if(!/^image\/(jpeg|png|webp|svg\+xml)$/i.test(file.type))throw new Error(`${file.name}: alleen JPG, PNG, WebP en SVG zijn toegestaan.`);
   if(file.size>8*1024*1024)throw new Error(`${file.name}: maximaal 8 MB per afbeelding.`);
   let dataUrl;
   if(file.type==='image/svg+xml'){
    const cleaned=safeSvg(await file.text());dataUrl='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(cleaned)));
   }else dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Afbeelding kon niet worden gelezen.'));reader.readAsDataURL(file);});
   const safeName=slug(file.name.replace(/\.[^.]+$/,''))+'.'+(file.name.split('.').pop()||'jpg').toLowerCase();
   const path=`products/uploads/${Date.now()}-${Math.random().toString(36).slice(2,7)}-${safeName}`;
   state.assets[path]=dataUrl;
   state.editorImages.push({src:path,dataUrl,preview:dataUrl,alt:file.name,primary:state.editorImages.length===0});
  }
  renderImageManager();
 }
 function setProductCard(card,p){
  card.dataset.category=p.category;card.dataset.productId=p.id;
  card.dataset.comparePrice=p.comparePrice||'';card.dataset.shortDescription=p.shortDescription||'';
  card.dataset.featured=String(!!p.featured);card.dataset.new=String(!!p.isNew);card.dataset.popular=String(!!p.popular);
  card.dataset.soldOut=String(!!p.soldOut);card.dataset.searchable=String(p.searchable!==false);card.dataset.order=String(p.order??0);card.dataset.modified=String(Date.now());
  card.hidden=!p.active;
  const title=card.querySelector('.product-title');if(title)title.textContent=p.name;
  let price=card.querySelector('.price-tag,.product-price');
  if(!price){price=state.doc.createElement('div');price.className='price-tag';card.querySelector('.card-content')?.prepend(price);}
  price.textContent=p.priceLabel?.trim()||euro(p.price);
  const desc=card.querySelector('.product-description');
  if(desc){const eco=desc.querySelector('.eco-tag')?.cloneNode(true);desc.textContent=p.description;if(eco){desc.append(state.doc.createTextNode(' '));desc.append(eco);}}
  const img=card.querySelector('.product-image');
  if(img){img.setAttribute('src',p.image||'');img.setAttribute('alt',p.images?.find(x=>x.primary)?.alt||p.name);}
  else if(p.image){const wrap=card.querySelector('.card-image-wrapper')||card;const image=state.doc.createElement('img');image.className='product-image';image.src=p.image;image.alt=p.name;wrap.prepend(image);}
  card.dataset.mmImages=JSON.stringify((p.images||[]).map(x=>({src:x.src,alt:x.alt,primary:!!x.primary})));
  card.classList.toggle('mm-featured',!!p.featured);
  let compare=card.querySelector('.mm-compare-price');
  if(p.comparePrice){if(!compare){compare=state.doc.createElement('del');compare.className='mm-compare-price';price?.before(compare);}compare.textContent=euro(p.comparePrice);}else compare?.remove();
  const cart=card.querySelector('.add-to-cart-btn');
  if(cart){cart.dataset.id=p.id;cart.dataset.name=p.name;cart.dataset.price=Number(p.price).toFixed(2);cart.dataset.image=p.cartImage||p.image||'';cart.disabled=!!p.soldOut;cart.textContent=p.soldOut?'Uitverkocht':'In winkelmand';}
  let groupWrap=card.querySelector('.color-select-group');
  if(!groupWrap&&p.variants.length){groupWrap=state.doc.createElement('div');groupWrap.className='color-select-group';const content=card.querySelector('.card-content');content?.insertBefore(groupWrap,cart||null);}
  if(groupWrap){
   groupWrap.replaceChildren();
   p.variants.forEach(group=>{
    const row=state.doc.createElement('div');row.className='color-select';
    const label=state.doc.createElement('label');label.textContent=group.name||'Variant';row.append(label);
    if(group.type==='text'){
     const input=state.doc.createElement('input');input.type='text';input.className='select-box';input.dataset.colorLabel=group.name;input.dataset.inputType='text';input.placeholder='Vul '+group.name.toLowerCase()+' in';input.required=group.required!==false;row.append(input);
    }else{
     const select=state.doc.createElement('select');select.className='select-box';select.dataset.colorLabel=group.name;select.dataset.inputType=group.type||'dropdown';select.required=group.required!==false;
     (group.options||[]).forEach(option=>{const opt=state.doc.createElement('option');opt.value=option.value;opt.textContent=option.label||option.value;const filament=state.filament.find(c=>c.name.toLowerCase()===String(option.value).toLowerCase());if(option.hex||filament?.hex)opt.dataset.colorHex=option.hex||filament.hex;select.append(opt);});
     if(group.defaultValue)select.value=group.defaultValue;row.append(select);
    }
    groupWrap.append(row);
   });
   if(!p.variants.length)groupWrap.remove();
  }
  let badge=card.querySelector('.badge');
  if(p.badge||p.isNew||p.popular){
   if(!badge){badge=state.doc.createElement('span');badge.className='badge';card.querySelector('.card-image-wrapper')?.append(badge);}
   badge.textContent=p.badge||(p.isNew?'Nieuw':'Populair');
  }else if(badge)badge.remove();
 }
 function createCard(){
  const template=getCards()[0];if(!template)throw new Error('Geen bestaande productkaart gevonden als basis voor een nieuw product.');
  const card=template.cloneNode(true);
  const cart=card.querySelector('.add-to-cart-btn');if(cart)cart.dataset.id='';
  card.dataset.productId='';return card;
 }
 function readEditor(){
  const name=$p('#pName').value.trim(),id=$p('#pId').value.trim(),price=Number($p('#pPrice').value),category=$p('#pCategory').value.trim();
  const compare=$p('#pComparePrice').value.trim();
  const primary=state.editorImages.find(x=>x.primary)||state.editorImages[0];
  const existing=state.editing?state.products.find(x=>x.id===state.editing):null;
  const image=$p('#pImage').value.trim()||primary?.src||'';
  return {
   id,name,price,cartImage:existing&&image===existing.image?existing.cartImage:image,image,priceLabel:$p('#pPriceLabel').value.trim(),comparePrice:compare,
   category,order:Number($p('#pOrder').value)||0,shortDescription:$p('#pShortDescription').value.trim(),
   description:$p('#pDescription').value.trim(),
   images:state.editorImages.map((x,i)=>({...x,primary:x===primary||x.primary&&x===primary})),
   variants:structuredCloneSafe(state.editorVariants),badge:$p('#pBadge').value.trim(),
   active:$p('#pActive').checked,featured:$p('#pFeatured').checked,isNew:$p('#pNew').checked,
   popular:$p('#pPopular').checked,soldOut:$p('#pSoldOut').checked,searchable:true
  };
 }
 function saveEditor(){
  if(!state.doc)return;
  const p=readEditor(),price=Number(p.price);
  const duplicate=getCards().find(c=>c.querySelector('.add-to-cart-btn')?.dataset.id===p.id&&c!==state.products.find(x=>x.id===state.editing)?.card);
  const invalidVariant=p.variants.some(g=>!g.name.trim()||(g.type!=='text'&&(!g.options?.length||g.options.some(o=>!String(o.value).trim()))));
  const errors=[];
  if(!p.name)errors.push('Vul een productnaam in.');
  if(!p.id)errors.push('Vul een product-ID in.');
  if(duplicate)errors.push('Dit product-ID wordt al gebruikt.');
  if(!Number.isFinite(price)||price<0)errors.push('Vul een geldige prijs van € 0,00 of hoger in.');
  if(!p.category)errors.push('Vul een categorie in.');
  if(invalidVariant)errors.push('Controleer de namen en opties van je variantgroepen.');
  if(p.image&&!/^(https?:\/\/|\/?[A-Za-z0-9_./-]+)$/.test(p.image))errors.push('Het afbeeldingspad bevat ongeldige tekens.');
  if(errors.length){$p('#editorValidation').textContent=errors.join(' ');return;}
  pushHistory();
  let card=state.editing?state.products.find(x=>x.id===state.editing)?.card:null;
  if(!card){card=createCard();getGrid().append(card);}
  setProductCard(card,p);
  if(!state.categories.includes(p.category)){state.categories.push(p.category);state.categoryOrder.push(p.category);state.categoryLabels[p.category]=p.category;}
  rebuildCategoryHeaders();refreshProductData();state.selected.clear();closeEditor();renderProductList();renderManagers();updatePreview();markDirty();
  $p('#productStatus').textContent=`Product “${p.name}” is bijgewerkt. De wijzigingen zijn lokaal opgeslagen.`;
 }
 function duplicateProduct(id){
  const p=state.products.find(x=>x.id===id);if(!p)return;
  pushHistory();const copy={...p,id:uniqueId(),name:p.name+' (kopie)',order:state.products.length,modified:Date.now()};
  const card=createCard();setProductCard(card,copy);getGrid().append(card);rebuildCategoryHeaders();refreshProductData();renderProductList();markDirty();updatePreview();
 }
 function deleteProducts(ids){
  const list=state.products.filter(p=>ids.includes(p.id));if(!list.length)return;
  if(!confirm(`Weet je zeker dat je ${list.length} product(en) definitief uit de export wilt verwijderen?\n\n${list.map(p=>p.name).join('\n')}`))return;
  pushHistory();list.forEach(p=>p.card.remove());ids.forEach(id=>state.selected.delete(id));
  rebuildCategoryHeaders();refreshProductData();renderProductList();renderManagers();markDirty();updatePreview();
 }
 function renderManagers(){
  const categories=$p('#categoryManager');categories.replaceChildren();
  state.categories.forEach((cat,index)=>{
   const row=document.createElement('div');row.className='manager-row';
   const name=document.createElement('strong');name.textContent=state.categoryLabels[cat]||cat;
   const count=document.createElement('span');count.textContent=state.products.filter(p=>p.category===cat).length+' producten';
   const up=document.createElement('button');up.className='icon-button';up.type='button';up.textContent='↑';up.title='Omhoog';up.disabled=index===0;up.addEventListener('click',()=>{const [x]=state.categoryOrder.splice(index,1);state.categoryOrder.splice(index-1,0,x);state.categories=[...state.categoryOrder];pushHistory();rebuildCategoryHeaders();renderManagers();markDirty();});
   const edit=document.createElement('button');edit.className='icon-button';edit.type='button';edit.innerHTML='<span class="material-symbols-outlined">edit</span>';edit.addEventListener('click',()=>openManager('category',cat));
   const del=document.createElement('button');del.className='icon-button danger';del.type='button';del.innerHTML='<span class="material-symbols-outlined">delete</span>';del.addEventListener('click',()=>removeCategory(cat));
   row.draggable=true;row.dataset.category=cat;
   row.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',cat);row.classList.add('dragging');});
   row.addEventListener('dragend',()=>row.classList.remove('dragging'));
   row.addEventListener('dragover',e=>e.preventDefault());
   row.addEventListener('drop',e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain'),to=cat;if(!from||from===to)return;pushHistory();const a=state.categoryOrder.indexOf(from),b=state.categoryOrder.indexOf(to);if(a<0||b<0)return;state.categoryOrder.splice(a,1);state.categoryOrder.splice(b,0,from);state.categories=[...state.categoryOrder];rebuildCategoryHeaders();renderManagers();markDirty();});
   row.append(name,count,up,edit,del);categories.append(row);
  });
  const colors=$p('#filamentManager');colors.replaceChildren();
  state.filament.forEach((color,index)=>{
   const row=document.createElement('div');row.className='filament-row';
   const swatch=document.createElement('span');swatch.className='filament-swatch';swatch.style.background=color.hex;
   const name=document.createElement('strong');name.textContent=color.name;
   const hex=document.createElement('small');hex.textContent=color.hex;
   const up=document.createElement('button');up.type='button';up.className='icon-button';up.textContent='↑';up.title='Omhoog';up.disabled=index===0;up.addEventListener('click',()=>{pushHistory();const [item]=state.filament.splice(index,1);state.filament.splice(index-1,0,item);renderManagers();markDirty();});
   const edit=document.createElement('button');edit.type='button';edit.className='icon-button';edit.innerHTML='<span class="material-symbols-outlined">edit</span>';edit.addEventListener('click',()=>openManager('filament',index));
   const duplicate=document.createElement('button');duplicate.type='button';duplicate.className='icon-button';duplicate.innerHTML='<span class="material-symbols-outlined">content_copy</span>';duplicate.title='Dupliceren';duplicate.addEventListener('click',()=>{pushHistory();state.filament.splice(index+1,0,{...color,name:color.name+' kopie'});renderManagers();markDirty();});
   const del=document.createElement('button');del.type='button';del.className='icon-button danger';del.innerHTML='<span class="material-symbols-outlined">delete</span>';del.addEventListener('click',()=>{if(!confirm(`Filamentkleur “${color.name}” verwijderen uit de beheerlijst? Bestaande productopties blijven behouden.`))return;pushHistory();state.filament.splice(index,1);renderManagers();markDirty();});
   row.append(swatch,name,hex,up,edit,duplicate,del);colors.append(row);
  });
 }
 function openManager(type,value=null){
  state.manager={type,value};
  const body=$p('#managerModalBody');body.replaceChildren();
  if(type==='category'){
   const old=value||'',label=document.createElement('label');label.className='field-label';label.textContent='Categorienaam';
   const input=document.createElement('input');input.id='managerName';input.value=old;input.maxLength=60;label.append(input);body.append(label);
   $p('#managerModalTitle').textContent=old?'Categorie wijzigen':'Categorie toevoegen';
  }else{
   const item=typeof value==='number'?state.filament[value]:null;
   const name=document.createElement('label');name.className='field-label';name.textContent='Kleurnaam';const input=document.createElement('input');input.id='managerName';input.value=item?.name||'';name.append(input);
   const color=document.createElement('label');color.className='field-label';color.textContent='Hex-kleur';const hex=document.createElement('input');hex.id='managerHex';hex.type='color';hex.value=item?.hex||'#808080';color.append(hex);
   body.append(name,color);$p('#managerModalTitle').textContent=item?'Filamentkleur wijzigen':'Filamentkleur toevoegen';
  }
  $p('#managerModal').hidden=false;document.body.classList.add('modal-open');$p('#managerName').focus();
 }
 function closeManager(){$p('#managerModal').hidden=true;document.body.classList.remove('modal-open');state.manager=null;}
 function saveManager(){
  if(!state.manager)return;const {type,value}=state.manager,name=$p('#managerName').value.trim();if(!name){alert('Vul een naam in.');return;}
  pushHistory();
  if(type==='category'){
   if(value){const old=value;if(name!==old){state.categories=state.categories.map(x=>x===old?name:x);state.categoryOrder=state.categoryOrder.map(x=>x===old?name:x);state.products.filter(p=>p.category===old).forEach(p=>{p.card.dataset.category=name;});state.categoryLabels[name]=name;delete state.categoryLabels[old];}}
   else if(!state.categories.includes(name)){state.categories.push(name);state.categoryOrder.push(name);state.categoryLabels[name]=name;}
   rebuildCategoryHeaders();refreshProductData();renderProductList();renderManagers();markDirty();updatePreview();
  }else{
   const hex=$p('#managerHex').value;
   if(typeof value==='number')state.filament[value]={name,hex};else state.filament.push({name,hex});
   renderManagers();markDirty();
  }
  closeManager();
 }
 function removeCategory(cat){
  const count=state.products.filter(p=>p.category===cat).length;
  if(count){const target=prompt(`Deze categorie bevat ${count} product(en). Naar welke bestaande categorie moeten ze verplaatst worden? Vul exact een categorie in:\n${state.categories.filter(x=>x!==cat).join(', ')}`);if(!target||!state.categories.includes(target)||target===cat)return;pushHistory();state.products.filter(p=>p.category===cat).forEach(p=>p.card.dataset.category=target);}
  else pushHistory();
  state.categories=state.categories.filter(x=>x!==cat);state.categoryOrder=state.categoryOrder.filter(x=>x!==cat);delete state.categoryLabels[cat];
  rebuildCategoryHeaders();refreshProductData();renderProductList();renderManagers();markDirty();updatePreview();
 }
 function updatePreview(){
  if(!state.doc)return;
  const p=(!$p('#productModal').hidden&&state.editing)?readEditor():(state.products.find(x=>x.id===state.editing)||state.products[0]);
  if(!p){$p('#productPreview').srcdoc='<p>Geen product beschikbaar voor preview.</p>';return;}
  const options=p.variants.map(g=>`<label>${esc(g.name)}<select>${(g.options||[]).map(o=>`<option>${esc(o.label||o.value)}</option>`).join('')}</select></label>`).join('');
  const image=p.image?(state.assets[p.image]||(/^https?:\/\//i.test(p.image)?p.image:new URL(p.image,'https://minimakers3dprint-design.github.io/Minimakers/').href)):'';
  const doc=`<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{font:14px Arial,sans-serif;background:#f4f6f5;margin:0;padding:24px;color:#17231f}.card{max-width:330px;margin:auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 8px 25px #10251d18}.photo{height:210px;background:#eef2ef;display:grid;place-items:center}.photo img{width:100%;height:100%;object-fit:contain}.body{padding:18px}.badge{display:inline-block;background:#e6f7ef;color:#08734c;padding:4px 8px;border-radius:99px;font-size:11px}.price{font-size:20px;font-weight:800;margin:10px 0}.desc{color:#66736c;line-height:1.5}.variants{display:grid;gap:10px;margin:14px 0}.variants label{display:grid;gap:5px;font-weight:600}.variants select{padding:9px;border:1px solid #dce5df;border-radius:8px;background:white}.buy{width:100%;padding:12px;border:0;border-radius:9px;background:#10b981;color:white;font-weight:700}</style><div class="card"><div class="photo">${image?`<img src="${esc(image)}" alt="${esc(p.name)}">`:'Afbeelding ontbreekt'}</div><div class="body">${p.badge?`<span class="badge">${esc(p.badge)}</span>`:''}<h2>${esc(p.name)}</h2><div class="price">${esc(p.priceLabel||euro(p.price))}</div><p class="desc">${esc(p.description)}</p><div class="variants">${options}</div><button class="buy" type="button">In winkelmand</button></div></div></html>`;
  $p('#productPreview').srcdoc=doc;
 }
 async function openDatabase(){
  return new Promise((resolve,reject)=>{
   if(!('indexedDB'in window)){resolve(null);return;}
   const req=indexedDB.open('minimakers-productstudio',1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('drafts'))req.result.createObjectStore('drafts');};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
 }
 async function idbSet(key,value){
  const dbx=await openDatabase();if(!dbx){localStorage.setItem('mm_productstudio_'+key,JSON.stringify(value));return;}
  await new Promise((resolve,reject)=>{const tx=dbx.transaction('drafts','readwrite');tx.objectStore('drafts').put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  dbx.close();
 }
 async function idbGet(key){
  const dbx=await openDatabase();if(!dbx)return JSON.parse(localStorage.getItem('mm_productstudio_'+key)||'null');
  const value=await new Promise((resolve,reject)=>{const tx=dbx.transaction('drafts','readonly'),req=tx.objectStore('drafts').get(key);req.onsuccess=()=>resolve(req.result??null);req.onerror=()=>reject(req.error);});dbx.close();return value;
 }
 async function saveLocal(){
  if(!state.doc)return;
  try{
   await idbSet('draft',{html:state.doc.documentElement.outerHTML,originalHtml:state.originalHtml,fileName:state.fileName,assets:state.assets,categories:state.categories,labels:state.categoryLabels,order:state.categoryOrder,filament:state.filament,savedAt:Date.now()});
   state.dirty=false;$p('#autosaveStatus').innerHTML='<span class="material-symbols-outlined">check_circle</span> Lokaal opgeslagen';
  }catch(error){$p('#autosaveStatus').innerHTML='<span class="material-symbols-outlined">error</span> Opslaan mislukt';$p('#productStatus').textContent='Lokaal opslaan mislukt: '+error.message;}
 }
 async function restoreDraft(){
  try{
   const draft=await idbGet('draft');if(!draft?.html)return;
   if(!confirm('Er staat een eerder lokaal opgeslagen productproject klaar. Wil je dit herstellen?'))return;
   state.doc=new DOMParser().parseFromString(draft.html,'text/html');state.originalHtml=draft.originalHtml||draft.html;state.fileName=draft.fileName||'index.html';
   state.assets=draft.assets||{};state.categories=draft.categories||[];state.categoryLabels=draft.labels||{};state.categoryOrder=draft.order||[];state.filament=draft.filament||defaultFilament;
   $p('#prodTools').hidden=false;$p('#uploadFileMeta').textContent=state.fileName+' · hersteld uit lokale opslag';
   refreshProductData();renderProductList();renderManagers();updatePreview();pushHistory();
   $p('#productStatus').textContent='Eerder opgeslagen productproject hersteld.';
  }catch(error){$p('#productStatus').textContent='Herstellen van lokaal project mislukt: '+error.message;}
 }
 function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 function exportHtml(){
  if(!state.doc)throw new Error('Upload eerst de actuele index.html.');
  rebuildCategoryHeaders();
  const needsVisual=[...state.doc.querySelectorAll('.select-box[data-input-type="swatches"],.select-box[data-input-type="buttons"]')].length>0;
  if(!state.doc.querySelector('#mm-product-enhancement')){
   const style=state.doc.createElement('style');style.id='mm-product-enhancement';
   style.textContent='.mm-variant-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}.mm-variant-choices{display:flex;flex-wrap:wrap;gap:7px;margin-top:7px}.mm-variant-choice{display:inline-flex;align-items:center;gap:6px;border:1px solid #d6e0d9;border-radius:8px;padding:7px 10px;background:#fff;color:inherit;cursor:pointer;font:inherit;font-size:12px}.mm-variant-choice[aria-pressed="true"]{border-color:#10b981;box-shadow:0 0 0 2px #10b98122}.mm-variant-dot{width:17px;height:17px;border-radius:50%;border:1px solid #0002;display:inline-block}.mm-featured{outline:2px solid #10b981;outline-offset:2px}.mm-compare-price{margin-left:7px;color:#7a8780;font-size:.88em}';
   state.doc.head.append(style);
  }
  if(needsVisual&&!state.doc.querySelector('#mm-variant-enhancement')){
   const script=state.doc.createElement('script');script.id='mm-variant-enhancement';
   script.textContent='(()=>{document.querySelectorAll(".select-box[data-input-type=swatches],.select-box[data-input-type=buttons]").forEach(select=>{if(select.dataset.mmEnhanced)return;select.dataset.mmEnhanced="1";const group=document.createElement("div");group.className="mm-variant-choices";[...select.options].forEach(option=>{const button=document.createElement("button");button.type="button";button.className="mm-variant-choice";button.setAttribute("aria-pressed",String(option.value===select.value));if(select.dataset.inputType==="swatches"){const dot=document.createElement("span");dot.className="mm-variant-dot";dot.style.background=option.dataset.colorHex||"#ddd";button.append(dot);}const label=document.createElement("span");label.textContent=option.textContent;button.append(label);button.addEventListener("click",()=>{select.value=option.value;select.dispatchEvent(new Event("change",{bubbles:true}));group.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));});group.append(button);});select.classList.add("mm-variant-native");select.insertAdjacentElement("afterend",group);});})();';
   state.doc.body.append(script);
  }
  return '<!doctype html>\n'+state.doc.documentElement.outerHTML;
 }
 async function exportZip(){
  try{
   $p('#downloadStatus').textContent='Export wordt gecontroleerd en opgebouwd…';
   const html=exportHtml(),parsed=new DOMParser().parseFromString(html,'text/html');
   const cards=[...parsed.querySelectorAll('.products-grid .product-card')],ids=cards.map(c=>c.querySelector('.add-to-cart-btn')?.dataset.id).filter(Boolean);
   if(!cards.length)throw new Error('De export bevat geen producten.');
   if(new Set(ids).size!==ids.length)throw new Error('Er zijn dubbele product-ID’s gevonden. Los dit eerst op.');
   const incomplete=cards.filter(card=>!card.querySelector('.product-title')?.textContent.trim()||!card.dataset.category||!card.querySelector('.add-to-cart-btn')||!Number.isFinite(Number(card.querySelector('.add-to-cart-btn').dataset.price)));
   if(incomplete.length)throw new Error(`${incomplete.length} product(en) missen een naam, categorie, winkelmandknop of geldige prijs.`);
   const missing=[...parsed.querySelectorAll('.product-image')].filter(img=>!img.getAttribute('src')).length;
   if(missing)throw new Error(`${missing} product(en) hebben geen afbeeldingspad. Vul deze aan voordat je exporteert.`);
   const missingUploads=[...parsed.querySelectorAll('.product-image')].map(img=>img.getAttribute('src')).filter(path=>path?.startsWith('products/uploads/')&&!state.assets[path]);
   if(missingUploads.length)throw new Error('Een of meer nieuw geüploade afbeeldingen ontbreken in de lokale assetlijst. Voeg ze opnieuw toe in de editor.');
   if(!window.JSZip)throw new Error('De ZIP-module kon niet worden geladen. Controleer je internetverbinding en herlaad het dashboard.');
   const zip=new JSZip();zip.file('index.html',html);
   Object.entries(state.assets).forEach(([path,data])=>zip.file(path,dataUrlToBytes(data)));
   const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
   downloadBlob(blob,'minimakers-webshop.zip');
   $p('#downloadStatus').textContent=`Export gereed: index.html, ${Object.keys(state.assets).length} nieuw toegevoegde afbeelding(en), ${cards.length} producten. Bestaande afbeeldingen die al in je repository staan behouden hun oorspronkelijke pad.`;
  }catch(error){$p('#downloadStatus').textContent='Export afgebroken: '+error.message;alert('De webshop is niet geëxporteerd.\n\n'+error.message);}
 }
 function downloadBackup(){
  if(!state.doc){alert('Upload eerst je webshop.');return;}
  const backup={format:'minimakers-productstudio-backup',version:1,createdAt:new Date().toISOString(),originalHtml:state.originalHtml,html:state.doc.documentElement.outerHTML,fileName:state.fileName,assets:state.assets,categories:state.categories,labels:state.categoryLabels,order:state.categoryOrder,filament:state.filament};
  downloadBlob(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}),'minimakers-productstudio-backup.json');
 }
 async function restoreBackup(file){
  try{
   const backup=JSON.parse(await file.text());if(backup.format!=='minimakers-productstudio-backup'||!backup.html)throw new Error('Dit is geen geldige MiniMakers Productstudio-back-up.');
   if(!confirm('De huidige producteditor wordt vervangen door de gegevens uit deze back-up. Doorgaan?'))return;
   pushHistory();state.doc=new DOMParser().parseFromString(backup.html,'text/html');if(!state.doc.querySelector('.products-grid'))throw new Error('De back-up bevat geen geldige webshop-productlijst.');
   state.originalHtml=backup.originalHtml||backup.html;state.fileName=backup.fileName||'index.html';state.assets=backup.assets||{};state.categories=backup.categories||[];state.categoryLabels=backup.labels||{};state.categoryOrder=backup.order||[];state.filament=backup.filament||defaultFilament;
   refreshProductData();renderProductList();renderManagers();updatePreview();pushHistory();markDirty();$p('#prodTools').hidden=false;$p('#productStatus').textContent='Back-up succesvol teruggezet.';
  }catch(error){alert('Back-up kon niet worden hersteld: '+error.message);}
 }
 async function loadHtmlFile(file){
  if(!file)return;
  if(!/\.html?$/i.test(file.name)){alert('Selecteer een .html-bestand.');return;}
  $p('#productStatus').textContent='Webshop wordt geanalyseerd…';
  try{
   const source=await file.text(),parsed=new DOMParser().parseFromString(source,'text/html'),grid=parsed.querySelector('.products-grid');
   if(parsed.querySelector('parsererror')||!grid)throw new Error('Geen geldige webshopstructuur gevonden. Het bestand moet een .products-grid bevatten.');
   const cards=[...grid.querySelectorAll('.product-card')];if(!cards.length)throw new Error('Geen .product-card elementen gevonden in .products-grid.');
   const ids=cards.map(c=>c.querySelector('.add-to-cart-btn')?.dataset.id).filter(Boolean);
   const duplicateIds=ids.filter((id,i)=>ids.indexOf(id)!==i);
   state.doc=parsed;state.originalHtml=source;state.fileName=file.name;state.assets={};state.selected.clear();state.history=[];state.historyIndex=-1;
   state.categoryLabels={};parseCategories();refreshProductData();
   const headers=grid.querySelectorAll('.category-header');
   state.categoryOrder=[...state.categories];
   state.categoryHeaderTemplates={};
   let catIndex=0;
   [...grid.children].forEach(child=>{if(child.classList?.contains('category-header')){const next=child.nextElementSibling;if(next?.classList.contains('product-card'))state.categoryHeaderTemplates[next.dataset.category]=child.cloneNode(true);}});
   $p('#prodTools').hidden=false;$p('#uploadFileMeta').textContent=`${file.name} · ${(file.size/1024).toFixed(1)} KB`;
   $p('#productStatus').textContent=`${cards.length} producten geanalyseerd${duplicateIds.length?` · Let op: dubbele ID's ${[...new Set(duplicateIds)].join(', ')}`:''}.`;
   renderProductList();renderManagers();updatePreview();pushHistory();markDirty();
  }catch(error){$p('#productStatus').textContent='Upload mislukt: '+error.message;alert('De webshop kon niet worden ingelezen.\n\n'+error.message);}
  $p('#htmlFile').value='';
 }
 // Upload zone: file picker + drag/drop.
 $p('#htmlFile').addEventListener('change',e=>loadHtmlFile(e.target.files?.[0]));
 const drop=$p('#htmlDropzone');
 ['dragenter','dragover'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('drag-over');}));
 ['dragleave','drop'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('drag-over');}));
 drop.addEventListener('drop',e=>loadHtmlFile(e.dataTransfer.files?.[0]));
 $p('#addProduct').addEventListener('click',()=>openEditor());
 $p('#pPrice').addEventListener('input',()=>{const original=state.editing?state.products.find(x=>x.id===state.editing):null;if(original&&$p('#pPriceLabel').value===original.priceLabel)$p('#pPriceLabel').value='';updatePreview();});
 $p('#saveProduct').addEventListener('click',saveEditor);
 $p('#cancelProduct').addEventListener('click',closeEditor);
 $$p('[data-close-editor]').forEach(b=>b.addEventListener('click',closeEditor));
 $$p('[data-editor-tab]').forEach(b=>b.addEventListener('click',()=>setEditorTab(b.dataset.editorTab)));
 $$p('#productModal input:not([type=file]),#productModal textarea,#productModal select').forEach(el=>el.addEventListener('input',updatePreview));
 $p('#productImagesInput').addEventListener('change',async e=>{try{await addImageFiles([...e.target.files]);if(state.editorImages.length)$p('#pImage').value=(state.editorImages.find(x=>x.primary)||state.editorImages[0]).src;}catch(error){alert(error.message);}e.target.value='';});
 $p('#addVariantGroup').addEventListener('click',()=>{state.editorVariants.push({name:'Nieuwe variant',type:'dropdown',required:true,defaultValue:'',options:[{label:'Optie 1',value:'Optie 1'}]});renderVariantGroups();});
 $p('#productsBody').addEventListener('click',e=>{const btn=e.target.closest('[data-product-action]');if(!btn)return;const id=btn.closest('tr').dataset.productId;if(btn.dataset.productAction==='edit')openEditor(id);if(btn.dataset.productAction==='duplicate')duplicateProduct(id);if(btn.dataset.productAction==='delete')deleteProducts([id]);});
 $p('#productsCards').addEventListener('click',e=>{const btn=e.target.closest('[data-product-action]');if(!btn)return;const id=btn.closest('[data-product-id]').dataset.productId;if(btn.dataset.productAction==='edit')openEditor(id);if(btn.dataset.productAction==='duplicate')duplicateProduct(id);if(btn.dataset.productAction==='delete')deleteProducts([id]);});
 $p('#productsBody').addEventListener('change',e=>{if(e.target.matches('[data-select-product]')){const id=e.target.dataset.selectProduct;e.target.checked?state.selected.add(id):state.selected.delete(id);updateBulkBar();}});
 $p('#selectAllProducts').addEventListener('change',e=>{visibleProducts().forEach(p=>e.target.checked?state.selected.add(p.id):state.selected.delete(p.id));renderProductList();});
 $p('#clearSelection').addEventListener('click',()=>{state.selected.clear();renderProductList();});
 $$p('#productSearch,#productFilter,#categoryFilter,#productSort').forEach(el=>el.addEventListener('input',renderProductList));
 $$p('[data-product-view]').forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.productView;$$p('[data-product-view]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});renderProductList();}));
 $p('#bulkBar').addEventListener('click',e=>{
  const action=e.target.closest('[data-bulk]')?.dataset.bulk;if(!action)return;const ids=[...state.selected];
  if(action==='delete'){deleteProducts(ids);return;}
  if(action==='category'){const category=$p('#bulkCategory').value;if(!category){alert('Kies eerst een categorie.');return;}pushHistory();state.products.filter(p=>ids.includes(p.id)).forEach(p=>p.card.dataset.category=category);}
  else if(action==='duplicate'){ids.forEach(id=>duplicateProduct(id));state.selected.clear();return;}
  else{pushHistory();state.products.filter(p=>ids.includes(p.id)).forEach(p=>{p.card.hidden=action==='hide';});}
  state.selected.clear();rebuildCategoryHeaders();refreshProductData();renderProductList();markDirty();updatePreview();
 });
 $p('#undoProduct').addEventListener('click',()=>undoRedo(-1));$p('#redoProduct').addEventListener('click',()=>undoRedo(1));
 document.addEventListener('keydown',e=>{if($p('#v-producten').hidden)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undoRedo(e.shiftKey?1:-1);}if(e.key==='Escape'&&!$p('#productModal').hidden)closeEditor();});
 $p('#addCategory').addEventListener('click',()=>openManager('category'));
 $p('#addFilament').addEventListener('click',()=>openManager('filament'));
 $p('#saveManagerItem').addEventListener('click',saveManager);
 $$p('[data-close-manager]').forEach(b=>b.addEventListener('click',closeManager));
 $p('#backupBtn').addEventListener('click',downloadBackup);
 $p('#restoreBtn').addEventListener('click',()=>$p('#backupFile').click());
 $p('#restoreOriginalBtn').addEventListener('click',()=>{if(!state.originalHtml||!state.doc){alert('Er is nog geen origineel HTML-bestand beschikbaar.');return;}if(!confirm('Alle huidige wijzigingen worden vervangen door de originele upload. Weet je het zeker?'))return;pushHistory();state.doc=new DOMParser().parseFromString(state.originalHtml,'text/html');state.assets={};state.categoryLabels={};parseCategories();refreshProductData();renderProductList();renderManagers();updatePreview();markDirty();$p('#productStatus').textContent='Originele upload hersteld. Je kunt deze versie opnieuw exporteren.';});
 $p('#backupFile').addEventListener('change',e=>{if(e.target.files?.[0])restoreBackup(e.target.files[0]);e.target.value='';});
 $p('#downloadHtmlBtn').addEventListener('click',()=>{try{downloadBlob(new Blob([exportHtml()],{type:'text/html;charset=utf-8'}),'index.html');$p('#downloadStatus').textContent='index.html gedownload. Let op: nieuw toegevoegde afbeeldingen moeten ook uit de ZIP-export worden overgenomen.';}catch(error){$p('#downloadStatus').textContent=error.message;}});
 $p('#dlBtn').addEventListener('click',exportZip);
 $$p('[data-preview-width]').forEach(b=>b.addEventListener('click',()=>{$$p('[data-preview-width]').forEach(x=>x.classList.toggle('active',x===b));$p('#productPreview').style.width=b.dataset.previewWidth;}));
 // Load a previously saved draft after initialization; user explicitly confirms before restoring.
 restoreDraft();
})();
// FormSubmit via AJAX; het formulier heeft bewust een echt id en een zichtbare statusmelding.
const contactForm=$('#contactForm');
if(contactForm){contactForm.addEventListener('submit',async event=>{
 event.preventDefault();const status=$('#contactStatus'),button=$('#contactSubmit');
 if(!contactForm.reportValidity())return;
 const original=button.textContent;button.disabled=true;button.textContent='Versturen…';status.textContent='Bericht wordt verzonden…';
 try{
  const response=await fetch('https://formsubmit.co/ajax/9a5ae0b285fa837ef3401a0700284424',{method:'POST',headers:{Accept:'application/json'},body:new FormData(contactForm)});
  const result=await response.json();
  if(!response.ok||!(result.success===true||result.success==='true'))throw new Error(result.message||'FormSubmit kon het bericht niet verzenden.');
  contactForm.reset();status.textContent='Bedankt! Je bericht is verzonden.';
 }catch(error){status.textContent='Verzenden mislukt: '+error.message+'. Probeer het later opnieuw.';}
 finally{button.disabled=false;button.textContent=original;}
});}


/* =====================================
   EIGEN SNELKOPPELINGEN
===================================== */

let editingQuicklinkId = null;

const quicklinkCollection = () =>
    db.collection('dashboardShortcuts');

function openQuicklink(data = null, id = null) {
    editingQuicklinkId = id;

    const form = $('#quicklinkForm');
    form.reset();

    $('#quicklinkTitle').textContent =
        id ? 'Snelkoppeling bewerken' : 'Snelkoppeling toevoegen';

    $('#quicklinkName').value = data?.name || '';
    $('#quicklinkUrl').value = data?.url || '';
    $('#quicklinkDescription').value = data?.description || '';
    $('#quicklinkImage').value = data?.imageUrl || '';
    $('#quicklinkIcon').value = data?.icon || 'link';

    $('#deleteQuicklink').hidden = !id;
    $('#quicklinkModal').hidden = false;

    document.body.classList.add('modal-open');
}

function closeQuicklink() {
    $('#quicklinkModal').hidden = true;
    document.body.classList.remove('modal-open');
    editingQuicklinkId = null;
}

$$('[data-close-quicklink]').forEach(button => {
    button.addEventListener('click', closeQuicklink);
});

$('#addQuicklink').addEventListener('click', () => {
    openQuicklink();
});

async function loadQuicklinks() {
    const grid = $('#quickGrid');

    grid.querySelectorAll('.custom-quick')
        .forEach(card => card.remove());

    if (!db || !auth?.currentUser) return;

    try {
        const snapshot = await quicklinkCollection()
            .orderBy('createdAt', 'asc')
            .get();

        snapshot.forEach(doc => {
            const data = doc.data();

            const card = document.createElement('article');
            card.className = 'quick custom-quick';

            const link = document.createElement('a');
            link.className = 'custom-quick-main';
            link.href = data.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';

            const visual = document.createElement('div');
            visual.className = 'ico';

            if (data.imageUrl) {
                const img = document.createElement('img');
                img.src = data.imageUrl;
                img.alt = '';
                img.loading = 'lazy';
                visual.append(img);
            } else {
                const icon = document.createElement('span');
                icon.className = 'material-symbols-outlined';
                icon.textContent = data.icon || 'link';
                visual.append(icon);
            }

            const name = document.createElement('b');
            name.textContent = data.name;

            const description = document.createElement('span');
            description.textContent = data.description || 'Eigen snelkoppeling';

            link.append(visual, name, description);

            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'quick-edit';
            edit.title = 'Bewerken';
            edit.setAttribute('aria-label', 'Snelkoppeling bewerken');

            const editIcon = document.createElement('span');
            editIcon.className = 'material-symbols-outlined';
            editIcon.textContent = 'edit';

            edit.append(editIcon);

            edit.addEventListener('click', () => {
                openQuicklink(data, doc.id);
            });

            card.append(link, edit);
            grid.append(card);
        });

    } catch (error) {
        console.error('Snelkoppelingen laden mislukt:', error);
    }
}

$('#quicklinkForm').addEventListener('submit', async event => {
    event.preventDefault();

    if (!auth?.currentUser || !db) return;

    const name = $('#quicklinkName').value.trim();
    const url = $('#quicklinkUrl').value.trim();
    const description = $('#quicklinkDescription').value.trim();
    const imageUrl = $('#quicklinkImage').value.trim();
    const icon = $('#quicklinkIcon').value.trim() || 'link';

    try {
        const parsedUrl = new URL(url);

        if (parsedUrl.protocol !== 'https:') {
            throw new Error('Gebruik een veilige HTTPS-link.');
        }

        if (imageUrl && new URL(imageUrl).protocol !== 'https:') {
            throw new Error('De afbeeldingslink moet HTTPS gebruiken.');
        }

        if (!/^[a-z0-9_]+$/.test(icon)) {
            throw new Error('Ongeldige Material Symbols-icoonnaam.');
        }

        const payload = {
            name,
            url,
            description,
            imageUrl,
            icon,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (editingQuicklinkId) {
            await quicklinkCollection()
                .doc(editingQuicklinkId)
                .update(payload);
        } else {
            await quicklinkCollection().add({
                ...payload,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }

        closeQuicklink();
        await loadQuicklinks();

    } catch (error) {
        alert('Opslaan mislukt: ' + error.message);
    }
});

$('#deleteQuicklink').addEventListener('click', async () => {
    if (!editingQuicklinkId) return;

    if (!confirm('Weet je zeker dat je deze snelkoppeling wilt verwijderen?')) {
        return;
    }

    try {
        await quicklinkCollection()
            .doc(editingQuicklinkId)
            .delete();

        closeQuicklink();
        await loadQuicklinks();

    } catch (error) {
        alert('Verwijderen mislukt: ' + error.message);
    }
});

