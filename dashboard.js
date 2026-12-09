const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const titles={home:['Home','Welkom bij je webshopbeheer'],analyse:['Analyse','Bestellingen en omzet analyseren'],reviews:['Reviews','Klantbeoordelingen bekijken'],producten:['Productbeheer','Producten van de webshop beheren'],instellingen:['Firebase instellingen','Authenticatie en database configureren'],contact:['Contact opnemen','Stuur een bericht naar ICT']};
function go(v){$$('[id^="v-"]').forEach(x=>x.hidden=true);$('#v-'+v).hidden=false;$$('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===v));$('#pageTitle').textContent=titles[v][0];$('#pageSub').textContent=titles[v][1];$('#sidebar').classList.remove('open');$('#sidebarOverlay').classList.remove('show');if(v==='reviews')loadReviews();}
$$('.nav-item').forEach(b=>b.onclick=()=>go(b.dataset.view));$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));$('#menuToggle').onclick=()=>$('#sidebar').classList.toggle('open');$('#sidebarOverlay').onclick=()=>$('#sidebar').classList.remove('open');
let auth=null,db=null;
if(window.firebase&&window.MINIMAKERS_FIREBASE_CONFIG&&window.MINIMAKERS_FIREBASE_CONFIG.apiKey){try{firebase.initializeApp(window.MINIMAKERS_FIREBASE_CONFIG);auth=firebase.auth();db=firebase.firestore();auth.onAuthStateChanged(u=>{if(u){$('#login-screen').hidden=true;$('#app').classList.add('ready');$('#userName').textContent=u.displayName||'Admin';$('#userEmail').textContent=u.email||'';}else{$('#app').classList.remove('ready');$('#login-screen').hidden=false;}});}catch(e){$('#loginError').textContent='Firebase-configuratie fout: '+e.message;}}else{$('#loginError').textContent='Firebase-configuratie ontbreekt. Vul de gegevens in via Firebase instellingen, download firebase-config.js en plaats dit naast dashboard.html. Herlaad daarna.';}
$('#loginForm').onsubmit=async e=>{e.preventDefault();if(!auth){$('#loginError').textContent='Firebase is niet ingesteld.';return;}try{await auth.signInWithEmailAndPassword($('#loginEmail').value.trim(),$('#loginPass').value);$('#loginError').textContent='';}catch(err){$('#loginError').textContent=err.message;}};
$('#logoutBtn').onclick=()=>auth?.signOut();
function downloadFirebaseConfig(){
 const config={};
 // Gebruik per veld de laatst ingevulde waarde; lege dubbele velden overschrijven niets.
 $$('[data-key]').forEach(input=>{const value=input.value.trim();if(value)config[input.dataset.key]=value;});
 const required=['apiKey','authDomain','projectId','appId'];
 const missing=required.filter(key=>!config[key]);
 if(missing.length){const message='Vul eerst deze verplichte velden in: '+missing.join(', ')+'.';const status=$('#firebaseStatus');if(status)status.textContent=message;$('#loginError').textContent=message;return;}
 const source='window.MINIMAKERS_FIREBASE_CONFIG = '+JSON.stringify(config,null,2)+';\n';
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='firebase-config.js';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 const message='firebase-config.js is gedownload. Upload dit bestand naar dezelfde map als dashboard.html en reviews.html en herlaad daarna de website.';
 if($('#firebaseStatus'))$('#firebaseStatus').textContent=message;
 if($('#loginError'))$('#loginError').textContent=message;
}
$('#downloadFirebase')?.addEventListener('click', downloadFirebaseConfig);
$('#downloadFirebaseLogin')?.addEventListener('click', downloadFirebaseConfig);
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

