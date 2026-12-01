(function(){
  'use strict';
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=c=>c===null||c===undefined?'Check retailer':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
  const date=x=>new Date(x+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('pcph.v2.'+key))??fallback;}catch{return fallback;}};
  let timer,storageWarned=false;
  function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,4500);}
  function write(key,value){try{localStorage.setItem('pcph.v2.'+key,JSON.stringify(value));return true;}catch{if(!storageWarned){toast('Device storage is unavailable. Export your build to keep a copy.');storageWarned=true;}return false;}}
  let data=PC.catalog(PC.validateCatalog(PC_DATA));
  let working=read('working',{name:'My AM5 build',selection:{...data.example},bundleId:data.exampleBundle,quotes:{},notes:''});
  const apiBase=PC_CONFIG.apiBaseUrl||'';
  let route='builder',picker=null,detail=null,priceId=null,compare=[];
  let filters={category:'all',search:'',brand:'all',retailer:'all',sort:'price',priced:true,limit:12};
  let dealFilters={platform:'all',sort:'saving'};
  let watched=read('watched',['9700x',data.example.gpu,'klevv1']);
  function normalizeWorking(w){
    if(!w||typeof w!=='object')w={};
    const selection=Object.fromEntries(Object.entries(w.selection||{}).filter(([cat,id])=>PC.categories.includes(cat)&&PC.part(data,id)?.category===cat));
    const quotes=Object.fromEntries(Object.entries(w.quotes||{}).filter(([id,cents])=>Object.values(selection).includes(id)&&Number.isSafeInteger(cents)&&cents>0&&cents<=100000000));
    return {name:typeof w.name==='string'?w.name.slice(0,70):'My build',selection,quotes,bundleId:PC.eligibleBundle(data,data.bundles.find(b=>b.id===w.bundleId),selection)?w.bundleId:null,notes:typeof w.notes==='string'?w.notes.slice(0,1000):''};
  }
  working=normalizeWorking(working);
  // Upgrade only an untouched legacy starter, leaving custom parts and personal quotes intact.
  if(!read('simpleUiV1',false)){
    const s=working.selection;
    const legacy=s.cpu==='9700x'&&s.motherboard==='b650-x-v2'&&s.storage==='klevv1'&&s.case==='frame4000'&&s.cooler==='pure3';
    if(legacy){
      for(const [category,previous] of [['gpu','zotac5070'],['psu','gt850']]){
        if(s[category]===previous&&!Object.hasOwn(working.quotes,previous))s[category]=data.example[category];
      }
    }
    write('simpleUiV1',true);write('working',working);
  }
  function persist(){working=normalizeWorking(working);write('working',working);}
  function icon(cat){
    const paths={
      cpu:'<rect x="9" y="9" width="22" height="22" rx="2"/><rect x="14" y="14" width="12" height="12" rx="1"/><path d="M14 4v5m6-5v5m6-5v5M14 31v5m6-5v5m6-5v5M4 14h5m-5 6h5m-5 6h5m22-12h5m-5 6h5m-5 6h5"/>',
      motherboard:'<rect x="6" y="4" width="28" height="32" rx="2"/><rect x="11" y="9" width="12" height="12"/><path d="M28 8v15M11 27h18M11 31h18M9 6v3m22 22v5"/>',
      gpu:'<rect x="3" y="10" width="34" height="19" rx="3"/><circle cx="13" cy="19.5" r="6"/><circle cx="27" cy="19.5" r="6"/><circle cx="13" cy="19.5" r="2"/><circle cx="27" cy="19.5" r="2"/><path d="M7 29v4h14v-4M2 7v25M8 19h10m9-5v11"/>',
      ram:'<rect x="3" y="11" width="34" height="15" rx="1"/><path d="M6 26v5h12v-5m4 0v5h12v-5M8 15v7m6-7v7m12-7v7m6-7v7"/>',
      storage:'<rect x="4" y="13" width="32" height="14" rx="2"/><rect x="10" y="16" width="7" height="8"/><rect x="20" y="16" width="7" height="8"/><path d="M34 17h4m-4 6h4M6 19v3"/>',
      cooler:'<rect x="6" y="6" width="28" height="28" rx="3"/><circle cx="20" cy="20" r="10"/><circle cx="20" cy="20" r="3"/><path d="M20 17c-9-12-12-2-3 3M23 20c12-9 2-12-3-3M20 23c9 12 12 2 3-3M17 20c-12 9-2 12 3 3"/>',
      psu:'<path d="M6 10h24l5 5v18H6V10Z"/><path d="M6 10l5-5h24v10H6M30 15v18"/><circle cx="18" cy="24" r="7"/><path d="M13 24h10m-5-5v10"/>',
      case:'<rect x="10" y="3" width="20" height="33" rx="2"/><circle cx="20" cy="14" r="5"/><circle cx="20" cy="26" r="5"/><path d="M14 7h6m4 0h1M13 36v2m14-2v2"/>'
    };
    return '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[cat]||paths.cpu)+'</svg>';
  }
  function specs(p){if(!p)return [];const s=p.specs;return ({
    cpu:[s.socket,s.cores+' cores / '+s.threads+' threads',s.tdp+' W TDP'],
    motherboard:[s.socket,s.memoryType,s.formFactor],
    gpu:[s.vram+' GB VRAM',s.length+' mm',s.tdp+' W board power'],
    ram:[s.capacity+' GB',s.memoryType,s.speed+' MT/s'],
    storage:[s.capacity>=1000?s.capacity/1000+' TB':s.capacity+' GB','PCIe '+s.pcieGen+'.0','M.2 '+s.size],
    cooler:[s.coolingType,s.height+' mm',s.sockets?.join(' / ')],
    psu:[s.wattage+' W',(s.certification||'80 PLUS')+' '+s.efficiency,s.formFactor,s.native16pin?'Native 16-pin':'PCIe 8-pin'],
    case:[s.formFactors?.join(' / '),s.maxGpuLength+' mm GPU',s.maxCoolerHeight+' mm cooler']
  })[p.category]||[];}
  function specsHTML(p){return '<div class="specs">'+specs(p).map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>';}
  function photo(p){
    const image=globalThis.PC_IMAGES?.[p?.id];
    return image&&/^assets\/products\/[a-z0-9-]+\.webp$/.test(image.src)?image:null;
  }
  function productPhoto(p,small=false){
    const image=photo(p),fallback='<span class="photo-fallback">'+icon(p.category)+'</span>';
    if(!image)return fallback;
    return '<button class="photo-open photo-frame'+(small?' part-thumbnail':'')+'" data-photo="'+p.id+'" aria-label="Enlarge photo of '+esc(p.brand+' '+p.model)+'">'+fallback+'<img class="product-photo" src="./'+esc(small?image.thumb:image.src)+'" alt="'+esc(p.brand+' '+p.model)+(image.kind==='family'?' — shared series photo':'')+'" width="'+(small?200:image.width)+'" height="'+(small?200:image.height)+'" loading="lazy" decoding="async"><span class="photo-enlarge" aria-hidden="true">⤢</span></button>';
  }
  function openPhoto(id){
    const p=PC.part(data,id),image=photo(p);if(!image)return;
    $('#photo-title').textContent=p.brand+' '+p.model;
    $('#photo-content').innerHTML='<div class="photo-stage"><img class="zoom-photo" src="./'+esc(image.src)+'" alt="'+esc(p.brand+' '+p.model)+'" width="'+image.width+'" height="'+image.height+'"></div><div class="photo-caption"><div><p>Photo: '+esc(image.credit)+'</p>'+(image.note?'<p class="muted">'+esc(image.note)+'</p>':'')+'</div><div class="actions"><button class="button small" id="photo-zoom" aria-pressed="false">Zoom in</button>'+sourceLink(image.sourceUrl,'Photo source','button small')+'</div></div>';
    $('#photo-dialog').showModal();
  }
  document.addEventListener('load',event=>{
    if(event.target.matches?.('.product-photo'))event.target.closest('.photo-frame')?.classList.add('photo-loaded');
  },true);
  document.addEventListener('error',event=>{
    const img=event.target;if(!img.matches?.('.product-photo,.zoom-photo'))return;
    if(img.matches('.zoom-photo')){img.replaceWith(Object.assign(document.createElement('p'),{className:'muted',textContent:'This photo is unavailable. You can view the original using Photo source.'}));$('#photo-zoom').disabled=true;return;}
    const frame=img.closest('.photo-frame');frame?.classList.remove('photo-loaded');if(frame){frame.disabled=true;frame.removeAttribute('data-photo');frame.setAttribute('aria-label','Product photo unavailable');}img.remove();
  },true);
  const sourceLink=(url,label,cls='')=>'<a class="'+cls+'" href="'+esc(PC.safeUrl(url)||'#')+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
  function stockLabel(status){return status==='out-of-stock'?'Reported out of stock':status==='available'?'Reported available':'Check availability';}
  function buyingNote(store){
    if(store.issue)return store.issue.detail||'This retailer listing has changed. Search for the exact model.';
    const text=[store.offer?.availability,store.stock?.detail].filter(Boolean).join('; '),notes=[];
    for(const [pattern,label] of [[/sold(?: and shipped)? by\s+([^;,\n.]+)/i,'Sold by '],[/ships from\s+([^;,\n.]+)/i,'Ships from '],[/fulfilled by\s+([^;,\n.]+)/i,'Fulfilled by ']]){const match=text.match(pattern);if(match)notes.push(label+match[1].trim());}
    if(/marketplace|other sellers|buying options/i.test(text))notes.push('Marketplace offer; confirm seller');
    if(/free shipping/i.test(text))notes.push('Free shipping advertised');
    if(/Tustin/i.test(text))notes.push('Tustin inventory only; check other stores');
    else if(store.id==='microcenter'&&/store inventory not checked|in.store (?:pickup|only)|pickup only/i.test(text))notes.push('Pickup inventory varies by store');
    return [...new Set(notes)].join(' · ');
  }
  function retailerComparison(p){
    const links=PC_SHOPS.links(data,p.id),best=PC.bestOffer(data,p.id);
    return '<section id="retailer-offers" class="retailer-comparison"><h3>Compare stores</h3><p class="muted">Recorded U.S. prices for this exact model. Confirm stock, seller, shipping and tax at checkout. Search links help you check stores where a price is not recorded.</p><div class="table-wrap"><table class="retailer-table"><thead><tr><th>STORE</th><th>RECORDED PRICE</th><th>AVAILABILITY</th><th>CHECKED</th><th>SHOP</th></tr></thead><tbody>'+links.map(s=>'<tr data-retailer="'+s.id+'"><td><strong>'+esc(s.name)+'</strong>'+(best?.retailerId===s.id?'<br><span class="saving">'+(best.stale?'Best older quote':'Best recent quote')+'</span>':'')+'</td><td>'+(s.offer?money(s.offer.priceCents)+'<small class="offer-scope">'+date(s.offer.capturedAt)+'</small>'+(s.offer.stale?'<br><small class="price-small">Older price record</small>':''):'<span class="price-small">Price not recorded</span>')+'</td><td><span class="stock-status '+s.status+'">'+stockLabel(s.status)+'</span>'+(s.offer?.scope?'<small class="offer-scope">'+esc(s.offer.scope)+'</small>':'')+(buyingNote(s)?'<small class="offer-scope">'+esc(buyingNote(s))+'</small>':'')+'</td><td>'+(s.checkedAt?date(s.checkedAt):'—')+'</td><td>'+sourceLink(s.url,s.exact?'Check price':'Search store','button small')+'</td></tr>').join('')+'</tbody></table></div></section>';
  }
  function head(title,description,actions=''){return '<div class="page-head"><div><p class="eyebrow">PCPARTHUB / '+esc(route.toUpperCase())+'</p><h2>'+title+'</h2><p>'+description+'</p></div><div class="actions">'+actions+'</div></div>';}
  function syncStatus(){
    $('#catalog-count').textContent=data.parts.length;
    const latestPrice=data.priceHistory.reduce((latest,p)=>p.capturedAt>latest?p.capturedAt:latest,data.meta.priceSnapshot||'');
    const coverage=data.meta.priceRefresh?(' · '+data.meta.priceRefresh.priced+' of '+data.meta.priceRefresh.total+' parts have a usable new quote in this refresh.'):'';
    $('#snapshot-label').textContent='Price checks '+date(latestPrice||data.meta.snapshot)+coverage+' Older quotes keep their dates.';
    $$('.nav a').forEach(a=>{a.classList.toggle('active',a.dataset.route===route);if(a.dataset.route===route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    $('#hero').hidden=route!=='builder';
  }
  function render(){syncStatus();({builder:renderBuilder,products:renderProducts,deals:renderDeals,prices:renderPrices})[route]();document.title='PCPartHub — '+({builder:'PC builder',products:'Browse parts',deals:'Micro Center bundles',prices:'Price tracker'})[route];}
  function bundleBanner(b){return b?'<div class="bundle-applied"><span aria-hidden="true">✓</span><div><strong>'+esc(b.name)+' applied</strong><p>'+money(b.priceCents)+' for CPU + motherboard + RAM · '+money(b.regularCents-b.priceCents)+' off the advertised separate price.</p></div><button class="text-button" data-unbundle>Remove deal</button></div>':'';}
  function renderBuilder(){
    const c=PC.check(data,working.selection,working.bundleId,working.quotes),price=c.price;
    const actions='<button class="button small" data-example>Load starter</button><button class="button small" data-export>Export</button><button class="text-button" data-clear>Clear</button>';
    const rows=data.categories.map(cat=>{
      const p=PC.part(data,working.selection[cat.id]),row=price.rows.find(r=>r.category===cat.id),bundled=price.bundle&&Object.values(price.bundle.parts).includes(p?.id);
      return '<div class="part-row"><div class="category-cell">'+(photo(p)?productPhoto(p,true):'<span class="part-icon">'+icon(cat.id)+'</span>')+'<span>'+esc(cat.name)+'</span></div><div class="selected-part">'+(p?'<span class="part-brand">'+esc(p.brand)+'</span><button class="part-title" data-detail="'+p.id+'">'+esc(p.model)+'</button>'+specsHTML(p):'<button class="add-empty" data-pick="'+cat.id+'">+ Choose '+esc(cat.label.toLowerCase())+'</button>')+'</div><div class="row-price">'+(p?bundled?'<span class="saving">In bundle</span>':row.priceCents===null?'<button type="button" class="missing-price" data-shops="'+p.id+'">Check retailer</button>':money(row.priceCents):'—')+'<small>'+(p?bundled?'CPU + board + RAM':row.personal?'Your price':row.offer?esc(row.offer.retailer)+(row.offer.stale?' · older quote':''):'Choose a priced part or enter a price':'Not selected')+'</small></div><div class="row-actions">'+(p?'<button class="button small" data-pick="'+cat.id+'" aria-label="Change '+esc(cat.name)+'">Edit</button><button class="remove" data-remove="'+cat.id+'" aria-label="Remove '+esc(cat.name)+'">×</button>':'')+'</div></div>';
    }).join('');
    const badge=c.failures?'fail':c.complete?'pass':'pending',status=c.failures?c.failures+' issues':c.complete?'Checks pass':'Incomplete';
    $('#content').innerHTML=head('Your next PC, part by part.','Build a complete eight-part system. Compatibility updates as you choose.',actions)+bundleBanner(price.bundle)+'<div class="workspace"><div class="panel"><div class="panel-bar"><label class="name-field"><span>BUILD NAME</span><input id="build-name" maxlength="70" aria-label="Build name" value="'+esc(working.name)+'"></label><span class="count">'+Object.keys(working.selection).length+' / 8 PARTS</span></div>'+rows+'<details class="build-notes"><summary>Build notes</summary><textarea id="build-notes" maxlength="1000" rows="3" aria-label="Build notes" placeholder="What is this build for?">'+esc(working.notes)+'</textarea></details><div class="panel-foot"><span>Your current parts list is kept on this device.</span><button class="text-button" data-import>Import build</button></div></div><aside class="build-sidebar"><div class="summary"><p class="eyebrow">'+(price.complete?'BUILD ESTIMATE':'KNOWN-PRICE SUBTOTAL')+'</p><div class="total">'+money(price.totalCents)+'</div><p class="price-caption">'+(price.unknown.length?price.unknown.length+' selected part(s) need a price.':!c.complete?'Add all parts for a complete build.':'Recorded offers for your selected parts.')+'</p><div class="summary-lines">'+(price.bundle?'<div><span>Bundle package</span><strong>'+money(price.bundle.priceCents)+'</strong></div><div class="saving"><span>Advertised bundle savings</span><strong class="saving">'+money(price.advertisedSaving)+'</strong></div>':'')+'<div><span>Planning power load</span><strong>'+c.estimatedWatts+' W</strong></div><div><span>Suggested PSU minimum</span><strong>'+c.minimumPsu+' W</strong></div></div><button class="button primary full" data-export>Export parts list</button><p class="summary-foot">'+('Your current list stays on this device.')+'<br>USD · Tax, shipping and OS excluded</p></div><div class="compatibility"><div class="compatibility-head"><h3>Compatibility checklist</h3><span class="badge '+badge+'">'+status+'</span></div>'+c.rules.map(r=>'<div class="rule '+r.status+'"><span class="rule-sign" aria-hidden="true">'+(r.status==='pass'?'✓':r.status==='fail'?'!':'·')+'</span><div><strong>'+esc(r.title)+'</strong><p>'+esc(r.detail)+'</p></div></div>').join('')+c.warnings.map(w=>'<p class="warning">'+esc(w)+'</p>').join('')+'<p class="scope">Check BIOS support, RAM QVL, cooler thermals and all cable counts before buying. Power is a planning allowance: CPU turbo (or AMD TDP × 1.35) + GPU board power + 75 W, with 20% reserve.</p></div></aside></div><div class="checks-caption"><div><strong>Start with the platform</strong><p>CPU socket, motherboard and RAM generation establish your build.</p></div><div><strong>Keep the deal intact</strong><p>Changing a bundle component removes its discount automatically.</p></div><div><strong>Make room for everything</strong><p>Check the case, graphics card and cooler dimensions before assembly.</p></div></div>';
  }
  function sorted(parts,sort,retailer='all'){return [...parts].sort((a,b)=>sort==='newest'?b.releaseYear-a.releaseYear||a.model.localeCompare(b.model):sort==='name'?a.model.localeCompare(b.model):(PC.bestOffer(data,a.id,undefined,retailer==='all'?null:retailer)?.priceCents??Infinity)-(PC.bestOffer(data,b.id,undefined,retailer==='all'?null:retailer)?.priceCents??Infinity)||a.model.localeCompare(b.model));}
  function productCard(p,context='catalog'){
    const offer=PC.bestOffer(data,p.id,undefined,context==='catalog'&&filters.retailer!=='all'?filters.retailer:null),issues=context==='picker'?PC.candidateIssues(data,working.selection,p.category,p.id):[];
    const selected=working.selection[p.category]===p.id;
    const shop=PC_SHOPS.productLink(data,p.id),isCurrent=offer?.capturedAt===data.meta.priceSnapshot;
    const shopLabel=shop?(shop.exact?'Shop at '+shop.name:'Search '+shop.name):'Compare stores';
    return '<article class="product"><div class="product-art">'+productPhoto(p)+'<span class="badge">'+p.releaseYear+'</span>'+(photo(p)?.kind==='family'?'<span class="series-photo">Series photo</span>':'')+(context==='catalog'?'<label class="compare-check"><input type="checkbox" data-compare="'+p.id+'" '+(compare.includes(p.id)?'checked':'')+'> Compare</label>':'')+'</div><div class="product-body"><span class="part-brand">'+esc(p.brand)+'</span><h3>'+esc(p.model)+'</h3>'+specsHTML(p)+'<div class="product-bottom"><div class="product-price">'+money(offer?.priceCents)+'<small>'+(offer?(isCurrent?'':'Older quote · ')+date(offer.capturedAt)+' · '+esc(offer.retailer):'Compare stores or add your price')+'</small></div></div>'+(shop?sourceLink(shop.url,shopLabel,'product-shop-link'):'')+'<button class="retailer-compare-link" data-shops="'+p.id+'">Compare stores ↗</button>'+(issues.length?'<p class="badge fail">'+issues.length+' modeled fit issue(s)</p>':'')+'<div class="product-actions"><button class="button small" data-detail="'+p.id+'">Details</button><button class="button primary small" data-add="'+p.id+'">'+(selected?'Selected ✓':'Add to build')+'</button></div></div></article>';
  }
  function renderProducts(){
    const brands=[...new Set(data.parts.map(p=>p.brand))].sort();
    $('#content').innerHTML=head('The parts. The possibilities.','Real hardware from the last ten years, with sources you can check.','<a class="button small" href="./PRODUCT-LINKS.csv" download>Download prices &amp; links</a>')+'<div class="chips" aria-label="Component categories">'+[{id:'all',name:'All parts'},...data.categories].map(c=>'<button class="chip '+(filters.category===c.id?'active':'')+'" data-category="'+c.id+'">'+esc(c.name)+' <span class="chip-count">'+(c.id==='all'?data.parts.length:data.parts.filter(p=>p.category===c.id).length)+'</span></button>').join('')+'</div><div class="toolbar catalog-toolbar"><div class="search"><svg class="search-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.7"/><path d="m15 15 4 4"/></svg><input id="product-search" type="search" placeholder="Search model, brand, part number or spec…" aria-label="Search products" value="'+esc(filters.search)+'"><button type="button" class="search-clear" data-clear-search="product" aria-label="Clear part search" hidden>×</button></div><div class="catalog-filters"><label class="sort">Brand<select id="brand-filter"><option value="all">All brands</option>'+brands.map(b=>'<option '+(filters.brand===b?'selected':'')+'>'+esc(b)+'</option>').join('')+'</select></label><label class="sort">Retailer<select id="retailer-filter"><option value="all">All stores</option>'+[...PC_SHOPS.stores,...data.retailers.filter(r=>!PC_SHOPS.stores.some(s=>s.id===r.id))].map(r=>'<option value="'+r.id+'" '+(filters.retailer===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label><label class="sort">Sort<select id="product-sort">'+[['price','Price: low to high'],['name','Name'],['newest','Newest']].map(([v,n])=>'<option value="'+v+'" '+(filters.sort===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label class="checkbox"><input id="priced-only" type="checkbox" '+(filters.priced?'checked':'')+'> With recorded price</label></div></div><div class="results-bar"><span id="catalog-status" role="status"></span><span>USD · recorded quotes</span></div><div id="catalog-results"></div>';
    renderCatalogResults();
  }
  function renderCatalogResults(){
    $('[data-clear-search="product"]').hidden=!filters.search;
    const matches=sorted(data.parts.filter(p=>(filters.category==='all'||p.category===filters.category)&&(filters.brand==='all'||p.brand===filters.brand)&&(filters.retailer==='all'||PC.bestOffer(data,p.id,undefined,filters.retailer))&&(!filters.priced||PC.bestOffer(data,p.id,undefined,filters.retailer==='all'?null:filters.retailer))&&PC.matchesSearch(p,filters.search,specs(p))),filters.sort,filters.retailer);
    $('#catalog-status').textContent=matches.length+' '+(matches.length===1?'part':'parts')+' found · '+data.parts.length+' in the curated catalog';
    $('#catalog-results').innerHTML='<div class="product-grid">'+(matches.length?matches.slice(0,filters.limit).map(p=>productCard(p)).join(''):'<div class="empty"><p>No parts match this search and its filters.</p><button type="button" class="button small" data-reset-catalog>Reset search and filters</button></div>')+'</div>'+(matches.length>filters.limit?'<div class="load-more"><button class="button" data-more>Show more parts ('+(matches.length-filters.limit)+' remaining)</button></div>':'')+(compare.length?'<div class="compare-tray"><span>'+compare.length+' / 3 '+esc(PC.part(data,compare[0])?.category)+' parts selected</span><div class="actions"><button class="text-button" data-clear-compare>Clear</button><button class="button primary small" data-show-compare '+(compare.length<2?'disabled':'')+'>Compare parts</button></div></div>':'');
  }
  function renderPicker(){
    if(!picker)return;const q=$('#picker-search').value,matching=$('#compatible-only').checked;
    $('[data-clear-search="picker"]').hidden=!q;
    const parts=sorted(data.parts.filter(p=>p.category===picker&&PC.matchesSearch(p,q,specs(p))&&(!$('#picker-priced-only').checked||PC.bestOffer(data,p.id))&&(!matching||!PC.candidateIssues(data,working.selection,picker,p.id).length)),$('#picker-sort').value);
    $('#picker-context').textContent=parts.length+' '+(matching?'matching ':'')+'parts · Fit checks use the parts currently selected.';
    $('#picker-results').innerHTML=parts.length?parts.map(p=>productCard(p,'picker')).join(''):'<p class="empty">No matching priced parts. Clear your search or adjust the price and compatibility filters.</p>';
  }
  function openPicker(cat){picker=cat;$('#picker-title').textContent='Choose your '+data.categories.find(c=>c.id===cat).label.toLowerCase();$('#picker-search').value='';$('#compatible-only').checked=true;$('#picker-priced-only').checked=true;renderPicker();$('#picker-dialog').showModal();$('#picker-search').focus();}
  function addPart(id){
    const p=PC.part(data,id);if(!p)return;const old=working.selection[p.category];delete working.quotes[old];working.selection[p.category]=id;
    const before=working.bundleId;persist();if($('#picker-dialog').open)$('#picker-dialog').close();if($('#detail-dialog').open)$('#detail-dialog').close();render();
    toast(before&&!working.bundleId?'Part added. The previous bundle discount no longer applies.':p.model+' added to your build.');
  }
  function renderDetail(id){
    const p=PC.part(data,id);if(!p)return;detail=id;
    $('#detail-title').textContent=p.model;
    const offers=PC.latestOffers(data,id),keys=Object.keys(p.specs);
    $('#detail-content').innerHTML='<div class="detail-layout"><div><div class="product-art detail-art">'+productPhoto(p)+'</div>'+(photo(p)?'<p class="image-credit">Photo: '+esc(photo(p).credit)+(photo(p).kind==='family'?' · Shared series photo':'')+' · Click to enlarge</p>':'')+'<div class="detail-meta"><span class="badge">'+p.releaseYear+' introduction '+(p.releasePrecision==='family-year'?'(family)':'(year)')+'</span></div><p class="muted">'+esc(p.brand)+(p.mpn?' · '+esc(p.mpn):'')+'<br>Specifications checked '+date(p.checkedAt)+'.</p><div class="detail-meta">'+sourceLink(p.sourceUrl,'Product/spec source','button small')+(p.releaseSourceUrl?sourceLink(p.releaseSourceUrl,'Introduction source','button small'):'')+'</div><button class="button primary full" data-add="'+p.id+'">Add to build</button></div><dl class="detail-specs">'+keys.map(key=>'<div><dt>'+esc(key.replace(/([A-Z])/g,' $1'))+'</dt><dd>'+esc(Array.isArray(p.specs[key])?p.specs[key].join(', '):typeof p.specs[key]==='boolean'?p.specs[key]?'Yes':'No':p.specs[key])+'</dd></div>').join('')+'</dl></div>'+retailerComparison(p)+'<form class="quote-form" id="quote-form"><label class="field">Your own price (USD)<input id="personal-price" type="number" min="0.01" max="1000000" step="0.01" required placeholder="Enter a retailer quote" value="'+(working.quotes[id]?working.quotes[id]/100:'')+'"></label><button class="button">Use my price & add</button><button type="button" class="button" data-watch="'+id+'">'+(watched.includes(id)?'Unwatch':'Watch price')+'</button></form><p class="muted">Personal prices stay with this parts list and its JSON export; they do not change retailer price history. Watching adds this part to your tracker; it does not send notifications.</p>';
  }
  function openDetail(id){renderDetail(id);$('#detail-dialog').showModal();}
  function showCompare(){
    const parts=compare.map(id=>PC.part(data,id)).filter(Boolean);if(parts.length<2)return;
    const keys=[...new Set(parts.flatMap(p=>Object.keys(p.specs)))];
    $('#compare-content').innerHTML='<div class="table-wrap"><table class="compare-table"><thead><tr><th>SPECIFICATION</th>'+parts.map(p=>'<th><div class="compare-art">'+productPhoto(p)+'</div>'+esc(p.brand)+'<br>'+esc(p.model)+'</th>').join('')+'</tr></thead><tbody><tr><td>Recorded price</td>'+parts.map(p=>'<td>'+money(PC.bestOffer(data,p.id)?.priceCents)+'</td>').join('')+'</tr><tr><td>Introduction year</td>'+parts.map(p=>'<td>'+p.releaseYear+'</td>').join('')+'</tr>'+keys.map(key=>'<tr><td>'+esc(key.replace(/([A-Z])/g,' $1'))+'</td>'+parts.map(p=>'<td>'+esc(Array.isArray(p.specs[key])?p.specs[key].join(', '):p.specs[key]??'—')+'</td>').join('')+'</tr>').join('')+'<tr><td>Choose a part</td>'+parts.map(p=>'<td><button class="button primary small" data-add="'+p.id+'">Add to build</button><br>'+sourceLink(p.sourceUrl,'Specifications')+'</td>').join('')+'</tr></tbody></table></div>';
    $('#compare-dialog').showModal();
  }
  function dealCard(b){
    const matching=PC.eligibleBundle(data,b,working.selection),fresh=b.active!==false&&PC.age(b.capturedAt)>=0&&PC.age(b.capturedAt)<=30,separate=Object.values(b.parts).map(id=>PC.bestOffer(data,id)?.priceCents),cheapest=separate.every(x=>x!==undefined)?separate.reduce((a,c)=>a+c,0)-b.priceCents:null;
    return '<article class="deal-card"><div class="deal-heading"><p class="eyebrow">MICRO CENTER / '+esc(b.tag)+'</p><span class="badge '+(fresh?'pass':'pending')+'">'+(fresh?'USA AD':'OLDER RECORD')+'</span></div><h3>'+esc(b.name)+'</h3>'+Object.entries(b.parts).map(([cat,id])=>{const p=PC.part(data,id);return '<div class="bundle-item">'+(photo(p)?productPhoto(p,true):'<span class="part-icon">'+icon(cat)+'</span>')+'<div><strong>'+esc(p.model)+'</strong><small>'+esc(p.brand)+' · '+esc(data.categories.find(c=>c.id===cat).name)+'</small></div></div>';}).join('')+'<div class="deal-cost"><div><div class="regular">'+money(b.regularCents)+' separately (advertised)</div><div class="deal-price">'+money(b.priceCents)+'</div></div><div class="saving">Save '+money(b.regularCents-b.priceCents)+'<small>'+(cheapest===null?'No complete separate quote':cheapest>=0?money(cheapest)+' below separate-part estimates':'Recorded separate quotes cost less')+'</small></div></div><div class="deal-actions"><button class="button primary" data-bundle="'+b.id+'" '+(!fresh?'disabled':'')+'>'+(matching?'Use this matched deal':'Use bundle in build')+'</button>'+sourceLink(b.sourceUrl,'View retailer ad','button')+'</div><p class="scope">Checked '+date(b.capturedAt)+' · In-store pickup only · Availability varies. Exact parts, no substitutions. Complete-bundle return conditions apply.</p></article>';
  }
  function moreDealsHtml(ads){
    if(!ads.length)return '';
    return '<section class="extra-deals"><p class="eyebrow">MORE AT MICRO CENTER</p><h3>Other advertised bundles</h3><p class="muted">These packages include parts outside the catalog. Open the retailer ad to view the exact items and check pickup availability.</p><div class="extra-deals-grid">'+ads.map(b=>'<article class="deal-card extra-deal"><div class="deal-heading"><p class="eyebrow">'+esc(b.platform)+'</p><span class="badge pass">USA AD</span></div><h4>'+esc(b.name)+'</h4><ul>'+b.items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul><div class="deal-cost"><div><div class="regular">'+money(b.regularCents)+' separately (advertised)</div><div class="deal-price">'+money(b.priceCents)+'</div></div><div class="saving">Save '+money(b.regularCents-b.priceCents)+'</div></div>'+sourceLink(b.sourceUrl,'View retailer ad','button small')+'<p class="scope">Checked '+date(b.capturedAt)+' · In-store pickup</p></article>').join('')+'</div></section>';
  }
  function renderDeals(){
    const current=b=>b.active!==false&&PC.age(b.capturedAt)>=0&&PC.age(b.capturedAt)<=30;
    const active=data.bundles.filter(current),additional=(data.meta.retailerBundles||[]).filter(current);
    const maximum=Math.max(0,...[...active,...additional].map(b=>b.regularCents-b.priceCents));
    const order=(a,b)=>dealFilters.sort==='price'?a.priceCents-b.priceCents:(b.regularCents-b.priceCents)-(a.regularCents-a.priceCents);
    const bundles=active.filter(b=>dealFilters.platform==='all'||PC.part(data,b.parts.cpu).specs.socket===dealFilters.platform).sort(order);
    const visibleAds=additional.filter(b=>dealFilters.platform==='all'||b.platform===dealFilters.platform).sort(order);
    $('#content').innerHTML=head('Three parts. One better price.','U.S. advertised CPU + motherboard + RAM bundles from Micro Center.')+'<div class="deal-intro"><div><p class="eyebrow">THE PLATFORM IS WHERE YOU SAVE</p><h3>Give your build a head start.</h3><p>Add a bundle to your parts list and see its package price in your estimate. Compare savings against the advertised regular total and the exact parts’ lowest recorded quotes.</p></div><aside><strong>Up to '+money(maximum)+' off</strong>Across '+(active.length+additional.length)+' current ads · Checked '+date([...data.bundles].map(b=>b.capturedAt).sort().at(-1)||data.meta.snapshot)+'<br>In-store purchase required; confirm availability.</aside></div><div class="results-bar"><div class="chips">'+[['all','All bundles'],['AM4','AMD AM4'],['AM5','AMD AM5'],['LGA1851','Intel LGA1851']].map(([v,n])=>'<button class="chip '+(dealFilters.platform===v?'active':'')+'" data-platform="'+v+'">'+n+'</button>').join('')+'</div><label class="sort">Sort<select id="deal-sort"><option value="saving" '+(dealFilters.sort==='saving'?'selected':'')+'>Largest savings</option><option value="price" '+(dealFilters.sort==='price'?'selected':'')+'>Lowest price</option></select></label></div><div class="deals-grid">'+(bundles.length?bundles.map(dealCard).join(''):'<p class="empty">No bundles for this platform can be applied to the builder.</p>')+'</div>'+moreDealsHtml(visibleAds)+'<p class="scope">'+sourceLink('https://www.microcenter.com/site/content/bundle-and-save.aspx','Micro Center bundle terms')+' · One bundle per customer. Prices are recorded U.S. advertisements. Check your store for the checkout price and availability.</p>';
  }
  function applyBundle(id){
    const b=data.bundles.find(b=>b.id===id);if(!b||b.active===false||PC.age(b.capturedAt)<0||PC.age(b.capturedAt)>30)return toast('That bundle is no longer current. Check the retailer for a new offer.');
    for(const [cat,id] of Object.entries(b.parts)){delete working.quotes[working.selection[cat]];working.selection[cat]=id;}
    working.bundleId=b.id;persist();location.hash='builder';render();toast(b.name+' applied. Check the remaining components for fit.');
  }
  function renderPrices(){
    watched=watched.filter(id=>PC.part(data,id));if(!priceId||!PC.part(data,priceId))priceId=watched[0]||data.parts.find(p=>PC.bestOffer(data,p.id))?.id||data.parts[0]?.id;
    const p=PC.part(data,priceId);if(!p){$('#content').innerHTML=head('Price tracker','No eligible products in the catalog.');return;}
    const history=PC.history(data,p.id),offers=PC.latestOffers(data,p.id),best=offers[0];
    let chart='<div class="chart-single"><strong>'+money(best?.priceCents)+'</strong>'+(history.length?'One verified observation so far · '+date(history[0].date)+'.<br>History grows as new prices are recorded.':'No verified quote yet. Add a personal price from product details, or check the manufacturer source.')+'</div>';
    if(history.length>1){
      const min=Math.min(...history.map(h=>h.priceCents)),max=Math.max(...history.map(h=>h.priceCents)),range=max-min||1;
      const points=history.map((h,i)=>[40+i/(history.length-1)*680,175-(h.priceCents-min)/range*130]);
      chart='<svg viewBox="0 0 760 210" role="img" aria-label="Lowest recorded price history"><polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#a5e66c" stroke-width="3"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#a5e66c"/>').join('')+'<text x="40" y="203" fill="#a0aab7" font-size="12">'+esc(history[0].date)+'</text><text x="608" y="203" fill="#a0aab7" font-size="12">'+esc(history.at(-1).date)+'</text><text x="40" y="21" fill="#a0aab7" font-size="12">'+money(min)+' – '+money(max)+'</text></svg>';
    }
    $('#content').innerHTML=head('A price needs a little context.','Compare actual observations. Every record keeps its retailer, source and date.')+'<div class="toolbar"><label class="field"><span class="visually-hidden">Tracked product</span><select id="price-product" aria-label="Choose a product to track">'+data.parts.map(x=>'<option value="'+x.id+'" '+(x.id===priceId?'selected':'')+'>'+esc(x.brand+' '+x.model)+'</option>').join('')+'</select></label><button class="button small" data-watch="'+p.id+'">'+(watched.includes(p.id)?'Remove from watchlist':'Add to watchlist')+'</button></div><div class="price-workspace"><aside class="watch-panel"><h3>Your watchlist <span class="badge">'+watched.length+'</span></h3><div class="watch-list">'+(watched.length?watched.map(id=>{const x=PC.part(data,id);return '<button class="watch-item '+(id===priceId?'active':'')+'" data-price="'+id+'"><span>'+esc(x.model)+'</span>'+money(PC.bestOffer(data,id)?.priceCents)+'</button>';}).join(''):'<p class="muted">Choose a product and add it to your watchlist.</p>')+'</div><p class="scope">Watchlist is stored on this device. No email alerts.</p></aside><div class="chart-panel"><div class="chart-top"><div><span class="part-brand">'+esc(p.brand)+'</span><h3>'+esc(p.model)+'</h3>'+specsHTML(p)+'</div><button class="button small" data-detail="'+p.id+'">Product details ↗</button></div><div class="chart">'+chart+'</div><p class="muted">Chart shows the lowest recorded retailer quote for each date. '+history.length+' observed date(s); no generated historical prices.</p>'+retailerComparison(p)+(history.length>1?'<details class="scope"><summary>All observed dates</summary><table><tbody>'+history.map(h=>'<tr><td>'+date(h.date)+'</td><td>'+money(h.priceCents)+'</td></tr>').join('')+'</tbody></table></details>':'')+'</div></div>';
  }
  function exportBuild(b=working){
    const portable=normalizeWorking(b);
    const json={format:'pcparthub-build',version:2,...portable,exportedAt:new Date().toISOString()};
    const blob=new Blob([JSON.stringify(json,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(b.name||'PC-build').replace(/[^a-z0-9 -]/gi,'').slice(0,50)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function loadCatalog(notify=false){
    try{
      const response=await fetch(apiBase+'/api/catalog',{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Catalog unavailable');
      data=PC.catalog(PC.validateCatalog(await response.json()));working=normalizeWorking(working);persist();render();
      if(notify)toast('Prices and product records refreshed. Each quote keeps its checked date.');
    }catch{if(notify)toast('Using the included catalog. Each quote keeps its checked date.');}
  }
  function eventError(e){toast(e.message||'That action could not be completed.');}
  document.addEventListener('click',async event=>{
    const b=event.target.closest('button,a');if(!b)return;
    try{
      if(b.hasAttribute('data-close'))return b.closest('dialog').close();
      if(b.dataset.photo)return openPhoto(b.dataset.photo);
      if(b.id==='photo-zoom'){const stage=$('#photo-dialog .photo-stage'),zoomed=stage.classList.toggle('is-zoomed');b.setAttribute('aria-pressed',String(zoomed));b.textContent=zoomed?'Fit image':'Zoom in';return;}
      if(b.dataset.pick)return openPicker(b.dataset.pick);
      if(b.dataset.detail)return openDetail(b.dataset.detail);
      if(b.dataset.shops){openDetail(b.dataset.shops);$('#retailer-offers').scrollIntoView({block:'start'});return;}
      if(b.dataset.add){addPart(b.dataset.add);if($('#compare-dialog').open)$('#compare-dialog').close();return;}
      if(b.dataset.remove){delete working.quotes[working.selection[b.dataset.remove]];delete working.selection[b.dataset.remove];persist();render();return;}
      if(b.hasAttribute('data-example')){working={name:'My AM5 build',selection:{...data.example},bundleId:data.exampleBundle,quotes:{},notes:''};persist();render();toast('Starter parts list loaded.');return;}
      if(b.hasAttribute('data-clear')){working={name:'My new build',selection:{},quotes:{},bundleId:null,notes:''};persist();render();return;}
      if(b.hasAttribute('data-unbundle')){working.bundleId=null;persist();render();return;}
      if(b.hasAttribute('data-export'))return exportBuild();
      if(b.hasAttribute('data-import'))return $('#import-file').click();
      if(b.dataset.category){filters.category=b.dataset.category;filters.limit=12;renderProducts();return;}
      if(b.dataset.clearSearch){
        const input=b.dataset.clearSearch==='product'?$('#product-search'):$('#picker-search');
        input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();return;
      }
      if(b.hasAttribute('data-reset-catalog')){
        filters={category:'all',search:'',brand:'all',retailer:'all',sort:'price',priced:true,limit:12};
        renderProducts();$('#product-search').focus();return;
      }
      if(b.hasAttribute('data-more')){filters.limit+=12;renderCatalogResults();return;}
      if(b.hasAttribute('data-clear-compare')){compare=[];renderCatalogResults();return;}
      if(b.hasAttribute('data-show-compare'))return showCompare();
      if(b.dataset.platform){dealFilters.platform=b.dataset.platform;renderDeals();return;}
      if(b.dataset.bundle)return applyBundle(b.dataset.bundle);
      if(b.dataset.watch){const id=b.dataset.watch;watched=watched.includes(id)?watched.filter(x=>x!==id):[...watched,id];write('watched',watched);if($('#detail-dialog').open)renderDetail(detail);if(route==='prices')renderPrices();return;}
      if(b.dataset.price){priceId=b.dataset.price;renderPrices();return;}
      if(b.id==='about')return $('#about-dialog').showModal();
      if(b.id==='reload-data'){b.disabled=true;try{await loadCatalog(true);}finally{b.disabled=false;}return;}
    }catch(e){eventError(e);}
  });
  document.addEventListener('input',event=>{
    const el=event.target;
    if(el.id==='build-name'){working.name=el.value;write('working',working);}
    if(el.id==='build-notes'){working.notes=el.value;write('working',working);}
    if(el.id==='product-search'){filters.search=el.value;filters.limit=12;renderCatalogResults();}
    if(el.id==='picker-search')renderPicker();
  });
  document.addEventListener('change',event=>{
    const el=event.target;
    if(el.id==='brand-filter'){filters.brand=el.value;filters.limit=12;renderCatalogResults();}
    if(el.id==='retailer-filter'){filters.retailer=el.value;filters.limit=12;renderCatalogResults();}
    if(el.id==='product-sort'){filters.sort=el.value;renderCatalogResults();}
    if(el.id==='priced-only'){filters.priced=el.checked;filters.limit=12;renderCatalogResults();}
    if(['compatible-only','picker-priced-only','picker-sort'].includes(el.id))renderPicker();
    if(el.dataset.compare){
      const id=el.dataset.compare,p=PC.part(data,id);
      if(el.checked){if(compare.length>=3){el.checked=false;return toast('Compare up to three parts at a time.');}if(compare.length&&PC.part(data,compare[0]).category!==p.category){el.checked=false;return toast('Select parts from the same category to compare.');}compare.push(id);}else compare=compare.filter(x=>x!==id);renderCatalogResults();
    }
    if(el.id==='deal-sort'){dealFilters.sort=el.value;renderDeals();}
    if(el.id==='price-product'){priceId=el.value;renderPrices();}
    if(el.id==='import-file'){importFile(el.files[0]).catch(eventError);el.value='';}
  });
  async function importFile(file){
    if(!file)return;if(file.size>20000)throw Error('Choose a build JSON file under 20 KB.');
    const value=JSON.parse(await file.text());
    if(value.format!=='pcparthub-build'||value.version!==2)throw Error('This is not a PCPartHub version 2 build export.');
    PC.validateSelection(data,value.selection);PC.validateQuotes(data,value.selection,value.quotes||{});
    working=normalizeWorking(value);persist();location.hash='builder';render();toast('Build imported to your current parts list.');
  }
  document.addEventListener('submit',async event=>{
    const form=event.target;event.preventDefault();
    try{
      if(form.id==='quote-form'){
        const raw=$('#personal-price').value,cents=Math.round(Number(raw)*100);
        if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||cents<=0||cents>100000000)throw Error('Enter a USD price with at most two decimal places.');
        const id=detail;addPart(id);working.quotes[id]=cents;persist();render();toast('Personal price added to this build.');return;
      }
    }catch(e){eventError(e);}
  });
  function navigate(){const next=location.hash.slice(1);route=['builder','products','deals','prices'].includes(next)?next:'builder';if(['saved','optimizer'].includes(next))history.replaceState(null,'','#builder');render();}
  window.addEventListener('hashchange',navigate);
  navigate();if(!read('deviceOnly',false))loadCatalog();
})();
