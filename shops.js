(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine'));else root.PC_SHOPS=factory(root.PC);})(globalThis,function(PC){
  'use strict';
  const stores=[
    {id:'amazon',name:'Amazon',url:'https://www.amazon.com',search:'https://www.amazon.com/s?k='},
    {id:'newegg',name:'Newegg',url:'https://www.newegg.com',search:'https://www.newegg.com/p/pl?d='},
    {id:'microcenter',name:'Micro Center',url:'https://www.microcenter.com',search:'https://www.microcenter.com/search/search_results.aspx?Ntt='},
    {id:'bestbuy',name:'Best Buy',url:'https://www.bestbuy.com',search:'https://www.bestbuy.com/site/searchpage.jsp?st='},
    {id:'bhphoto',name:'B&H Photo',url:'https://www.bhphotovideo.com',search:'https://www.bhphotovideo.com/c/search?sts=ma&q='},
    {id:'walmart',name:'Walmart',url:'https://www.walmart.com',search:'https://www.walmart.com/search?q='},
    {id:'adorama',name:'Adorama',url:'https://www.adorama.com',search:'https://www.adorama.com/l/?searchinfo='}
  ];
  function links(data,id,now=PC.day()){
    const p=PC.part(data,id);if(!p)return [];
    const offers=PC.latestOffers(data,id,now),listings=(data.retailerListings||[]).filter(x=>x.componentId===id&&x.checkedAt<=now).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt));
    const extra=data.retailers.filter(r=>!stores.some(s=>s.id===r.id)&&(offers.some(o=>o.retailerId===r.id)||listings.some(l=>l.retailerId===r.id)));
    const query=p.mpn||[p.brand,p.model].join(' ');
    return [...stores,...extra].map(store=>{
      const offer=offers.find(o=>o.retailerId===store.id),listing=listings.find(l=>l.retailerId===store.id),stock=PC.stockFor(data,id,store.id,now);
      const issue=listing?.valid===false&&(!offer||listing.checkedAt>=offer.capturedAt)?listing:null;
      const exactUrl=issue?null:PC.safeUrl(listing?.valid===false?null:listing?.sourceUrl)||PC.safeUrl(offer?.sourceUrl)||PC.safeUrl(stock?.sourceUrl);
      return {...store,url:exactUrl||(store.search?store.search+encodeURIComponent(query):store.url),exact:!!exactUrl,issue,offer:offer||null,stock:stock||null,status:issue?'unknown':offer?.status||stock?.status||'unknown',checkedAt:[offer?.capturedAt,stock?.checkedAt,listing?.checkedAt].filter(Boolean).sort().at(-1)||null};
    });
  }
  function productLink(data,id,now=PC.day()){
    const options=links(data,id,now),best=PC.bestOffer(data,id,now);
    return options.find(s=>s.exact&&s.id===best?.retailerId)
      ||options.find(s=>s.exact&&s.status==='available')
      ||options.find(s=>s.exact&&s.status!=='out-of-stock')
      ||options.find(s=>s.exact)||options[0]||null;
  }
  return {stores,links,productLink};
});
