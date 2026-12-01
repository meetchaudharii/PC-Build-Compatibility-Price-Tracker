(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.PC=factory();})(globalThis,function(){
  'use strict';
  const categories=['cpu','motherboard','gpu','ram','storage','cooler','psu','case'];
  const day=()=>new Date().toISOString().slice(0,10);
  const dateOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
  function safeUrl(x){try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
  function age(date,now=day()){return Math.floor((Date.parse(now)-Date.parse(date))/86400000);}
  function recent(p,now=day()){
    const cutoff=new Date(now+'T00:00:00Z');cutoff.setUTCFullYear(cutoff.getUTCFullYear()-10);
    const first=p.releaseDate||p.releaseYear+'-01-01';
    return dateOK(first)&&first>=cutoff.toISOString().slice(0,10)&&first<=now;
  }
  const part=(d,id)=>d.parts.find(p=>p.id===id);
  const searchAliases={cpu:'cpu processor',motherboard:'motherboard mainboard mobo',gpu:'gpu graphics card video card',ram:'ram memory kit',storage:'storage solid state drive ssd nvme',cooler:'cpu cooler cooling',psu:'psu power supply',case:'pc case chassis'};
  const searchText=value=>String(value??'').normalize('NFKD').replace(/[\u0300-\u036f™®]/g,'').toLowerCase().replace(/\+/g,' plus ').replace(/(\d)(gb|tb|mhz|mm|w)\b/g,'$1 $2').replace(/[^a-z0-9]+/g,' ').trim();
  function matchesSearch(p,query,displaySpecs=[]){
    const terms=searchText(query).split(' ').filter(Boolean);
    if(!terms.length)return true;
    const fields=[p.brand,p.model,p.mpn,p.id,p.releaseYear,searchAliases[p.category],...Object.values(p.specs||{}).flat().filter(x=>typeof x==='string'||typeof x==='number'),...displaySpecs].map(searchText).filter(Boolean);
    const compact=fields.map(x=>x.replaceAll(' ',''));
    const words=fields.flatMap(x=>x.split(' '));
    return terms.every(term=>words.some(word=>term.length>2?word.includes(term):word===term||word.startsWith(term))||term.length>2&&compact.some(field=>field.includes(term)));
  }
  function validateSelection(d,s){
    if(!s||typeof s!=='object'||Array.isArray(s))throw Error('A component selection is required.');
    for(const [cat,id] of Object.entries(s))if(!categories.includes(cat)||typeof id!=='string'||part(d,id)?.category!==cat)throw Error('Invalid or retired component selection.');
    return s;
  }
  function validateCatalog(d){
    if(!d||!Array.isArray(d.parts)||!Array.isArray(d.priceHistory)||!Array.isArray(d.bundles)||!Array.isArray(d.retailers)||!Array.isArray(d.categories)||!dateOK(d.meta?.snapshot))throw Error('Incomplete catalog.');
    if(d.categories.length!==8||new Set(d.categories.map(c=>c.id)).size!==8||categories.some(c=>!d.categories.some(x=>x.id===c&&typeof x.name==='string'&&typeof x.label==='string')))throw Error('Eight component categories are required.');
    const ids=new Set(),retailers=new Set();
    for(const r of d.retailers){if(!/^[a-z0-9-]{1,60}$/.test(r.id)||typeof r.name!=='string'||!safeUrl(r.url)||retailers.has(r.id))throw Error('Invalid retailer.');retailers.add(r.id);}
    const fields={cpu:['cores','threads','tdp'],motherboard:['maxMemory','m2'],gpu:['vram','length','tdp','recommendedPsu'],ram:['capacity','speed','modules'],storage:['capacity','size','pcieGen'],cooler:['height'],psu:['wattage'],case:['maxGpuLength','maxCoolerHeight']};
    for(const p of d.parts){
      if(!/^[a-z0-9-]{1,70}$/.test(p.id)||ids.has(p.id)||!categories.includes(p.category)||typeof p.model!=='string'||typeof p.brand!=='string'||!p.specs||!Number.isInteger(p.releaseYear)||p.releaseYear<2010||p.releaseYear>new Date().getUTCFullYear()||!safeUrl(p.sourceUrl)||!dateOK(p.checkedAt))throw Error('Invalid product or source.');
      ids.add(p.id);
      for(const f of fields[p.category])if(!Number.isFinite(p.specs[f])||p.specs[f]<=0)throw Error('Invalid product specification: '+p.id+' '+f);
      if(['cpu','motherboard'].includes(p.category)&&typeof p.specs.socket!=='string')throw Error('Missing socket.');
      if(['ram','motherboard'].includes(p.category)&&!['DDR4','DDR5'].includes(p.specs.memoryType))throw Error('Missing memory generation.');
      if(p.category==='cooler'&&!Array.isArray(p.specs.sockets)||p.category==='case'&&(!Array.isArray(p.specs.formFactors)||!Array.isArray(p.specs.psuFormFactors)))throw Error('Missing physical compatibility.');
      if(p.releaseDate&&!dateOK(p.releaseDate))throw Error('Invalid release date.');
    }
    for(const p of d.priceHistory){
      if(!ids.has(p.componentId)||!retailers.has(p.retailerId)||!Number.isSafeInteger(p.priceCents)||p.priceCents<=0||p.priceCents>100000000||!dateOK(p.capturedAt)||p.capturedAt>day()||!safeUrl(p.sourceUrl))throw Error('Invalid price observation.');
      const retailer=d.retailers.find(r=>r.id===p.retailerId);
      if(new URL(p.sourceUrl).hostname.replace(/^www\./,'')!==new URL(retailer.url).hostname.replace(/^www\./,''))throw Error('Price source must match its retailer.');
    }
    for(const field of ['stockChecks','retailerListings']){
      if(d[field]!==undefined&&!Array.isArray(d[field]))throw Error('Invalid retailer records.');
      for(const r of d[field]||[]){
        const store=d.retailers.find(s=>s.id===r.retailerId),url=safeUrl(r.sourceUrl);
        if(!ids.has(r.componentId)||!store||!url||!dateOK(r.checkedAt)||r.checkedAt>day()||new URL(url).hostname.replace(/^www\./,'')!==new URL(store.url).hostname.replace(/^www\./,''))throw Error('Invalid retailer product source.');
        if(field==='stockChecks'&&!['available','out-of-stock','unknown'].includes(r.status))throw Error('Invalid stock status.');
        if(field==='retailerListings'&&r.valid!==undefined&&typeof r.valid!=='boolean')throw Error('Invalid listing verification.');
      }
    }
    const bundleIds=new Set();
    for(const b of d.bundles){
      if(!/^[a-z0-9-]{1,70}$/.test(b.id)||bundleIds.has(b.id)||typeof b.name!=='string'||!safeUrl(b.sourceUrl)||!retailers.has(b.retailerId)||!dateOK(b.capturedAt)||b.capturedAt>day()||!Number.isSafeInteger(b.priceCents)||b.priceCents<=0||!Number.isSafeInteger(b.regularCents)||b.regularCents<b.priceCents)throw Error('Invalid bundle.');
      validateSelection(d,b.parts);if(Object.keys(b.parts).sort().join()!=='cpu,motherboard,ram')throw Error('Bundle must have the exact CPU, motherboard and RAM.');
      bundleIds.add(b.id);
    }
    if(d.meta.retailerBundles!==undefined&&!Array.isArray(d.meta.retailerBundles))throw Error('Invalid retailer bundle listings.');
    for(const b of d.meta.retailerBundles||[]){
      const u=safeUrl(b.sourceUrl);
      if(typeof b.name!=='string'||!['AM4','AM5','LGA1851'].includes(b.platform)||!Array.isArray(b.items)||b.items.length!==3||b.items.some(x=>typeof x!=='string'||!x.trim())||
        !Number.isSafeInteger(b.priceCents)||b.priceCents<=0||!Number.isSafeInteger(b.regularCents)||b.regularCents<b.priceCents||
        !dateOK(b.capturedAt)||b.capturedAt>day()||!u||!/^https:\/\/www\.microcenter\.com\/product\/\d+\//.test(u))throw Error('Invalid retailer bundle listing.');
    }
    return d;
  }
  function catalog(d,now=day()){
    const parts=d.parts.filter(p=>recent(p,now)),ids=new Set(parts.map(p=>p.id));
    return {...d,parts,priceHistory:d.priceHistory.filter(p=>ids.has(p.componentId)),stockChecks:(d.stockChecks||[]).filter(p=>ids.has(p.componentId)),retailerListings:(d.retailerListings||[]).filter(p=>ids.has(p.componentId)),bundles:d.bundles.filter(b=>Object.values(b.parts).every(id=>ids.has(id))),example:Object.fromEntries(Object.entries(d.example||{}).filter(([,id])=>ids.has(id)))};
  }
  function stockFor(d,id,retailerId,now=day()){
    const checks=(d.stockChecks||[]).filter(s=>s.componentId===id&&s.retailerId===retailerId&&s.checkedAt<=now).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt));
    return checks[0]||null;
  }
  function offerStatus(offer){return /out[ -]?of[ -]?stock|sold[ -]?out|currently unavailable|no longer available|discontinued|back[ -]?order|pre[ -]?order/i.test(offer.availability||'')?'out-of-stock':/in[ -]?stock|available to ship/i.test(offer.availability||'')?'available':'unknown';}
  function latestOffers(d,id,now=day()){
    const map=new Map();
    for(const p of d.priceHistory){if(p.componentId!==id||p.capturedAt>now)continue;const old=map.get(p.retailerId);if(!old||p.capturedAt>=old.capturedAt)map.set(p.retailerId,p);}
    return [...map.values()].map(p=>{
      const check=stockFor(d,id,p.retailerId,now),stock=check&&check.checkedAt>=p.capturedAt?check:null;
      const listing=(d.retailerListings||[]).filter(r=>r.componentId===id&&r.retailerId===p.retailerId&&r.checkedAt<=now).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt))[0];
      return {...p,stock,listingInvalid:listing?.valid===false&&listing.checkedAt>=p.capturedAt,status:stock?.status||offerStatus(p),stale:age(p.capturedAt,now)>7,retailer:d.retailers.find(r=>r.id===p.retailerId)?.name||p.retailerId};
    }).sort((a,b)=>a.priceCents-b.priceCents);
  }
  function bestOffer(d,id,now=day(),retailerId=null){
    const usable=latestOffers(d,id,now).filter(p=>!p.listingInvalid&&p.status!=='out-of-stock'&&(!retailerId||p.retailerId===retailerId));
    return usable.find(p=>!p.stale)||usable.find(p=>age(p.capturedAt,now)<=30)||usable[0]||null;
  }
  function eligibleBundle(d,b,s,now=day()){return !!b&&b.active!==false&&age(b.capturedAt,now)>=0&&age(b.capturedAt,now)<=30&&Object.entries(b.parts).every(([c,id])=>s[c]===id&&recent(part(d,id),now));}
  function validateQuotes(d,s,quotes={}){
    if(!quotes||typeof quotes!=='object'||Array.isArray(quotes))throw Error('Invalid personal quotes.');
    for(const [id,cents] of Object.entries(quotes))if(!Object.values(s).includes(id)||!part(d,id)||!Number.isSafeInteger(cents)||cents<=0||cents>100000000)throw Error('Invalid personal quote.');
    return quotes;
  }
  function pricing(d,s,bundleId=null,quotes={},now=day()){
    validateQuotes(d,s,quotes);let subtotal=0;const unknown=[];
    const costs=Object.entries(s).map(([category,id])=>{const offer=bestOffer(d,id,now),personal=Object.hasOwn(quotes,id);const priceCents=personal?quotes[id]:offer?.priceCents;return {category,id,priceCents:priceCents??null,personal,offer};});
    const b=d.bundles.find(b=>b.id===bundleId),active=eligibleBundle(d,b,s,now)?b:null;
    const covered=new Set(active?Object.values(active.parts):[]);
    for(const p of costs){if(covered.has(p.id))continue;if(p.priceCents===null)unknown.push(p.id);else subtotal+=p.priceCents;}
    let separate=0,separateComplete=true;
    for(const p of costs){if(p.priceCents===null)separateComplete=false;else separate+=p.priceCents;}
    const grouped=active?costs.filter(p=>covered.has(p.id)):[],groupKnown=grouped.every(p=>p.priceCents!==null);
    const groupTotal=groupKnown?grouped.reduce((n,p)=>n+p.priceCents,0):null;
    return {totalCents:subtotal+(active?.priceCents||0),unknown,complete:unknown.length===0,rows:costs,bundle:active,separateCents:separateComplete?separate:null,advertisedSaving:active?active.regularCents-active.priceCents:0,saving:active&&groupKnown?groupTotal-active.priceCents:null};
  }
  function power(d,s){
    const c=part(d,s.cpu),g=part(d,s.gpu);
    // Planning allowance, not a measured wall-power benchmark. AMD reserve = TDP × 1.35.
    return Math.ceil((c?.specs.maxPower||((c?.specs.tdp||0)*1.35))+(g?.specs.tdp||0)+75);
  }
  function check(d,s,bundleId=null,quotes={},now=day()){
    validateSelection(d,s);const p=Object.fromEntries(categories.map(c=>[c,part(d,s[c])])),rules=[];
    function add(id,title,cats,ok,detail){const ready=cats.every(c=>p[c]);rules.push({id,title,categories:cats,status:!ready?'pending':ok?'pass':'fail',detail:ready?detail:'Add '+cats.filter(c=>!p[c]).map(c=>d.categories.find(x=>x.id===c)?.name).join(' + ')+'.'});}
    add('socket','CPU & motherboard',['cpu','motherboard'],p.cpu?.specs.socket===p.motherboard?.specs.socket,(p.cpu?.specs.socket||'')+' CPU / '+(p.motherboard?.specs.socket||'')+' board. Confirm the CPU support list and BIOS version.');
    add('memory','RAM generation & capacity',['cpu','motherboard','ram'],p.ram?.specs.memoryType===p.motherboard?.specs.memoryType&&p.cpu?.specs.memoryTypes.includes(p.ram?.specs.memoryType)&&p.ram?.specs.capacity<=p.motherboard?.specs.maxMemory,(p.ram?.specs.memoryType||'')+' · '+(p.ram?.specs.capacity||0)+' GB / '+(p.motherboard?.specs.maxMemory||0)+' GB limit. Profile speeds need separate verification.');
    add('gpu-fit','Graphics card clearance',['gpu','case'],p.gpu?.specs.length<=p.case?.specs.maxGpuLength,(p.gpu?.specs.length||0)+' mm card / '+(p.case?.specs.maxGpuLength||0)+' mm case clearance.');
    add('board-fit','Motherboard size',['motherboard','case'],p.case?.specs.formFactors.includes(p.motherboard?.specs.formFactor),(p.motherboard?.specs.formFactor||'Board')+' / '+(p.case?.specs.formFactors.join(', ')||'case')+'.');
    add('cooler-socket','Cooler mounting',['cpu','cooler'],p.cooler?.specs.sockets.includes(p.cpu?.specs.socket),(p.cpu?.specs.socket||'CPU')+' mounting must be included in the cooler package.');
    add('cooler-fit','Cooler height',['cooler','case'],p.cooler?.specs.height<=p.case?.specs.maxCoolerHeight,(p.cooler?.specs.height||0)+' mm cooler / '+(p.case?.specs.maxCoolerHeight||0)+' mm case limit. Raising a fan over tall RAM reduces clearance.');
    add('storage','SSD connection',['storage','motherboard'],p.storage?.specs.interface==='NVMe M.2'&&p.storage?.specs.size===2280&&p.motherboard?.specs.m2>0,'M.2 2280 NVMe / '+(p.motherboard?.specs.m2||0)+' board M.2 slots. Check shared-lane limitations.');
    const adapted=!!(p.psu?.specs.atxAdapterIncluded&&p.case?.specs.psuFormFactors.includes('ATX'));
    add('psu-fit','Power supply format',['psu','case'],p.case?.specs.psuFormFactors.includes(p.psu?.specs.formFactor)||adapted,(p.psu?.specs.formFactor||'PSU')+' supply'+(adapted?' with included ATX bracket':'')+' / '+(p.case?.specs.psuFormFactors.join(', ')||'case')+'. Check PSU length with drive cages.');
    const load=power(d,s),minimum=Math.max(Math.ceil(load/.8),p.gpu?.specs.recommendedPsu||0);
    add('power','PSU capacity',['cpu','gpu','psu'],(p.psu?.specs.wattage||0)>=minimum,load+' W planning load; at least '+minimum+' W PSU (20% reserve + GPU recommendation).');
    add('connector','GPU power connection',['gpu','psu'],!p.gpu?.specs.connector.includes('16')&&!p.gpu?.specs.connector.includes('12V')||p.psu?.specs.native16pin===true,(p.gpu?.specs.connector||'GPU')+' connection. Verify cable count and use cables supplied with the PSU.');
    const complete=categories.every(c=>p[c]),price=pricing(d,s,bundleId,quotes,now),warnings=[];
    if(p.cpu&&p.cooler&&p.cooler.specs.ratedTdp&&p.cpu.specs.maxPower>p.cooler.specs.ratedTdp)warnings.push('CPU turbo power exceeds the cooler maker’s nominal TDP rating. Review sustained-load cooling.');
    if(p.cooler?.specs.thermalNote)warnings.push(p.cooler.specs.thermalNote);
    if(price.rows.some(r=>r.offer?.stale&&!r.personal))warnings.push('Some recorded prices are more than 7 days old. Check the retailer before buying.');
    return {complete,compatible:complete&&rules.every(r=>r.status==='pass'),failures:rules.filter(r=>r.status==='fail').length,rules,warnings,estimatedWatts:load,minimumPsu:minimum,price,totalCents:price.totalCents};
  }
  const candidateIssues=(d,s,cat,id)=>check(d,{...s,[cat]:id}).rules.filter(r=>r.status==='fail'&&r.categories.includes(cat));
  function history(d,id){const m=new Map();for(const p of d.priceHistory.filter(x=>x.componentId===id)){const old=m.get(p.capturedAt);if(old===undefined||p.priceCents<old)m.set(p.capturedAt,p.priceCents);}return [...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,priceCents])=>({date,priceCents}));}
  function optimize(d,budgetCents,goal='value',includeBundles=true,now=day()){
    if(!Number.isSafeInteger(budgetCents)||budgetCents<=0||budgetCents>100000000||!['value','gaming','creator'].includes(goal))throw Error('Enter a valid budget and build goal.');
    d=catalog(d,now);
    const prices=new Map();
    for(const p of d.parts){const offer=bestOffer(d,p.id,now);if(offer&&age(offer.capturedAt,now)<=30)prices.set(p.id,offer.priceCents);}
    const bundles=includeBundles?d.bundles.filter(b=>eligibleBundle(d,b,b.parts,now)):[];
    const bundledIds=new Set(bundles.flatMap(b=>Object.values(b.parts)));
    const lists=Object.fromEntries(categories.map(c=>[c,d.parts.filter(p=>p.category===c&&(prices.has(p.id)||['cpu','motherboard','ram'].includes(c)&&bundledIds.has(p.id))).sort((a,b)=>(prices.get(a.id)??Infinity)-(prices.get(b.id)??Infinity))]));
    const ssds=lists.storage.filter(p=>p.specs.interface==='NVMe M.2'&&p.specs.size===2280);
    if(!ssds.length)return {build:null,minimumCents:null,examined:0,goal};
    const ssdChoices=goal==='creator'?[...ssds].sort((a,b)=>b.specs.capacity-a.specs.capacity||prices.get(a.id)-prices.get(b.id)):[ssds[0]];
    const hardwareCache=new Map();
    function hardware(cpu,board,gpu){
      const key=[cpu.id,board.specs.formFactor,gpu.id].join('|');if(hardwareCache.has(key))return hardwareCache.get(key);
      const load=Math.ceil((cpu.specs.maxPower||cpu.specs.tdp*1.35)+gpu.specs.tdp+75),minimumPsu=Math.max(Math.ceil(load/.8),gpu.specs.recommendedPsu);
      const needs16=gpu.specs.connector.includes('16')||gpu.specs.connector.includes('12V');let cheapest=null;
      for(const box of lists.case){
        if(!box.specs.formFactors.includes(board.specs.formFactor)||gpu.specs.length>box.specs.maxGpuLength)continue;
        const cooler=lists.cooler.find(c=>c.specs.sockets.includes(cpu.specs.socket)&&c.specs.height<=box.specs.maxCoolerHeight);
        const psu=lists.psu.find(p=>p.specs.wattage>=minimumPsu&&(!needs16||p.specs.native16pin===true)&&(box.specs.psuFormFactors.includes(p.specs.formFactor)||p.specs.atxAdapterIncluded&&box.specs.psuFormFactors.includes('ATX')));
        if(!cooler||!psu)continue;
        const cost=prices.get(box.id)+prices.get(cooler.id)+prices.get(psu.id);
        if(!cheapest||cost<cheapest.cost)cheapest={case:box.id,cooler:cooler.id,psu:psu.id,cost,load};
      }
      hardwareCache.set(key,cheapest);return cheapest;
    }
    let best=null,minimum=null,examined=0;
    for(const cpu of lists.cpu)for(const board of lists.motherboard){
      if(cpu.specs.socket!==board.specs.socket||board.specs.m2<=0)continue;
      for(const ram of lists.ram){
        if(ram.specs.memoryType!==board.specs.memoryType||!cpu.specs.memoryTypes.includes(ram.specs.memoryType)||ram.specs.capacity>board.specs.maxMemory)continue;
        const platform={cpu:cpu.id,motherboard:board.id,ram:ram.id},ids=Object.values(platform);
        let platformPrice=ids.every(id=>prices.has(id))?ids.reduce((n,id)=>n+prices.get(id),0):Infinity,bundleId=null;
        for(const b of bundles)if(Object.entries(b.parts).every(([cat,id])=>platform[cat]===id)&&b.priceCents<platformPrice){platformPrice=b.priceCents;bundleId=b.id;}
        if(!Number.isFinite(platformPrice))continue;
        for(const gpu of lists.gpu){
          const physical=hardware(cpu,board,gpu);if(!physical)continue;examined++;
          const base=platformPrice+prices.get(gpu.id)+physical.cost,minCost=base+prices.get(ssds[0].id);
          if(minimum===null||minCost<minimum)minimum=minCost;
          const ssd=ssdChoices.find(s=>base+prices.get(s.id)<=budgetCents);if(!ssd)continue;
          const cost=base+prices.get(ssd.id),score=goal==='value'?0:goal==='creator'?cpu.specs.cores*4+gpu.specs.vram+ram.specs.capacity*.5+ssd.specs.capacity/1000:cpu.specs.cores+gpu.specs.vram*5+(cpu.specs.x3d?12:0)+ram.specs.capacity*.1;
          // Case, cooler and PSU have zero utility and no remaining modeled dependencies:
          // their cheapest compatible combination dominates all costlier alternatives.
          if(!best||score>best.score||score===best.score&&cost<best.totalCents)best={selection:{...platform,gpu:gpu.id,storage:ssd.id,cooler:physical.cooler,psu:physical.psu,case:physical.case},bundleId,totalCents:cost,score,estimatedWatts:physical.load};
        }
      }
    }
    return {build:best,minimumCents:minimum,examined,goal};
  }
  return {categories,day,safeUrl,dateOK,age,recent,catalog,part,matchesSearch,validateCatalog,validateSelection,validateQuotes,stockFor,latestOffers,bestOffer,eligibleBundle,pricing,power,check,candidateIssues,history,optimize};
});