// Productbeheer: lees de gekozen index.html lokaal in en wijzig alleen de productkaarten.
let shopDoc=null,productNodes=[],editingIndex=null;
const euroPrice=value=>'€'+Number(value||0).toFixed(2).replace('.',',');
function productDescription(card){
 const node=card.querySelector('.product-description');if(!node)return '';
 const copy=node.cloneNode(true);copy.querySelectorAll('.eco-tag').forEach(tag=>tag.remove());return copy.textContent.trim();
}
function productData(card){
 const image=card.querySelector('.product-image');
 const price=card.querySelector('.add-to-cart-btn')?.dataset.price ?? card.querySelector('.price-tag,.product-price')?.textContent ?? '';
 return {name:card.querySelector('.product-title')?.textContent.trim()||'',description:productDescription(card),price:String(price).replace(/[^0-9,.]/g,'').replace(',','.'),category:card.dataset.category||'',image:image?.getAttribute('src')||''};
}
function updateCategoryOptions(){
 if(!shopDoc)return;const select=shopDoc.querySelector('#category-select');if(!select)return;
 const categories=[...new Set([...shopDoc.querySelectorAll('.products-grid .product-card')].map(card=>card.dataset.category).filter(Boolean))];
 categories.forEach(category=>{if(![...select.options].some(option=>option.value===category)){const option=shopDoc.createElement('option');option.value=category;option.textContent=category;select.append(option);}});
}
function refreshProducts(){
 if(!shopDoc)return;productNodes=[...shopDoc.querySelectorAll('.products-grid .product-card')];updateCategoryOptions();
 $('#productsBody').innerHTML='';$('#productCount').textContent=productNodes.length+' product(en) geladen';
 productNodes.forEach((card,index)=>{
  const product=productData(card),row=document.createElement('div');row.className='product-row';
  const image=document.createElement('img');image.src=product.image;image.alt=product.name;image.onerror=()=>{image.style.opacity='.3';image.title='Afbeelding niet gevonden: '+product.image;};
  const info=document.createElement('div'),name=document.createElement('b'),meta=document.createElement('p');name.textContent=product.name||'Naamloos product';meta.textContent=product.category+' · '+euroPrice(product.price)+' · '+product.image;info.append(name,meta);
  const actions=document.createElement('div');actions.className='actions';
  const edit=document.createElement('button');edit.type='button';edit.className='btn btn-ghost';edit.dataset.edit=String(index);edit.textContent='Wijzigen';
  const remove=document.createElement('button');remove.type='button';remove.className='btn btn-danger';remove.dataset.remove=String(index);remove.textContent='Verwijderen';
  actions.append(edit,remove);row.append(image,info,actions);$('#productsBody').append(row);
 });
}
function showProductEditor(index=null){
 editingIndex=index;
 const product=index===null?{name:'',price:'',description:'',category:productNodes[0]?productData(productNodes[0]).category:'Gadgets',image:'products/'}:productData(productNodes[index]);
 $('#editorTitle').textContent=index===null?'Nieuw product toevoegen':'Product wijzigen';
 $('#pName').value=product.name;$('#pPrice').value=product.price;$('#pDescription').value=product.description;$('#pCategory').value=product.category;$('#pImage').value=product.image;
 $('#productEditor').hidden=false;$('#pName').focus();
}
function closeProductEditor(){$('#productEditor').hidden=true;editingIndex=null;}
function validImagePath(path){return /^(https?:\/\/|\/?[A-Za-z0-9_./-]+)$/i.test(path)&&!path.split('/').includes('..')&&!/^javascript:/i.test(path);}
function setProductCard(card,product){
 card.dataset.category=product.category;
 const title=card.querySelector('.product-title');if(title)title.textContent=product.name;
 const price=card.querySelector('.price-tag,.product-price');if(price)price.textContent=euroPrice(product.price);
 const description=card.querySelector('.product-description');
 if(description){const eco=description.querySelector('.eco-tag')?.cloneNode(true);description.textContent=product.description;if(eco){description.append(document.createTextNode(' '));description.append(eco);}}
 const image=card.querySelector('.product-image');if(image){image.setAttribute('src',product.image);image.setAttribute('alt',product.name);}
 const cart=card.querySelector('.add-to-cart-btn');if(cart){cart.dataset.name=product.name;cart.dataset.price=Number(product.price).toFixed(2);cart.dataset.image=product.image;if(!cart.dataset.id||!/^\d+$/.test(cart.dataset.id))cart.dataset.id='admin-'+Date.now();}
}
$('#htmlFile').addEventListener('change',async event=>{
 const file=event.target.files?.[0];if(!file)return;
 $('#productStatus').textContent='index.html wordt ingelezen…';$('#prodTools').hidden=true;shopDoc=null;
 try{
  if(!/\.html?$/i.test(file.name))throw new Error('Selecteer een .html-bestand.');
  const source=await file.text();const parsed=new DOMParser().parseFromString(source,'text/html');
  const grid=parsed.querySelector('.products-grid');if(!grid)throw new Error('Geen element .products-grid gevonden. Controleer of je de index.html van de webshop uploadt.');
  const cards=[...grid.querySelectorAll('.product-card')];if(!cards.length)throw new Error('De productlijst bevat geen .product-card elementen.');
  shopDoc=parsed;$('#prodTools').hidden=false;refreshProducts();closeProductEditor();
  $('#productStatus').textContent='✓ '+file.name+' geladen. De producteditor staat hieronder klaar met '+cards.length+' producten.';
  $('#downloadStatus').textContent='';
 }catch(error){shopDoc=null;$('#productStatus').textContent='Upload mislukt: '+error.message;alert('Productbeheer kon index.html niet openen.\n\n'+error.message);}
 event.target.value='';
});
$('#addProduct').addEventListener('click',()=>{if(shopDoc)showProductEditor();});
$('#productsBody').addEventListener('click',event=>{
 const edit=event.target.closest('[data-edit]'),remove=event.target.closest('[data-remove]');
 if(edit){showProductEditor(Number(edit.dataset.edit));return;}
 if(remove){const index=Number(remove.dataset.remove),product=productData(productNodes[index]);if(!confirm('Product “'+product.name+'” verwijderen uit de nieuwe index.html?'))return;productNodes[index].remove();refreshProducts();closeProductEditor();$('#productStatus').textContent='Product verwijderd. Download de bijgewerkte index.html om de wijziging te bewaren.';}
});
$('#saveProduct').addEventListener('click',()=>{
 if(!shopDoc)return;
 const product={name:$('#pName').value.trim(),price:$('#pPrice').value.trim().replace(',','.'),description:$('#pDescription').value.trim(),category:$('#pCategory').value.trim(),image:$('#pImage').value.trim()};
 const price=Number(product.price);
 if(!product.name||!product.category||!product.image||!Number.isFinite(price)||price<0||!validImagePath(product.image)){alert('Vul een naam, geldige prijs, categorie en geldig afbeeldingspad in (bijvoorbeeld products/naam.jpg).');return;}
 product.price=price;
 if(editingIndex!==null){setProductCard(productNodes[editingIndex],product);}else{
  const grid=shopDoc.querySelector('.products-grid'),template=grid?.querySelector('.product-card');if(!template){alert('Geen productkaart als sjabloon gevonden.');return;}
  const card=template.cloneNode(true);const cart=card.querySelector('.add-to-cart-btn');if(cart)cart.dataset.id='';setProductCard(card,product);grid.append(card);
 }
 refreshProducts();closeProductEditor();$('#productStatus').textContent='Wijziging opgeslagen in de editor. Download daarna de bijgewerkte index.html.';
});
$('#cancelProduct').addEventListener('click',closeProductEditor);
$('#dlBtn').addEventListener('click',()=>{
 if(!shopDoc){$('#downloadStatus').textContent='Upload eerst de actuele index.html.';return;}
 updateCategoryOptions();const html='<!doctype html>\n'+shopDoc.documentElement.outerHTML;
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='index.html';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 $('#downloadStatus').textContent='✓ De bijgewerkte index.html is gedownload. Vervang hiermee het huidige index.html-bestand op je website.';
});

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
