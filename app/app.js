const $=id=>document.getElementById(id);
let session=null,myStore=null,stores=[],products=[];
try{session=JSON.parse(localStorage.getItem('rabyti_auth')||'null')}catch(e){}
function toast(m){const t=$('toast');t.textContent=m;t.classList.remove('hidden');
setTimeout(()=>t.classList.add('hidden'),3500)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function api(path,opt={}){
  const h={'apikey':window.SB_KEY,'Content-Type':'application/json',
    'Authorization':'Bearer '+(session?.access_token||window.SB_KEY),...(opt.headers||{})};
  const r=await fetch(window.SB_URL+path,{...opt,headers:h});
  const txt=await r.text(); let data=null;
  try{data=txt?JSON.parse(txt):null}catch(e){data=txt}
  if(!r.ok) throw new Error(data?.msg||data?.message||data?.hint||('خطأ '+r.status));
  return data;
}
function openSheet(html){$('sheet').innerHTML=html;$('modal').classList.remove('hidden')}
function closeSheet(){$('modal').classList.add('hidden')}
$('modal').onclick=e=>{if(e.target.id==='modal')closeSheet()};
async function loadPublic(){
  try{
    stores=await api('/rest/v1/stores?select=*&visible=eq.true&order=created_at.desc');
    products=await api('/rest/v1/products?select=*&visible=eq.true&order=created_at.desc');
  }catch(e){toast('تعذر التحميل: '+e.message);stores=[];products=[]}
  $('stats').innerHTML=
    `<div class="stat"><b>${stores.length}</b>متجر</div>
     <div class="stat"><b>${products.length}</b>منتج</div>`;
  $('stores').innerHTML=stores.length?stores.map(s=>`
    <div class="pcard"><b>${esc(s.name)}</b><br><small>${esc(s.bio||'')}</small>
    <br><small>الزيارات: ${s.visits||0}</small>
    <div class="row"><button onclick="showStore('${s.id}')">عرض المتجر</button></div></div>`).join('')
    :'<small>لا توجد متاجر بعد</small>';
  $('products').innerHTML=products.length?products.map(p=>productCard(p)).join('')
    :'<small>لا توجد منتجات بعد</small>';
}
function storeOf(id){return stores.find(s=>s.id===id)}
function showStore(id){
  const s=storeOf(id); if(!s)return;
  const ps=products.filter(p=>p.store_id===id);
  openSheet(`<h2>${esc(s.name)}</h2><p>${esc(s.bio||'')}</p>
  <p>واتساب: <b dir="ltr">${esc(s.whatsapp||'')}</b></p>
  ${storeSocialLinks(s)}<div class="grid">${ps.length?ps.map(productCard).join(''):'<small>لا منتجات بعد</small>'}</div>
  <div class="row"><button class="ghost" onclick="closeSheet()">إغلاق</button></div>`);
}
function authSheet(){
  openSheet(`<h2>تسجيل الدخول</h2>
  <input id="email" type="email" placeholder="البريد الإلكتروني">
  <input id="pass" type="password" placeholder="كلمة المرور">
  <div class="row"><button onclick="doLogin()">دخول</button>
  <button class="ghost" onclick="doSignup()">إنشاء حساب</button></div>`);
}
async function doLogin(){
  try{
    const d=await api('/auth/v1/token?grant_type=password',
      {method:'POST',body:JSON.stringify({
        email:$('email').value.trim(),password:$('pass').value})});
    session=d;localStorage.setItem('rabyti_auth',JSON.stringify(d));
    closeSheet();toast('تم تسجيل الدخول');refreshMe();
  }catch(e){toast('فشل الدخول: '+e.message)}
}
async function doSignup(){
  try{
    await api('/auth/v1/signup',{method:'POST',
      body:JSON.stringify({email:$('email').value.trim(),
        password:$('pass').value})});
    toast('تم إنشاء الحساب، سجل دخولك الآن');
  }catch(e){toast('فشل الإنشاء: '+e.message)}
}
function logout(){session=null;myStore=null;
  localStorage.removeItem('rabyti_auth');refreshMe()}
async function refreshMe(){
  const b=$('authBtn'),box=$('myBox');
  if(!session?.user){b.textContent='تسجيل الدخول';
    b.onclick=authSheet;box.classList.add('hidden');return}
  b.textContent='خروج';b.onclick=logout;
  box.classList.remove('hidden');
  box.innerHTML='جار تحميل متجرك...';
  try{
    const rows=await api('/rest/v1/stores?select=*&owner_id=eq.'+session.user.id);
    myStore=rows[0]||null;
  }catch(e){box.innerHTML='خطأ: '+esc(e.message);return}
  if(!myStore){
    box.innerHTML=`<h2>أنشئ متجرك</h2>
    <input id="stName" placeholder="اسم المتجر">
    <input id="stSlug" placeholder="رابط المتجر بالإنجليزية">
    <input id="stWa" placeholder="رقم واتساب" value="+967778875132">
    <textarea id="stBio" placeholder="نبذة عن المتجر"></textarea>
    <button onclick="createStore()">إنشاء المتجر</button>`;
    return;
  }
  let mine=products.filter(p=>p.store_id===myStore.id);
 try{mine=await api('/rest/v1/products?select=*&store_id=eq.'+myStore.id+'&order=created_at.desc')}catch(e){}
  box.innerHTML=`<h2>${esc(myStore.name)}</h2>
  <small>رابطك: ${esc(myStore.slug)} | واتساب: <span dir="ltr">${esc(myStore.whatsapp)}</span></small>
  <p>منتجاتي: <b>${mine.length}</b> | الزيارات: <b>${myStore.visits||0}</b></p>
  <div class="row"><button onclick="productSheet()">إضافة منتج</button>
  <button class="ghost" onclick="copyLink()">نسخ رابط المتجر</button>
  <button class="ghost" onclick="shareStore()">مشاركة واتساب</button>
  <button class="ghost" onclick="editStore()">تعديل المتجر</button>
  <button class="ghost" onclick="myOrders()">طلباتي</button>
  <button class="ghost" onclick="location.href='admin.html'">لوحة التحكم</button></div>
  <div class="grid">${mine.map(p=>`<div class="pcard"><b>${esc(p.name)}</b><br>
    <span class="price">${esc(p.price)}</span>
    <div class="row"><button class="ghost" onclick="editProduct('${p.id}')">تعديل</button><button class="danger" onclick="delProduct('${p.id}')">حذف</button></div></div>`).join('')}</div>`;
}
async function createStore(){
  try{
    await api('/rest/v1/stores',{method:'POST',
      headers:{'Prefer':'return=minimal'},
      body:JSON.stringify({owner_id:session.user.id,
        name:$('stName').value.trim(),
        slug:$('stSlug').value.trim().toLowerCase(),
        whatsapp:$('stWa').value.trim(),
        bio:$('stBio').value.trim(),visible:true,visits:0})});
    toast('تم إنشاء متجرك');await loadPublic();refreshMe();
  }catch(e){toast('فشل الإنشاء: '+e.message)}
}
async function addProduct(){
  try{
    await api('/rest/v1/products',{method:'POST',
      headers:{'Prefer':'return=minimal'},
      body:JSON.stringify({store_id:myStore.id,
        name:$('pName').value.trim(),
        price:Number($('pPrice').value),
        description:$('pDesc').value.trim(),
        currency:($('pCurrency')?$('pCurrency').value:'ر.ي'),stock_qty:($('pStockQty')&&$('pStockQty').value!==''?Number($('pStockQty').value):null),visible:true,clicks:0})});
    closeSheet();toast('تمت إضافة المنتج');
    await loadPublic();refreshMe();
  }catch(e){toast('فشل الحفظ: '+e.message)}
}
async function delProduct(id){
  if(!confirm('حذف هذا المنتج؟'))return;
  try{
    await api('/rest/v1/products?id=eq.'+id,{method:'DELETE'});
    toast('تم الحذف');await loadPublic();refreshMe();
  }catch(e){toast('فشل الحذف: '+e.message)}
}
refreshMe();loadPublic().then(loadOffers);
function renderLists(){
  const q=($('search')?.value||'').trim();
  const fs=stores.filter(s=>!q||s.name.includes(q)||(s.bio||'').includes(q));
  const fp=products.filter(p=>!q||p.name.includes(q)||(p.description||'').includes(q));
  $('stores').innerHTML=fs.length?fs.map(s=>`
    <div class="pcard"><b>${esc(s.name)}</b><br><small>${esc(s.bio||'')}</small>
    <br><small>الزيارات: ${s.visits||0}</small>
    <div class="row"><button onclick="showStore('${s.id}')">عرض المتجر</button></div></div>`).join('')
    :'<small>لا نتائج</small>';
  $('products').innerHTML=fp.length?fp.map(productCard).join(''):'<small>لا نتائج</small>';
}
async function loadOffers(){
  try{
    const a=await api('/rest/v1/announcements?select=*&order=created_at.desc&limit=10');
    const c=await api('/rest/v1/coupons?select=*&limit=10');
    const items=[...a.map(x=>`<div class="pcard"><b>${esc(x.title||'إعلان')}</b><br><small>${esc(x.body||x.text||'')}</small></div>`),
      ...c.map(x=>`<div class="pcard"><b>كوبون: ${esc(x.code||'')}</b><br><small>خصم ${esc(x.percent||'')}</small></div>`)];
    $('offers').innerHTML=items.length?items.join(''):'<small>لا عروض حالياً</small>';
  }catch(e){$('offers').innerHTML='<small>لا عروض حالياً</small>'}
}
function storeLink(){return 'https://amgasaad23232-ui.github.io/rabyti-pages/?store='+myStore.slug}
async function copyLink(){
  try{await navigator.clipboard.writeText(storeLink());toast('تم نسخ رابط متجرك')}
  catch(e){prompt('انسخ رابط متجرك:',storeLink())}
}
function shareStore(){
  const t=encodeURIComponent('زوروا متجري '+myStore.name+'\n'+storeLink());
  location.href='https://wa.me/?text='+t;
}
async function uploadImage(file){
  if(!file)return null;
  if(file.size>5*1024*1024)throw new Error('الصورة أكبر من 5MB');
  const ext=(file.name.split('.').pop()||'jpg').toLowerCase();
  const path=session.user.id+'/'+Date.now()+'.'+ext;
  const r=await fetch(window.SB_URL+'/storage/v1/object/product-images/'+path,{
    method:'POST',headers:{'apikey':window.SB_KEY,
    'Authorization':'Bearer '+session.access_token,
    'Content-Type':file.type||'image/jpeg'},body:file});
  if(!r.ok)throw new Error('فشل رفع الصورة '+r.status);
  return window.SB_URL+'/storage/v1/object/public/product-images/'+path;
}
function productSheet(p){
  const e=p||{};
  openSheet(`<h2>${p?'تعديل منتج':'منتج جديد'}</h2>
  ${e.image_url?`<img class="pimg" src="${esc(e.image_url)}">`:''}
  <input id="pName" placeholder="اسم المنتج" value="${esc(e.name||'')}">
  <input id="pPrice" type="number" placeholder="السعر" value="${esc(e.price||'')}">
  <input id="pCat" placeholder="التصنيف" value="${esc(e.category||'')}">
  <textarea id="pDesc" placeholder="وصف المنتج">${esc(e.description||'')}</textarea>
  <label>صورة المنتج<input id="pImg" type="file" accept="image/*" multiple></label>
  <div class="row"><button onclick="saveProduct('${e.id||''}')">حفظ المنتج</button>
  <button class="ghost" onclick="closeSheet()">إلغاء</button></div>`);
}
async function saveProduct(id){
  try{
    toast('جار الحفظ...');
    const files=Array.from($('pImg').files).slice(0,6);
    const urls=[];
    for(const f of files)urls.push(await uploadImage(f));
    const img=urls[0];
    const body={name:$('pName').value.trim(),
      price:Number($('pPrice').value),
      category:$('pCat').value.trim()||null,
      description:$('pDesc').value.trim()};
    if(img)body.image_url=img;
    if(urls.length>1)body.images=urls.slice(1);
    if(id){
      await api('/rest/v1/products?id=eq.'+id,{method:'PATCH',
        headers:{'Prefer':'return=minimal'},body:JSON.stringify(body)});
    }else{
      await api('/rest/v1/products',{method:'POST',
        headers:{'Prefer':'return=minimal'},
        body:JSON.stringify({...body,store_id:myStore.id,
          currency:($('pCurrency')?$('pCurrency').value:'ر.ي'),stock_qty:($('pStockQty')&&$('pStockQty').value!==''?Number($('pStockQty').value):null),visible:true,clicks:0})});
    }
    closeSheet();toast('تم حفظ المنتج');
    await loadPublic();refreshMe();
  }catch(e){toast('فشل الحفظ: '+e.message)}
}
function editProduct(id){
  productSheet(products.find(p=>p.id===id));
}
function editStore(){
  openSheet(`<h2>تعديل المتجر</h2>
  ${myStore.logo_url?`<img class="pimg" src="${esc(myStore.logo_url)}">`:''}
  <input id="eName" value="${esc(myStore.name)}">
  <input id="eWa" value="${esc(myStore.whatsapp||'')}">
  <textarea id="eBio">${esc(myStore.bio||'')}</textarea>
  <label>شعار المتجر<input id="eLogo" type="file" accept="image/*"></label>
  <label>تيك توك</label><input id="eTiktok" value="${esc(myStore.tiktok_url||'')}" placeholder="رابط تيك توك">
<label>تلجرام</label><input id="eTelegram" value="${esc(myStore.telegram_url||'')}" placeholder="رابط تلجرام">
<label>انستاجرام</label><input id="eInstagram" value="${esc(myStore.instagram_url||'')}" placeholder="رابط انستاجرام">
<label>يوتيوب</label><input id="eYoutube" value="${esc(myStore.youtube_url||'')}" placeholder="رابط يوتيوب">
<label>سناب شات</label><input id="eSnapchat" value="${esc(myStore.snapchat_url||'')}" placeholder="رابط سناب شات"><div class="row"><button onclick="saveStore()">حفظ التعديلات</button>
  <button class="ghost" onclick="closeSheet()">إلغاء</button></div>`);
}
async function saveStore(){
  try{
    toast('جار الحفظ...');
    const logo=await uploadImage($('eLogo').files[0]);
    const body={name:$('eName').value.trim(),
      whatsapp:$('eWa').value.trim(),bio:$('eBio').value.trim(),delivery_fee:Number(($('eDelivery')||{}).value)||0,is_open:($('eOpen')?$('eOpen').value==='true':true),tiktok_url:($('eTiktok')?$('eTiktok').value.trim()||null:null),telegram_url:($('eTelegram')?$('eTelegram').value.trim()||null:null),instagram_url:($('eInstagram')?$('eInstagram').value.trim()||null:null),youtube_url:($('eYoutube')?$('eYoutube').value.trim()||null:null),snapchat_url:($('eSnapchat')?$('eSnapchat').value.trim()||null:null)};
    if(logo)body.logo_url=logo;
['eTiktok:tiktok_url','eTelegram:telegram_url','eInstagram:instagram_url','eYoutube:youtube_url','eSnapchat:snapchat_url'].forEach(x=>{const a=x.split(':'),el=$(a[0]);if(el)body[a[1]]=el.value.trim()});
    await api('/rest/v1/stores?id=eq.'+myStore.id,{method:'PATCH',
      headers:{'Prefer':'return=minimal'},body:JSON.stringify(body)});
    closeSheet();toast('تم حفظ التعديلات');
    await loadPublic();refreshMe();
  }catch(e){toast('فشل الحفظ: '+e.message)}
}
let orderProduct;
async function setOrderStatus(id,st){
  try{
    await api('/rest/v1/orders?id=eq.'+id,{method:'PATCH',
      headers:{'Prefer':'return=minimal'},
      body:JSON.stringify({status:st})});
    toast('تم تحديث حالة الطلب');myOrders();
  }catch(e){toast('فشل التحديث: '+e.message)}
}
async function myOrders(){
  openSheet('<h2>طلباتي</h2>جار التحميل...');
  try{
    const o=await api('/rest/v1/orders?select=*&store_id=eq.'+
      myStore.id+'&order=created_at.desc');
    openSheet('<h2>طلباتي ('+o.length+')</h2>'+(o.length?o.map(x=>
      `<div class="pcard"><b>${esc(x.product_name||'')}</b> - ${esc(x.amount||'')}<br>
      <small>${esc(x.customer_name||'')} | ${esc(x.customer_phone||'')}</small><br>
      <small>${esc(x.note||'')}</small><br>
      <b>الحالة: ${esc(STATUS[x.status]||x.status||'جديد')}</b>
      <div class="row">${Object.keys(STATUS).map(k=>
        `<button class="ghost" onclick="setOrderStatus('${x.id}','${k}')">${STATUS[k]}</button>`).join('')}
      </div></div>`).join(''):'<small>لا طلبات بعد</small>')+
      '<div class="row"><button class="ghost" onclick="closeSheet()">إغلاق</button></div>');
  }catch(e){openSheet('<h2>طلباتي</h2>خطأ: '+esc(e.message))}
}

let ratings={},favOnly=false;
const favs=()=>{try{return JSON.parse(localStorage.getItem('rabyti_favs')||'[]')}catch(e){return[]}};
function toggleFav(id){let f=favs();f=f.includes(id)?f.filter(x=>x!==id):[...f,id];localStorage.setItem('rabyti_favs',JSON.stringify(f));renderProducts()}
function toggleFavOnly(){favOnly=!favOnly;renderProducts()}
function starsHtml(p){const r=ratings[p.id];const avg=r?(r.sum/r.count).toFixed(1):'0.0';let h='';for(let i=1;i<=5;i++)h+=`<span onclick="rateProduct('${p.id}',${i})" style="cursor:pointer;font-size:22px;color:${r&&i<=Math.round(r.sum/r.count)?'#f5a623':'#ccc'}">★</span>`;return `<div>${h} <small>${avg} (${r?r.count:0})</small></div>`}
async function loadRatings(){try{const rows=await api('/rest/v1/product_ratings?select=product_id,stars');ratings={};rows.forEach(x=>{ratings[x.product_id]=ratings[x.product_id]||{sum:0,count:0};ratings[x.product_id].sum+=x.stars;ratings[x.product_id].count++});renderProducts()}catch(e){}}
async function rateProduct(id,stars){if(!session){toast('سجل دخولك أولاً للتقييم');return}try{await api('/rest/v1/product_ratings?on_conflict=product_id,user_id',{method:'POST',headers:{'Prefer':'resolution=merge-duplicates'},body:JSON.stringify({product_id:String(id),user_id:session.user.id,stars})});toast('تم حفظ تقييمك');loadRatings()}catch(e){toast('خطأ: '+e.message)}}
function renderProducts(){const el=$('products');if(!el||!products.length)return;const list=favOnly?products.filter(p=>favs().includes(p.id)):products;el.innerHTML=(list.length?list.map(p=>productCard(p)).join(''):'<small>لا توجد منتجات مفضلة بعد</small>')}
function productCard(p){const s=storeOf(p.store_id);const fav=favs().includes(p.id);return `<div class="pcard">${p.image_url?`<img class="pimg" src="${esc(p.image_url)}">`:''}<b>${esc(p.name)}</b> <span onclick="toggleFav('${p.id}')" style="cursor:pointer;font-size:22px">${fav?'❤️':'🤍'}</span><br><small>${esc(p.description||'')}</small><br><span class="price">${esc(p.price)} ${esc(p.currency||'ر.ي')}</span><br>${starsHtml(p)}<small>${esc(s?s.name:'')}</small><div class="row"><button onclick="orderProduct('${p.id}')">اطلب عبر واتساب</button></div></div>`}
setTimeout(()=>{const el=$('products');if(el&&!$('favBtn')){const b=document.createElement('button');b.id='favBtn';b.textContent='❤️ المفضلة فقط';b.onclick=toggleFavOnly;el.parentNode.insertBefore(b,el)}loadRatings()},800);

async function showSubscription(){
 if(!session){toast('سجل دخولك أولاً');return}
 try{
  const me=(await api('/rest/v1/profiles?id=eq.'+session.user.id+'&select=plan,is_admin,subscription_expires_at'))[0]||{};
  const pays=await api('/rest/v1/payments?select=*&order=created_at.desc&limit=20');
  let h=`<div id="subBox" style="position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;overflow:auto;padding:16px"><div style="background:#fff;color:#111;border-radius:16px;padding:16px;max-width:520px;margin:auto">
  <h3>الاشتراك</h3><p>خطتك: <b>${esc(me.plan||'free')}</b>${me.subscription_expires_at?'<br>ينتهي: '+esc(String(me.subscription_expires_at).slice(0,10)):''}</p>
  <input id="payAmount" type="number" placeholder="المبلغ" style="width:100%;padding:10px;margin:6px 0">
  <input id="payMethod" placeholder="طريقة الدفع: جيب / جوالي / كريمي" style="width:100%;padding:10px;margin:6px 0">
  <input id="payRef" placeholder="رقم الحوالة أو العملية" style="width:100%;padding:10px;margin:6px 0">
  <button onclick="sendPayment()">إرسال طلب اشتراك Pro</button>
  <button onclick="document.getElementById('subBox').remove()">إغلاق</button><hr>`;
  h+=pays.length?pays.map(p=>`<div style="border:1px solid #ddd;border-radius:12px;padding:10px;margin:8px 0">
   <b>${esc(p.amount)}</b> | ${esc(p.method||'')} | ${esc(p.reference||'')}<br>الحالة: <b>${esc(p.status)}</b>
   ${me.is_admin&&p.status==='pending'?`<div class="row"><button onclick="reviewPayment('${p.id}',true)">اعتماد</button><button onclick="reviewPayment('${p.id}',false)">رفض</button></div>`:''}
  </div>`).join(''):'<small>لا توجد دفعات بعد</small>';
  document.body.insertAdjacentHTML('beforeend',h+'</div></div>');
 }catch(e){toast('خطأ: '+e.message)}
}
async function sendPayment(){
 const amount=Number($('payAmount').value),method=$('payMethod').value.trim(),reference=$('payRef').value.trim();
 if(!amount||!method||!reference){toast('املأ المبلغ والطريقة ورقم الحوالة');return}
 try{await api('/rest/v1/payments',{method:'POST',body:JSON.stringify({user_id:session.user.id,amount,method,reference,plan:'pro',status:'pending'})});
 toast('تم إرسال طلب الاشتراك');document.getElementById('subBox').remove();showSubscription()}catch(e){toast('خطأ: '+e.message)}
}
async function reviewPayment(id,approve){
 try{await api('/rest/v1/rpc/review_payment',{method:'POST',body:JSON.stringify({p_id:id,p_approve:approve})});
 toast(approve?'تم الاعتماد وتفعيل 30 يوماً':'تم الرفض');document.getElementById('subBox').remove();showSubscription()}catch(e){toast('خطأ: '+e.message)}
}
setTimeout(()=>{if(!$('subBtn')){const b=document.createElement('button');b.id='subBtn';b.textContent='⭐ الاشتراك';b.style.cssText='position:fixed;bottom:16px;left:16px;z-index:9998';b.onclick=showSubscription;document.body.appendChild(b)}},900);


const _api=api;
api=async function(path,opt){
 try{return await _api(path,opt)}
 catch(e){
  if(/jwt|expired|invalid token/i.test(e.message||'')&&await refreshSession())return await _api(path,opt);
  throw e;
 }
};
async function recoverPassword(){
 const email=prompt('اكتب بريدك الإلكتروني لاستعادة كلمة المرور');
 if(!email)return;
 try{
  const r=await fetch(window.SB_URL+'/auth/v1/recover',{method:'POST',headers:{apikey:window.SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email.trim()})});
  if(!r.ok){const d=await r.json();throw new Error(d.msg||d.message||'تعذر الإرسال')}
  toast('تم إرسال رابط الاستعادة إلى بريدك');
 }catch(e){toast('خطأ: '+e.message)}
}
function googleLogin(){
 const back=location.protocol==='file:'?'com.ahmedamer.rabyti://login-callback':location.origin+location.pathname;location.href=window.SB_URL+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(back);
}
(function(){
 const h=new URLSearchParams(location.hash.slice(1));
 if(h.get('access_token')){
  session={access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),user:null};
  fetch(window.SB_URL+'/auth/v1/user',{headers:{apikey:window.SB_KEY,Authorization:'Bearer '+session.access_token}})
   .then(r=>r.json()).then(u=>{session.user=u;localStorage.setItem('rabyti_auth',JSON.stringify(session));history.replaceState(null,'',location.pathname);location.reload()});
 }
 setTimeout(()=>{
  if($('recoverBtn'))return;
  const b=document.createElement('button');b.id='recoverBtn';b.textContent='نسيت كلمة المرور؟';b.onclick=recoverPassword;
  const g=document.createElement('button');g.id='googleBtn';g.textContent='الدخول بـ Google';g.onclick=googleLogin;
  const target=document.querySelector('input[type="password"]');
  if(target){target.parentNode.insertBefore(b,target.nextSibling);target.parentNode.insertBefore(g,b.nextSibling)}
  else{document.body.appendChild(b);document.body.appendChild(g)}
 },1000);
})();

function addAuthButtons(){
 if($('recoverBtn'))return;
 const target=document.querySelector('input[type="password"]');
 if(!target)return;
 const b=document.createElement('button');b.id='recoverBtn';b.textContent='نسيت كلمة المرور؟';b.onclick=recoverPassword;
 const g=document.createElement('button');g.id='googleBtn';g.textContent='الدخول بـ Google';g.onclick=googleLogin;
 target.parentNode.insertBefore(g,target.nextSibling);
 target.parentNode.insertBefore(b,target.nextSibling);
}
new MutationObserver(addAuthButtons).observe(document.body,{childList:true,subtree:true});
addAuthButtons();

async function linkGoogle(){
 if(!session){toast('سجل دخولك أولاً');return}
 try{
  const back=location.protocol==='file:'?'com.ahmedamer.rabyti://login-callback':location.origin+location.pathname;
  const r=await fetch(window.SB_URL+'/auth/v1/user/identities/authorize?provider=google&redirect_to='+encodeURIComponent(back),{headers:{apikey:window.SB_KEY,Authorization:'Bearer '+session.access_token}});
  const d=await r.json();
  if(!r.ok)throw new Error(d.msg||d.message||d.error_description||'تعذر بدء الربط');
  location.href=d.url;
 }catch(e){toast('خطأ: '+e.message)}
}
setTimeout(()=>{if(session&&!$('linkGoogleBtn')){const b=document.createElement('button');b.id='linkGoogleBtn';b.textContent='ربط Google بحسابي';b.style.cssText='position:fixed;bottom:64px;left:16px;z-index:9998';b.onclick=linkGoogle;document.body.appendChild(b)}},1200);

setInterval(()=>{
 const logged=!!session;
 if($('googleBtn'))$('googleBtn').style.display=logged?'none':'';
 if($('recoverBtn'))$('recoverBtn').style.display=logged?'none':'';
 if(logged&&!$('linkGoogleBtn')){
  const b=document.createElement('button');
  b.id='linkGoogleBtn';b.textContent='ربط Google بحسابي';
  b.style.cssText='position:fixed;bottom:76px;left:16px;z-index:9998';
  b.onclick=linkGoogle;document.body.appendChild(b);
 }
 if($('linkGoogleBtn'))$('linkGoogleBtn').style.display=logged?'':'none';
 if($('legalBtn'))$('legalBtn').style.cssText='position:fixed;bottom:16px;right:16px;z-index:9997';
},800);

/* Copyright (c) 2026 Ahmed Amer. All rights reserved. */
setTimeout(()=>{
 if($('copyrightFooter'))return;
 const f=document.createElement('div');
 f.id='copyrightFooter';
 f.textContent='© 2026 أحمد عامر | رابطي التجاري. جميع الحقوق محفوظة.';
 f.style.cssText='text-align:center;padding:24px 16px 110px;opacity:.75;font-size:13px';
 document.body.appendChild(f);
},1300);

/* Copyright (c) 2026 Ahmed Amer. All rights reserved. */
function openLegalFixed(){
 const base='';
 document.body.insertAdjacentHTML('beforeend',`<div id="legalBox2" style="position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:10000;padding:16px;overflow:auto">
 <div style="background:#fff;color:#111;border-radius:16px;padding:18px;max-width:520px;margin:40px auto">
 <h3>الخصوصية والحساب</h3>
 <p><a href="${base}privacy.html" onclick="location.href=this.href;return false">سياسة الخصوصية</a></p>
 <p><a href="${base}terms.html" onclick="location.href=this.href;return false">الشروط والأحكام</a></p>
 <p><a href="${base}delete-account.html" onclick="location.href=this.href;return false">صفحة حذف الحساب</a></p>
 <p>© 2026 أحمد عامر | رابطي التجاري. جميع الحقوق محفوظة.</p>
 <button style="background:#c0392b;color:#fff" onclick="deleteMyAccount()">حذف حسابي نهائياً</button>
 <button onclick="document.getElementById('legalBox2').remove()">إغلاق</button>
 </div></div>`);
}
setInterval(()=>{
 let b=$('legalBtn');
 if(!b){b=document.createElement('button');b.id='legalBtn';b.textContent='الخصوصية والحساب';document.body.appendChild(b)}
 b.onclick=openLegalFixed;
 b.style.cssText='position:fixed;bottom:16px;right:16px;z-index:9999';
 if($('linkGoogleBtn'))$('linkGoogleBtn').onclick=()=>{location.href='https://amgasaad23232-ui.github.io/rabyti-pages/link-google.html'};
 if($('copyrightFooter'))$('copyrightFooter').style.paddingBottom='150px';
},800);

async function deleteMyAccount(){
 if(!session){toast('سجل دخولك أولاً');return}
 if(!confirm('سيُحذف حسابك ومتجرك ومنتجاتك وطلباتك نهائياً. هل أنت متأكد؟'))return;
 if(prompt('اكتب كلمة: حذف')!=='حذف'){toast('تم الإلغاء');return}
 try{
  await api('/rest/v1/rpc/delete_my_account',{method:'POST',body:'{}'});
  localStorage.removeItem('rabyti_auth');session=null;
  toast('تم حذف حسابك');setTimeout(()=>location.reload(),1000);
 }catch(e){toast('خطأ: '+e.message)}
}


/* Copyright (c) 2026 Ahmed Amer. Session auto-refresh. */
let refreshingNow=null;
async function refreshSessionNow(){
 if(!session||!session.refresh_token)return false;
 if(refreshingNow)return refreshingNow;
 refreshingNow=(async()=>{
  try{
   const r=await fetch(window.SB_URL+'/auth/v1/token?grant_type=refresh_token',{
    method:'POST',
    headers:{apikey:window.SB_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({refresh_token:session.refresh_token})});
   const d=await r.json();
   if(!r.ok||!d.access_token)return false;
   session=d;localStorage.setItem('rabyti_auth',JSON.stringify(d));
   return true;
  }catch(e){return false}
  finally{refreshingNow=null}
 })();
 return refreshingNow;
}
const apiBeforeRefresh=api;
api=async function(path,opts={}){
 try{return await apiBeforeRefresh(path,opts)}
 catch(e){
  if(session&&/JWT|401|expired|invalid/i.test(e.message)&&await refreshSessionNow()){
   return await apiBeforeRefresh(path,opts);
  }
  throw e;
 }
};
(async()=>{
 if(session){
  await refreshSessionNow();
  if(typeof loadAll==='function')loadAll();
 }
 setInterval(()=>{if(session)refreshSessionNow()},40*60*1000);
})();


/* Copyright (c) 2026 Ahmed Amer. Hide floating buttons over sheets. */
setInterval(()=>{
 const m=$('modal');
 const open=m&&!m.classList.contains('hidden');
 ['legalBtn','subBtn','linkGoogleBtn'].forEach(id=>{
  const b=$(id); if(b)b.style.visibility=open?'hidden':'visible';
 });
},300);
/* Copyright (c) 2026 Ahmed Amer. Professional subscription sheet. */
function openSubscriptionSheet(){
 if(!session){toast('سجل دخولك أولاً');return}
 openSheet(`<h2>الاشتراك الاحترافي ⭐</h2>
 <div class="card"><b>خطة Pro</b>
 <div class="muted">حتى 50 منتجاً بدل منتجين في الخطة المجانية</div></div>
 <label>طريقة الدفع</label>
 <input id="payMethod" placeholder="مثال: جوالي / جيب / كريمي">
 <label>المبلغ المدفوع</label>
 <input id="payAmount" placeholder="مثال: 5000" inputmode="numeric">
 <label>رقم العملية / المرجع</label>
 <input id="payRef" placeholder="اكتبه كما ظهر لك بعد التحويل">
 <p class="muted">سيتم تفعيل اشتراكك بعد التحقق من التحويل يدوياً</p>
 <p class="muted" id="payMsg"></p>
 <button class="btn" id="paySubmit">إرسال طلب الاشتراك</button>`);
 $('paySubmit').onclick=async()=>{
  const method=$('payMethod').value.trim();
  const amount=Number($('payAmount').value);
  const reference=$('payRef').value.trim();
  if(method.length<2){$('payMsg').textContent='اكتب طريقة الدفع';return}
  if(!amount||amount<=0){$('payMsg').textContent='اكتب مبلغاً صحيحاً';return}
  if(reference.length<3){$('payMsg').textContent='اكتب رقم العملية كاملاً';return}
  const btn=$('paySubmit');btn.disabled=true;btn.textContent='جارٍ الإرسال...';
  try{
   await api('/rest/v1/payments',{method:'POST',
    headers:{Prefer:'return=minimal'},
    body:JSON.stringify({user_id:me.id,plan:'pro',amount,method,reference,status:'pending'})});
   closeSheet();toast('تم استلام طلب الاشتراك، سنفعّله بعد التحقق');
  }catch(e){
   btn.disabled=false;btn.textContent='إرسال طلب الاشتراك';
   $('payMsg').textContent=/duplicate|unique/i.test(e.message)
    ?'رقم العملية هذا مستخدم من قبل':'تعذر الإرسال: '+e.message;
  }
 };
}
subscribePro=openSubscriptionSheet;

/* Copyright (c) 2026 Ahmed Amer. Professional order sheet. */
async function orderProductSheet(id){
 const p=products.find(x=>x.id===id); if(!p)return;
 const s=stores.find(x=>x.id===p.store_id)||{};
 openSheet(`<h2>طلب المنتج</h2>
 <div class="card"><b>${esc(p.name)}</b>
 <div class="muted">${esc(s.name||'')}</div>
 <div class="price" id="ordPrice">${p.price} ر.ي</div></div>
 <label>الاسم الكامل</label>
 <input id="ordName" placeholder="مثال: أحمد محمد" autocomplete="name">
 <label>رقم الهاتف / واتساب</label>
 <input id="ordPhone" placeholder="مثال: 777123456" inputmode="tel" autocomplete="tel">
 <label>رمز الكوبون (اختياري)</label>
 <div style="display:flex;gap:8px">
  <input id="ordCoupon" placeholder="اكتب الرمز إن وجد" style="flex:1">
  <button class="btn ghost" id="ordCheck">تحقق</button>
 </div>
 <p class="muted" id="ordMsg"></p>
 <button class="btn" id="ordSubmit">تأكيد الطلب وإرسال واتساب</button>`);
 let finalPrice=p.price, usedCode=null;
 const norm=v=>String(v||'').replace(/\s+/g,'').toUpperCase();
 $('ordCheck').onclick=async()=>{
  const code=$('ordCoupon').value.trim();
  if(!code){$('ordMsg').textContent='لا يوجد كوبون';return}
  $('ordMsg').textContent='جارٍ التحقق...';
  try{
   const rows=await api('/rest/v1/coupons?select=*&active=eq.true');
   const c=rows.find(x=>norm(x.code)===norm(code)&&(!x.store_id||x.store_id===s.id));
   if(!c){finalPrice=p.price;usedCode=null;
    $('ordPrice').textContent=p.price+' ر.ي';
    $('ordMsg').textContent='الكوبون غير صحيح';return}
   finalPrice=Math.round(p.price*(100-c.percent)/100);
   usedCode=code;
   $('ordPrice').textContent=finalPrice+' ر.ي';
   $('ordMsg').textContent='تم تطبيق خصم '+c.percent+'%';
  }catch(e){$('ordMsg').textContent='تعذر التحقق: '+e.message}
 };
 $('ordSubmit').onclick=async()=>{
  const name=$('ordName').value.trim();
  const phone=$('ordPhone').value.replace(/[^0-9+]/g,'');
  if(name.length<2){$('ordMsg').textContent='اكتب الاسم الكامل';return}
  if(phone.replace(/[^0-9]/g,'').length<7){$('ordMsg').textContent='اكتب رقم هاتف صحيحاً';return}
  const btn=$('ordSubmit'); btn.disabled=true; btn.textContent='جارٍ إرسال الطلب...';
  try{
   await api('/rest/v1/orders',{method:'POST',
    headers:{Prefer:'return=minimal'},
    body:JSON.stringify({store_id:s.id,product_id:p.id,product_name:p.name,
     customer_name:name,customer_phone:phone,amount:finalPrice,
     status:'new',coupon_code:usedCode,note:null})});
   closeSheet(); toast('تم إرسال طلبك بنجاح');
   const msg=`طلب جديد من رابطي التجاري%0Aالمنتج: ${encodeURIComponent(p.name)}%0Aالسعر: ${finalPrice} ر.ي%0Aالاسم: ${encodeURIComponent(name)}%0Aالهاتف: ${phone}`;
   const wa=String(s.whatsapp||'').replace(/[^0-9]/g,'');
   if(wa)window.open('https://wa.me/'+wa+'?text='+msg,'_blank');
  }catch(e){
   btn.disabled=false; btn.textContent='تأكيد الطلب وإرسال واتساب';
   $('ordMsg').textContent='تعذر إرسال الطلب: '+e.message;
  }
 };
}
orderProduct=orderProductSheet;

/* Copyright (c) 2026 Ahmed Amer. Star rating sheet. */
async function rateProductSheet(id){
 if(!session){toast('سجل دخولك أولاً');return}
 const p=products.find(x=>x.id===id); if(!p)return;
 let stars=5;
 openSheet(`<h2>تقييم المنتج</h2>
 <div class="card"><b>${esc(p.name)}</b></div>
 <div id="rateStars" style="font-size:40px;text-align:center;letter-spacing:6px;cursor:pointer"></div>
 <label>تعليقك (اختياري)</label>
 <input id="rateComment" placeholder="ما رأيك في المنتج؟" maxlength="500">
 <p class="muted" id="rateMsg"></p>
 <button class="btn" id="rateSubmit">إرسال التقييم</button>`);
 const draw=()=>{$('rateStars').innerHTML=[1,2,3,4,5].map(n=>
  `<span data-n="${n}" style="color:${n<=stars?'#ffc107':'#555'}">★</span>`).join('')};
 draw();
 $('rateStars').onclick=e=>{
  const n=Number(e.target.dataset&&e.target.dataset.n);
  if(n){stars=n;draw()}
 };
 $('rateSubmit').onclick=async()=>{
  const btn=$('rateSubmit');btn.disabled=true;btn.textContent='جارٍ الإرسال...';
  try{
   await api('/rest/v1/product_ratings',{method:'POST',
    headers:{Prefer:'return=minimal'},
    body:JSON.stringify({product_id:id,user_id:me.id,stars,
     comment:$('rateComment').value.trim()||null})});
   closeSheet();toast('شكراً، تم إرسال تقييمك');
  }catch(e){
   btn.disabled=false;btn.textContent='إرسال التقييم';
   $('rateMsg').textContent=/duplicate|unique/i.test(e.message)
    ?'لقد قيّمت هذا المنتج من قبل':'تعذر الإرسال: '+e.message;
  }
 };
}
rateProduct=rateProductSheet;

/* Copyright (c) 2026 Ahmed Amer. Coupon and report sheets. */
function addCouponSheet(){
 if(!myStore){toast('أنشئ متجرك أولاً');return}
 openSheet(`<h2>إنشاء كوبون خصم</h2>
 <label>رمز الكوبون</label>
 <input id="cpCode" placeholder="مثال: SALE10" maxlength="30">
 <label>نسبة الخصم %</label>
 <input id="cpPercent" placeholder="مثال: 10" inputmode="numeric">
 <p class="muted" id="cpMsg"></p>
 <button class="btn" id="cpSubmit">إنشاء الكوبون</button>`);
 $('cpSubmit').onclick=async()=>{
  const code=$('cpCode').value.trim().replace(/\s+/g,'').toUpperCase();
  const percent=Number($('cpPercent').value);
  if(code.length<3){$('cpMsg').textContent='الرمز 3 أحرف على الأقل';return}
  if(!percent||percent<1||percent>90){$('cpMsg').textContent='الخصم بين 1 و90%';return}
  const btn=$('cpSubmit');btn.disabled=true;btn.textContent='جارٍ الإنشاء...';
  try{
   await api('/rest/v1/coupons',{method:'POST',
    headers:{Prefer:'return=minimal'},
    body:JSON.stringify({store_id:myStore.id,code,percent,active:true})});
   closeSheet();toast('تم إنشاء الكوبون '+code);loadAll();
  }catch(e){
   btn.disabled=false;btn.textContent='إنشاء الكوبون';
   $('cpMsg').textContent='تعذر الإنشاء: '+e.message;
  }
 };
}
addCoupon=addCouponSheet;

function reportStoreSheet(id){
 if(!session){toast('سجل دخولك أولاً');return}
 const s=stores.find(x=>x.id===id)||{};
 openSheet(`<h2>الإبلاغ عن متجر</h2>
 <div class="card"><b>${esc(s.name||'')}</b></div>
 <label>سبب الإبلاغ</label>
 <input id="repReason" placeholder="اشرح المشكلة باختصار" maxlength="500">
 <p class="muted" id="repMsg"></p>
 <button class="btn danger" id="repSubmit">إرسال البلاغ</button>`);
 $('repSubmit').onclick=async()=>{
  const reason=$('repReason').value.trim();
  if(reason.length<3){$('repMsg').textContent='اكتب سبب الإبلاغ';return}
  const btn=$('repSubmit');btn.disabled=true;btn.textContent='جارٍ الإرسال...';
  try{
   await api('/rest/v1/reports',{method:'POST',
    headers:{Prefer:'return=minimal'},
    body:JSON.stringify({store_id:id,reason,status:'new'})});
   closeSheet();toast('تم إرسال البلاغ، شكراً لك');
  }catch(e){
   btn.disabled=false;btn.textContent='إرسال البلاغ';
   $('repMsg').textContent='تعذر الإرسال: '+e.message;
  }
 };
}
reportStore=reportStoreSheet;

/* Copyright (c) 2026 Ahmed Amer. Password recovery sheet. */
function recoverPasswordSheet(){
 openSheet(`<h2>استعادة كلمة المرور</h2>
 <label>البريد الإلكتروني المسجل</label>
 <input id="recEmail" type="email" placeholder="example@mail.com" autocomplete="email">
 <p class="muted" id="recMsg"></p>
 <button class="btn" id="recSubmit">إرسال رابط الاستعادة</button>`);
 $('recSubmit').onclick=async()=>{
  const email=$('recEmail').value.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){
   $('recMsg').textContent='اكتب بريداً إلكترونياً صحيحاً';return}
  const btn=$('recSubmit');btn.disabled=true;btn.textContent='جارٍ الإرسال...';
  try{
   const r=await fetch(window.SB_URL+'/auth/v1/recover',{method:'POST',
    headers:{apikey:window.SB_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({email})});
   if(!r.ok){const d=await r.json();throw new Error(d.msg||d.message||'تعذر الإرسال')}
   closeSheet();toast('تم إرسال رابط الاستعادة إلى بريدك');
  }catch(e){
   btn.disabled=false;btn.textContent='إرسال رابط الاستعادة';
   $('recMsg').textContent='خطأ: '+e.message;
  }
 };
}
recoverPassword=recoverPasswordSheet;

/* Copyright (c) 2026 Ahmed Amer. Password recovery sheet. */

recoverPassword=recoverPasswordSheet;

/* Copyright (c) 2026 Ahmed Amer. Delete account sheet. */
function deleteMyAccountSheet(){
 if(!session){toast('سجل دخولك أولاً');return}
 openSheet(`<h2>حذف الحساب نهائياً</h2>
 <div class="card"><b>تحذير:</b>
 <div class="muted">سيُحذف حسابك ومتجرك ومنتجاتك وطلباتك نهائياً، ولا يمكن التراجع.</div></div>
 <label>اكتب كلمة: حذف</label>
 <input id="delWord" placeholder="حذف" autocomplete="off">
 <p class="muted" id="delMsg"></p>
 <button class="btn danger" id="delSubmit">حذف حسابي نهائياً</button>`);
 $('delSubmit').onclick=async()=>{
  if($('delWord').value.trim()!=='حذف'){
   $('delMsg').textContent='اكتب كلمة حذف كما هي للتأكيد';return}
  const btn=$('delSubmit');btn.disabled=true;btn.textContent='جارٍ الحذف...';
  try{
   await api('/rest/v1/rpc/delete_my_account',{method:'POST',body:'{}'});
   localStorage.removeItem('rabyti_auth');session=null;
   closeSheet();toast('تم حذف حسابك نهائياً');
   setTimeout(()=>location.reload(),1000);
  }catch(e){
   btn.disabled=false;btn.textContent='حذف حسابي نهائياً';
   $('delMsg').textContent='خطأ: '+e.message;
  }
 };
}
deleteMyAccount=deleteMyAccountSheet;

/* Copyright (c) 2026 Ahmed Amer. Store link sheet. */
async function copyLinkSheet(){
 const link=storeLink();
 try{
  await navigator.clipboard.writeText(link);
  toast('تم نسخ رابط متجرك');
 }catch(e){
  openSheet(`<h2>رابط متجرك</h2>
  <label>انسخ الرابط وشاركه مع عملائك</label>
  <input id="linkBox" readonly value="${esc(link)}" dir="ltr">
  <button class="btn" id="linkCopy">نسخ الرابط</button>`);
  $('linkBox').onclick=()=>$('linkBox').select();
  $('linkCopy').onclick=async()=>{
   $('linkBox').select();
   try{await navigator.clipboard.writeText(link);toast('تم نسخ رابط متجرك')}
   catch(e2){document.execCommand('copy');toast('تم نسخ رابط متجرك')}
  };
 }
}
copyLink=copyLinkSheet;

/* Copyright (c) 2026 Ahmed Amer. Image compression before upload. */
async function uploadImageCompressed(file){
 if(!file)return null;
 if(file.size>50*1024*1024)throw new Error('الصورة أكبر من 50MB');
 let blob=file, ext=(file.name.split('.').pop()||'jpg').toLowerCase();
 try{
  const bmp=await createImageBitmap(file);
  const scale=Math.min(1,1600/Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');
  c.width=Math.round(bmp.width*scale);
  c.height=Math.round(bmp.height*scale);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.82));
  if(!blob)throw new Error('compress failed');
  ext='jpg';
 }catch(e){
  if(file.size>10*1024*1024)throw new Error('تعذر ضغط الصورة، اختر صورة أصغر');
  blob=file;
 }
 const path=session.user.id+'/'+Date.now()+'.'+ext;
 const r=await fetch(window.SB_URL+'/storage/v1/object/product-images/'+path,{
  method:'POST',
  headers:{apikey:window.SB_KEY,
   Authorization:'Bearer '+session.access_token,
   'Content-Type':blob.type||'image/jpeg'},
  body:blob});
 if(!r.ok)throw new Error('فشل رفع الصورة '+r.status);
 return window.SB_URL+'/storage/v1/object/public/product-images/'+path;
}
uploadImage=uploadImageCompressed;

/* Copyright (c) 2026 Ahmed Amer. Signup with email confirmation. */
async function doSignupConfirmed(){
 const email=$('email').value.trim().toLowerCase();
 const password=$('pass').value;
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){toast('اكتب بريداً إلكترونياً صحيحاً');return}
 if(password.length<8||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password)){toast('كلمة المرور 8 أحرف على الأقل وتحتوي حروفاً وأرقاماً');return}
 try{
  const d=await api('/auth/v1/signup',{method:'POST',
   body:JSON.stringify({email,password})});
  if(d&&d.user&&Array.isArray(d.user.identities)&&d.user.identities.length===0){
   toast('هذا البريد مسجل من قبل، سجل دخولك');return}
  openSheet(`<h2>تحقق من بريدك 📧</h2>
  <div class="card"><div class="muted">أرسلنا رابط تأكيد إلى:</div>
  <b dir="ltr">${esc(email)}</b>
  <div class="muted">افتح الرسالة واضغط رابط التأكيد، ثم عد وسجل دخولك. إذا لم تجدها ابحث في البريد المزعج.</div></div>
  <button class="btn" onclick="authSheet()">سجلت التأكيد، تسجيل الدخول</button>`);
 }catch(e){
  toast(/already|registered|exists/i.test(e.message)
   ?'هذا البريد مسجل من قبل، سجل دخولك'
   :'فشل إنشاء الحساب: '+e.message);
 }
}
doSignup=doSignupConfirmed;

/* Copyright (c) 2026 Ahmed Amer. Friendly login errors. */
async function doLoginFriendly(){
 const email=$('email').value.trim().toLowerCase();
 const password=$('pass').value;
 if(!email||!password){toast('اكتب البريد وكلمة المرور');return}
 try{
  const d=await api('/auth/v1/token?grant_type=password',
   {method:'POST',body:JSON.stringify({email,password})});
  session=d;localStorage.setItem('rabyti_auth',JSON.stringify(d));
  closeSheet();toast('تم تسجيل الدخول');refreshMe();
 }catch(e){
  toast(/not confirmed/i.test(e.message)
   ?'بريدك غير مؤكد بعد، افتح رسالة التأكيد في بريدك'
   :/invalid|credentials/i.test(e.message)
   ?'البريد أو كلمة المرور غير صحيحة'
   :'فشل الدخول: '+e.message);
 }
}
doLogin=doLoginFriendly;

/* Copyright (c) 2026 Ahmed Amer. Automatic session refresh. */
const apiBase=api;
let refreshing=null;
async function refreshSession(){
 if(!session||!session.refresh_token)return false;
 if(!refreshing){
  refreshing=fetch(window.SB_URL+'/auth/v1/token?grant_type=refresh_token',{
   method:'POST',
   headers:{apikey:window.SB_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({refresh_token:session.refresh_token})})
  .then(async r=>{
   if(!r.ok)throw new Error('refresh failed');
   session=await r.json();
   localStorage.setItem('rabyti_auth',JSON.stringify(session));
   return true;
  }).catch(()=>false).finally(()=>{refreshing=null});
 }
 return refreshing;
}
api=async function(path,opts={},retry=true){
 try{return await apiBase(path,opts)}
 catch(e){
  if(retry&&session&&/jwt|expired|401|invalid/i.test(e.message)){
   if(await refreshSession())return api(path,opts,false);
   session=null;localStorage.removeItem('rabyti_auth');
   toast('انتهت جلستك، سجل دخولك من جديد');
  }
  throw e;
 }
};

/* Copyright (c) 2026 Ahmed Amer. Load more products. */
let productsOffset=100;
async function loadMoreProducts(btn){
 if(btn){btn.disabled=true;btn.textContent='جارٍ التحميل...'}
 try{
  const more=await api('/rest/v1/products?select=*&visible=eq.true&order=created_at.desc&limit=100&offset='+productsOffset);
  if(!more.length){toast('لا توجد منتجات أخرى');if(btn)btn.remove();return}
  const seen=new Set(allProducts.map(p=>p.id));
  allProducts=allProducts.concat(more.filter(p=>!seen.has(p.id)));
  productsOffset+=100;
  renderProducts();addLoadMoreButton();
 }catch(e){toast('فشل التحميل: '+e.message);
  if(btn){btn.disabled=false;btn.textContent='عرض المزيد'}}
}
function addLoadMoreButton(){
 if(allProducts.length<100||$('loadMoreBtn'))return;
 const b=document.createElement('button');
 b.id='loadMoreBtn';b.className='btn ghost';b.textContent='عرض المزيد';
 b.onclick=()=>loadMoreProducts(b);
 $('products').after(b);
}
const loadProductsBase=loadProducts;
loadProducts=async function(){
 productsOffset=100;
 await loadProductsBase();
 addLoadMoreButton();
};

/* Copyright (c) 2026 Ahmed Amer. Offline notice and cache. */
function showOfflineBar(){
 let bar=$('offlineBar');
 if(!bar){
  bar=document.createElement('div');bar.id='offlineBar';
  bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9999;background:#b45309;color:#fff;text-align:center;padding:8px;font-size:14px';
  bar.textContent='لا يوجد اتصال بالإنترنت، تُعرض آخر بيانات محفوظة';
  document.body.appendChild(bar);
 }
 bar.style.display=navigator.onLine?'none':'block';
}
window.addEventListener('offline',showOfflineBar);
window.addEventListener('online',()=>{showOfflineBar();toast('عاد الاتصال');loadProducts()});
const loadProductsCacheBase=loadProducts;
loadProducts=async function(){
 try{
  await loadProductsCacheBase();
  try{localStorage.setItem('rabyti_products_cache',JSON.stringify(allProducts))}catch(e){}
 }catch(e){
  try{
   const cached=JSON.parse(localStorage.getItem('rabyti_products_cache')||'[]');
   if(cached.length){allProducts=cached;renderProducts();showOfflineBar();return}
  }catch(e2){}
  throw e;
 }
};
showOfflineBar();

/* Copyright (c) 2026 Ahmed Amer. Accessibility labels. */
function improveAccessibility(){
 document.querySelectorAll('button').forEach(b=>{
  if(!b.getAttribute('aria-label')){
   const t=(b.textContent||'').trim();
   if(t)b.setAttribute('aria-label',t);
  }
 });
 document.querySelectorAll('img').forEach(img=>{
  if(!img.getAttribute('alt'))img.setAttribute('alt','صورة منتج');
  img.loading='lazy';
 });
 document.querySelectorAll('input').forEach(i=>{
  if(!i.getAttribute('aria-label')&&i.placeholder)
   i.setAttribute('aria-label',i.placeholder);
 });
}
new MutationObserver(()=>improveAccessibility())
 .observe(document.body,{childList:true,subtree:true});
improveAccessibility();

/* Copyright (c) 2026 Ahmed Amer. Public store link. */
function storeLinkPublic(){
 return 'https://amgasaad23232-ui.github.io/rabyti-pages/store.html?store='+(myStore?myStore.slug:'');
}
storeLink=storeLinkPublic;

/* Copyright (c) 2026 Ahmed Amer. Share product. */
async function shareProduct(id){
 const p=allProducts.find(x=>x.id===id);
 if(!p)return;
 const text=p.name+' - '+p.price+' '+(p.currency||'ر.ي');
 const url='https://amgasaad23232-ui.github.io/rabyti-pages/store.html?store='+
  (myStore?myStore.slug:'');
 try{
  if(navigator.share)await navigator.share({title:p.name,text,url});
  else{await navigator.clipboard.writeText(text+'\n'+url);toast('تم نسخ رابط المنتج')}
 }catch(e){}
}
document.addEventListener('click',e=>{
 const card=e.target.closest&&e.target.closest('[data-share]');
 if(card)shareProduct(card.getAttribute('data-share'));
});

/* Copyright (c) 2026 Ahmed Amer. Product card with share. */
const productCardBase=productCard;
productCard=function(p){
 const html=productCardBase(p);
 return html.replace('</div>`','')===html?html:html;
};

/* Copyright (c) 2026 Ahmed Amer. New order alert. */
let lastOrderCount=null;
async function checkNewOrders(){
 if(!session||!myStore)return;
 try{
  const rows=await api('/rest/v1/orders?select=id&store_id=eq.'+myStore.id+'&status=eq.new');
  const count=rows.length;
  if(lastOrderCount!==null&&count>lastOrderCount){
   toast('طلب جديد وصل إلى متجرك 🔔');
   if(navigator.vibrate)navigator.vibrate([200,100,200]);
  }
  lastOrderCount=count;
 }catch(e){}
}
setInterval(checkNewOrders,60000);
setTimeout(checkNewOrders,5000);

/* Copyright (c) 2026 Ahmed Amer. Product image picker. */
function addImagePicker(){
 const input=$('pImage');
 if(!input||$('pImageFile'))return;
 const wrap=document.createElement('div');
 wrap.innerHTML='<label>أو اختر صورة من هاتفك</label>'+
  '<input id="pImageFile" type="file" accept="image/*">'+
  '<img id="pImagePreview" style="max-width:100%;border-radius:12px;margin-top:8px;display:none">';
 input.after(wrap);
 const file=$('pImageFile'),prev=$('pImagePreview');
 if(input.value){prev.src=input.value;prev.style.display='block'}
 file.onchange=async()=>{
  if(!file.files[0])return;
  prev.src=URL.createObjectURL(file.files[0]);
  prev.style.display='block';
  toast('جارٍ رفع الصورة...');
  try{
   input.value=await uploadImage(file.files[0]);
   prev.src=input.value;
   toast('تم رفع الصورة ✅');
  }catch(e){toast('فشل رفع الصورة: '+e.message)}
 };
}
new MutationObserver(()=>addImagePicker())
 .observe(document.body,{childList:true,subtree:true});

/* Copyright (c) 2026 Ahmed Amer. Store logo picker. */
function addLogoPicker(){
 const name=$('sName');
 if(!name||$('sLogo'))return;
 const wrap=document.createElement('div');
 wrap.innerHTML='<label>شعار المتجر</label>'+
  '<input id="sLogo" placeholder="رابط الشعار (اختياري)">'+
  '<input id="sLogoFile" type="file" accept="image/*">'+
  '<img id="sLogoPreview" style="width:90px;height:90px;object-fit:cover;border-radius:16px;margin-top:8px;display:none">';
 name.parentElement.insertBefore(wrap,name);
 const input=$('sLogo'),file=$('sLogoFile'),prev=$('sLogoPreview');
 if(myStore&&myStore.logo_url){
  input.value=myStore.logo_url;prev.src=myStore.logo_url;prev.style.display='block';
 }
 file.onchange=async()=>{
  if(!file.files[0])return;
  prev.src=URL.createObjectURL(file.files[0]);prev.style.display='block';
  toast('جارٍ رفع الشعار...');
  try{input.value=await uploadImage(file.files[0]);prev.src=input.value;
   toast('تم رفع الشعار ✅')}
  catch(e){toast('فشل رفع الشعار: '+e.message)}
 };
}
new MutationObserver(()=>addLogoPicker())
 .observe(document.body,{childList:true,subtree:true});
const saveStoreBase=saveStore;
saveStore=async function(){
 await saveStoreBase();
 const logo=$('sLogo');
 if(logo&&myStore){
  try{
   await api('/rest/v1/stores?id=eq.'+myStore.id,{method:'PATCH',
    body:JSON.stringify({logo_url:logo.value.trim()||null})});
   myStore.logo_url=logo.value.trim()||null;
  }catch(e){}
 }
};

/* Copyright (c) 2026 Ahmed Amer. Product categories. */
const CATEGORIES=['عام','ملابس','إلكترونيات','طعام','منزل','جمال','أطفال','أخرى'];
let activeCategory='';
function addCategoryField(){
 const price=$('pPrice');
 if(!price||$('pCategory'))return;
 const wrap=document.createElement('div');
 wrap.innerHTML='<label>التصنيف</label><select id="pCategory">'+
  CATEGORIES.map(c=>'<option>'+c+'</option>').join('')+'</select>';
 price.after(wrap);
}
function addCategoryBar(){
 const search=$('search');
 if(!search||$('categoryBar'))return;
 const bar=document.createElement('div');
 bar.id='categoryBar';
 bar.style.cssText='display:flex;gap:8px;overflow-x:auto;padding:8px 0';
 bar.innerHTML=['الكل'].concat(CATEGORIES).map(c=>
  '<button class="btn ghost" data-cat="'+(c==='الكل'?'':c)+
  '" style="white-space:nowrap">'+c+'</button>').join('');
 search.after(bar);
 bar.onclick=e=>{
  const b=e.target.closest('[data-cat]');
  if(!b)return;
  activeCategory=b.getAttribute('data-cat');
  renderProducts();
 };
}
new MutationObserver(()=>{addCategoryField();addCategoryBar()})
 .observe(document.body,{childList:true,subtree:true});
const renderProductsCatBase=renderProducts;
renderProducts=function(){
 if(!activeCategory){renderProductsCatBase();return}
 const q=normalizeAr($('search').value);
 const list=allProducts.filter(p=>(p.category||'عام')===activeCategory&&
  (!q||normalizeAr(p.name).includes(q)||normalizeAr(p.description).includes(q)));
 $('products').innerHTML=list.length?list.map(productCard).join('')
  :'<div class="empty">لا توجد منتجات في هذا التصنيف</div>';
};
const saveProductCatBase=saveProduct;
saveProduct=async function(){
 const cat=$('pCategory');
 await saveProductCatBase();
 if(cat){
  try{
   const rows=await api('/rest/v1/products?select=id&store_id=eq.'+myStore.id+'&order=created_at.desc&limit=1');
   if(rows.length)await api('/rest/v1/products?id=eq.'+rows[0].id,
    {method:'PATCH',body:JSON.stringify({category:cat.value})});
  }catch(e){}
 }
};

/* Copyright (c) 2026 Ahmed Amer. Sort products. */
let sortMode='new';
function addSortBar(){
 const bar=$('categoryBar');
 if(!bar||$('sortSelect'))return;
 const sel=document.createElement('select');
 sel.id='sortSelect';
 sel.innerHTML='<option value="new">الأحدث</option>'+
  '<option value="cheap">الأرخص</option>'+
  '<option value="expensive">الأغلى</option>'+
  '<option value="name">الاسم</option>';
 sel.onchange=()=>{sortMode=sel.value;renderProducts()};
 bar.after(sel);
}
new MutationObserver(()=>addSortBar())
 .observe(document.body,{childList:true,subtree:true});
const renderProductsSortBase=renderProducts;
renderProducts=function(){
 const sorted=allProducts.slice();
 if(sortMode==='cheap')sorted.sort((a,b)=>a.price-b.price);
 else if(sortMode==='expensive')sorted.sort((a,b)=>b.price-a.price);
 else if(sortMode==='name')sorted.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
 const original=allProducts;
 allProducts=sorted;
 try{renderProductsSortBase()}finally{allProducts=original}
};

/* Copyright (c) 2026 Ahmed Amer. Favorites. */
function getFavorites(){
 try{return JSON.parse(localStorage.getItem('rabyti_favorites')||'[]')}
 catch(e){return[]}
}
function toggleFavorite(id,btn){
 let favs=getFavorites();
 if(favs.includes(id)){favs=favs.filter(x=>x!==id);toast('أُزيل من المفضلة')}
 else{favs.push(id);toast('أُضيف إلى المفضلة ❤️')}
 localStorage.setItem('rabyti_favorites',JSON.stringify(favs));
 if(btn)btn.textContent=favs.includes(id)?'❤️':'🤍';
}
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-fav]');
 if(b)toggleFavorite(b.getAttribute('data-fav'),b);
});
const productCardFavBase=productCard;
productCard=function(p){
 const html=productCardFavBase(p);
 const heart=getFavorites().includes(p.id)?'❤️':'🤍';
 return html.replace('data-share=',
  'data-fav="'+p.id+'" style="font-size:20px">'+heart+'</button><button class="btn ghost" data-share=');
};

/* Copyright (c) 2026 Ahmed Amer. Shopping cart. */
function getCart(){
 try{return JSON.parse(localStorage.getItem('rabyti_cart')||'[]')}
 catch(e){return[]}
}
function saveCart(c){localStorage.setItem('rabyti_cart',JSON.stringify(c));updateCartButton()}
function addToCart(id){
 const p=allProducts.find(x=>x.id===id);
 if(!p)return;
 const cart=getCart();
 const item=cart.find(x=>x.id===id);
 if(item)item.qty++;
 else cart.push({id:p.id,name:p.name,price:p.price,currency:p.currency||'ر.ي',store_id:p.store_id,qty:1});
 saveCart(cart);
 toast('أُضيف إلى السلة 🛒');
}
function updateCartButton(){
 let b=$('cartBtn');
 if(!b){
  b=document.createElement('button');b.id='cartBtn';b.className='btn';
  b.style.cssText='position:fixed;bottom:76px;left:16px;z-index:999;width:auto;padding:12px 18px;border-radius:999px';
  b.onclick=openCart;
  document.body.appendChild(b);
 }
 const count=getCart().reduce((s,x)=>s+x.qty,0);
 b.textContent='🛒 السلة ('+count+')';
 b.style.display=count?'block':'none';
}
function openCart(){
 const cart=getCart();
 if(!cart.length){toast('السلة فارغة');return}
 const total=cart.reduce((s,x)=>s+x.price*x.qty,0);
 openSheet('<h2>سلة التسوق 🛒</h2>'+
  cart.map((x,i)=>'<div class="card"><b>'+esc(x.name)+'</b>'+
   '<div class="muted">'+x.price+' '+esc(x.currency)+' × '+x.qty+'</div>'+
   '<button class="btn ghost" onclick="changeCartQty('+i+',1)">+</button> '+
   '<button class="btn ghost" onclick="changeCartQty('+i+',-1)">−</button></div>').join('')+
  '<div class="card"><b>المجموع: '+total+' '+esc(cart[0].currency)+'</b></div>'+
  '<label>اسمك</label><input id="cartName">'+
  '<label>رقم هاتفك</label><input id="cartPhone" type="tel">'+
  '<label>العنوان</label><input id="cartAddress">'+
  '<button class="btn" onclick="submitCart()">تأكيد الطلب</button>');
}
function changeCartQty(i,delta){
 const cart=getCart();
 cart[i].qty+=delta;
 if(cart[i].qty<1)cart.splice(i,1);
 saveCart(cart);
 if(cart.length)openCart();else closeSheet();
}
async function submitCart(){
 const cart=getCart();
 const name=$('cartName').value.trim();
 const phone=$('cartPhone').value.trim();
 const address=$('cartAddress').value.trim();
 if(name.length<2||phone.length<7){toast('اكتب اسمك ورقم هاتفك');return}
 try{
  for(const x of cart){
   await api('/rest/v1/orders',{method:'POST',body:JSON.stringify({
    store_id:x.store_id,product_id:x.id,customer_name:name,
    customer_phone:phone,customer_address:address||null,
    quantity:x.qty,total:x.price*x.qty,status:'new'})});
  }
  saveCart([]);closeSheet();toast('تم إرسال طلبك ✅');
 }catch(e){toast('فشل الطلب: '+e.message)}
}
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-cart]');
 if(b)addToCart(b.getAttribute('data-cart'));
});
const productCardCartBase=productCard;
productCard=function(p){
 return productCardCartBase(p).replace('data-share=',
  'data-cart="'+p.id+'">أضف للسلة</button><button class="btn ghost" data-share=');
};
updateCartButton();

/* Copyright (c) 2026 Ahmed Amer. Order status and seller stats. */
const STATUS={new:'جديد',done:'منجز',cancelled:'ملغي'};
async function showStats(){
 if(!myStore){toast('أنشئ متجرك أولاً');return}
 openSheet('<h2>إحصائيات متجري 📊</h2><p>جارٍ التحميل...</p>');
 try{
  const o=await api('/rest/v1/orders?select=amount,total,status,created_at&store_id=eq.'+myStore.id);
  const p=await api('/rest/v1/products?select=id,is_active&store_id=eq.'+myStore.id);
  const val=x=>Number(x.amount??x.total??0);
  const done=o.filter(x=>x.status==='done');
  const week=Date.now()-7*864e5;
  openSheet('<h2>إحصائيات متجري 📊</h2>'+
   '<div class="pcard"><b>المبيعات المنجزة:</b> '+done.reduce((s,x)=>s+val(x),0)+'</div>'+
   '<div class="pcard"><b>الطلبات:</b> '+o.length+
   ' (جديد: '+o.filter(x=>x.status==='new').length+
   '، منجز: '+done.length+
   '، ملغي: '+o.filter(x=>x.status==='cancelled').length+')</div>'+
   '<div class="pcard"><b>طلبات آخر 7 أيام:</b> '+
   o.filter(x=>new Date(x.created_at).getTime()>week).length+'</div>'+
   '<div class="pcard"><b>المنتجات:</b> '+p.length+
   ' (نشط: '+p.filter(x=>x.is_active).length+')</div>'+
   '<div class="row"><button class="ghost" onclick="closeSheet()">إغلاق</button></div>');
 }catch(e){toast('فشل التحميل: '+e.message)}
}
function addStatsButton(){
 const s=$('sheet');
 if(!s||$('statsBtn'))return;
 if(!s.innerHTML.includes('myOrders()'))return;
 const b=document.createElement('button');
 b.id='statsBtn';b.className='ghost';b.textContent='📊 إحصائيات متجري';
 b.onclick=showStats;
 s.appendChild(b);
}
new MutationObserver(()=>addStatsButton())
 .observe(document.body,{childList:true,subtree:true});

/* Copyright (c) 2026 Ahmed Amer. Extra product images in card. */
const productCardImagesBase=productCard;
productCard=function(p){
 let html=productCardImagesBase(p);
 if(p.images&&p.images.length){
  const thumbs=p.images.map(u=>'<img src="'+esc(u)+'" loading="lazy" '+
   'style="width:52px;height:52px;object-fit:cover;border-radius:10px;margin:3px">').join('');
  html=html.replace('<br><small>','<div>'+thumbs+'</div><br><small>');
 }
 return html;
};

/* Copyright (c) 2026 Ahmed Amer. Product details sheet. */
function showProductDetails(id){
 const p=allProducts.find(x=>x.id===id);
 if(!p)return;
 const imgs=[p.image_url].concat(p.images||[]).filter(Boolean);
 openSheet('<h2>'+esc(p.name)+'</h2>'+
  (imgs.length?'<div style="display:flex;gap:8px;overflow-x:auto">'+
   imgs.map(u=>'<img src="'+esc(u)+'" style="width:85%;max-width:340px;border-radius:16px;object-fit:cover">').join('')+
   '</div>':'')+
  '<div class="pcard"><b>'+esc(p.price)+' '+esc(p.currency||'ر.ي')+'</b>'+
  (typeof ratingText==='function'?'<div>'+ratingText(p.id)+'</div>':'')+
  '<div>'+esc(p.description||'لا يوجد وصف')+'</div>'+
  (p.category?'<div>التصنيف: '+esc(p.category)+'</div>':'')+'</div>'+
  '<div class="row"><button onclick="orderProductSheet(\''+p.id+'\')">اطلب الآن</button>'+
  '<button class="ghost" onclick="addToCart(\''+p.id+'\')">أضف للسلة</button>'+
  '<button class="ghost" onclick="closeSheet()">إغلاق</button></div>');
}
document.addEventListener('click',e=>{
 if(e.target.closest('button'))return;
 const el=e.target.closest('.pcard img,.pcard h3,.pcard b');
 if(!el)return;
 const card=el.closest('.pcard');
 const m=card&&card.innerHTML.match(/(?:orderProductSheet|addToCart)\('([^']+)'\)/);
 if(m)showProductDetails(m[1]);
});

/* Copyright (c) 2026 Ahmed Amer. Currency select. */
function addCurrencySelect(){
 const price=$('pPrice');
 if(!price||$('pCurrency'))return;
 const sel=document.createElement('select');
 sel.id='pCurrency';
 sel.innerHTML=['ر.ي','ريال سعودي','دولار أمريكي','درهم','جنيه']
  .map(c=>'<option>'+c+'</option>').join('');
 price.after(sel);
}
new MutationObserver(()=>addCurrencySelect())
 .observe(document.body,{childList:true,subtree:true});

/* Copyright (c) 2026 Ahmed Amer. Stock quantity. */
function addStockQtyField(){
 const price=$('pPrice');
 if(!price||$('pStockQty'))return;
 const wrap=document.createElement('div');
 wrap.innerHTML='<label>الكمية المتوفرة (فارغة = غير محدودة)</label>'+
  '<input id="pStockQty" type="number" min="0" placeholder="مثال: 20">';
 price.after(wrap);
}
new MutationObserver(()=>addStockQtyField())
 .observe(document.body,{childList:true,subtree:true});
const productCardStockQtyBase=productCard;
productCard=function(p){
 let html=productCardStockQtyBase(p);
 if(p.stock_qty!==null&&p.stock_qty!==undefined){
  html=html.replace('<br><small>',
   '<div>'+(p.stock_qty<=0?'نفدت الكمية ❌':'المتوفر: '+p.stock_qty)+'</div><br><small>');
 }
 return html;
};
function stockQtyBlocked(id){
 const p=allProducts.find(x=>x.id===id);
 if(p&&p.stock_qty!==null&&p.stock_qty!==undefined&&p.stock_qty<=0){
  toast('نفدت كمية هذا المنتج');return true;
 }
 return false;
}
const orderProductSheetStockBase=orderProductSheet;
orderProductSheet=function(id){
 if(stockQtyBlocked(id))return;
 return orderProductSheetStockBase(id);
};
const addToCartStockBase=addToCart;
addToCart=function(id){
 if(stockQtyBlocked(id))return;
 return addToCartStockBase(id);
};

/* Copyright (c) 2026 Ahmed Amer. Delivery fee field. */
function addDeliveryField(){
 const bio=$('eBio');
 if(!bio||$('eDelivery'))return;
 const wrap=document.createElement('div');
 wrap.innerHTML='<label>رسوم التوصيل (0 = مجاني)</label>'+
  '<input id="eDelivery" type="number" min="0" value="'+
  (myStore&&myStore.delivery_fee?myStore.delivery_fee:0)+'">';
 bio.after(wrap);
}
new MutationObserver(()=>addDeliveryField())
 .observe(document.body,{childList:true,subtree:true});

/* Copyright (c) 2026 Ahmed Amer. Store status and socials. */
function addStoreSocialFields(){
 const bio=$('eBio');if(!bio||$('eOpen'))return;
 const v=k=>myStore&&myStore[k]?esc(myStore[k]):'';
 const f=(id,label,ph,val)=>'<label>'+label+'</label><input id="'+id+'" placeholder="'+ph+'" value="'+val+'">';
 const w=document.createElement('div');
 w.innerHTML='<label>حالة المتجر</label><select id="eOpen">'+
 '<option value="true">مفتوح ✅</option>'+
 '<option value="false">مغلق مؤقتاً 🔴</option></select>'+
 f('eTiktok','تيك توك','https://tiktok.com/@...',v('tiktok_url'))+
 f('eTelegram','تيليجرام','https://t.me/...',v('telegram_url'))+
 f('eInstagram','إنستجرام','https://instagram.com/...',v('instagram_url'))+
 f('eYoutube','يوتيوب','https://youtube.com/@...',v('youtube_url'))+
 f('eSnapchat','سناب شات','https://snapchat.com/add/...',v('snapchat_url'));
 bio.after(w);
 $('eOpen').value=String(!myStore||myStore.is_open!==false);
}
new MutationObserver(addStoreSocialFields)
 .observe(document.body,{childList:true,subtree:true});
function storeSocialLinks(s){
 if(!s)return '';
 const L=(u,t)=>u&&/^https:\/\//.test(u)?
  '<a class="ghost" target="_blank" href="'+esc(u)+'">'+t+'</a> ':'';
 return L(s.tiktok_url,'تيك توك')+L(s.telegram_url,'تيليجرام')+
 L(s.instagram_url,'إنستجرام')+L(s.youtube_url,'يوتيوب')+
 L(s.snapchat_url,'سناب شات');
}

/* Copyright (c) 2026 Ahmed Amer. Stores list. */
async function showStores(){
 openSheet('<h2>المتاجر 🏪</h2><p>جارٍ التحميل...</p>');
 try{
  const stores=await api('/rest/v1/stores?select=*&order=created_at.desc&limit=100');
  openSheet('<h2>المتاجر 🏪</h2>'+(stores.length?stores.map(s=>
   '<div class="pcard"><b>'+esc(s.name)+'</b> '+
   (s.is_open===false?'🔴 مغلق':'✅ مفتوح')+
   '<div>'+esc(s.bio||s.description||'')+'</div>'+
   '<div>'+storeSocialLinks(s)+'</div>'+
   '<button onclick="openStoreProducts(\''+s.id+'\')">عرض المنتجات</button></div>'
  ).join(''):'<div>لا توجد متاجر بعد</div>')+
  '<div class="row"><button class="ghost" onclick="closeSheet()">إغلاق</button></div>');
 }catch(e){toast('فشل التحميل: '+e.message)}
}
async function openStoreProducts(id){
 try{
  const p=await api('/rest/v1/products?select=*&visible=eq.true&store_id=eq.'+id+'&order=created_at.desc');
  openSheet('<h2>منتجات المتجر</h2>'+
   (p.length?p.map(productCard).join(''):'<div>لا توجد منتجات</div>')+
   '<div class="row"><button class="ghost" onclick="showStores()">رجوع</button></div>');
 }catch(e){toast('فشل التحميل: '+e.message)}
}
function addStoresButton(){
 const s=$('search');if(!s||$('storesBtn'))return;
 const b=document.createElement('button');
 b.id='storesBtn';b.className='ghost';b.textContent='🏪 تصفح المتاجر';
 b.onclick=showStores;s.after(b);
}
new MutationObserver(addStoresButton)
 .observe(document.body,{childList:true,subtree:true});
addStoresButton();

/* Copyright (c) 2026 Ahmed Amer. Report product. */
async function reportProduct(id){
 if(!session){toast('سجل دخولك أولاً');authSheet();return}
 const p=allProducts.find(x=>x.id===id);
 openSheet('<h2>الإبلاغ عن منتج 🚩</h2><div>'+esc(p?p.name:'')+'</div>'+
 '<label>سبب الإبلاغ</label><select id="reportReason">'+
 '<option>محتوى مخالف</option><option>منتج وهمي أو احتيال</option>'+
 '<option>سعر مضلل</option><option>صورة مسروقة</option>'+
 '<option>سبب آخر</option></select>'+
 '<div class="row"><button id="reportSubmit">إرسال البلاغ</button>'+
 '<button class="ghost" onclick="closeSheet()">إلغاء</button></div>');
 $('reportSubmit').onclick=async()=>{
  try{
   await api('/rest/v1/reports',{method:'POST',body:JSON.stringify({
    product_id:id,store_id:p?p.store_id:null,
    reporter_id:session.user.id,reason:$('reportReason').value})});
   closeSheet();toast('تم إرسال البلاغ، شكراً لك 🚩');
  }catch(e){toast('فشل الإبلاغ: '+e.message)}
 };
}
const showProductDetailsReportBase=showProductDetails;
showProductDetails=function(id){
 showProductDetailsReportBase(id);
 const s=$('sheet');if(!s)return;
 const b=document.createElement('button');
 b.className='ghost';b.textContent='🚩 إبلاغ عن المنتج';
 b.onclick=()=>reportProduct(id);s.appendChild(b);
};

/* Copyright (c) 2026 Ahmed Amer. Delete product images. */
const deleteProductImagesBase=deleteProduct;
deleteProduct=async function(id){
 const p=allProducts.find(x=>x.id===id);
 await deleteProductImagesBase(id);
 if(!p||!session)return;
 const urls=[p.image_url].concat(p.images||[]).filter(Boolean);
 for(const url of urls){
  const marker='/storage/v1/object/public/product-images/';
  const at=url.indexOf(marker);if(at<0)continue;
  try{
   await fetch(window.SB_URL+'/storage/v1/object/product-images/'+
    url.slice(at+marker.length),{method:'DELETE',
    headers:{apikey:window.SB_KEY,
     Authorization:'Bearer '+session.access_token}});
  }catch(e){}
 }
};

/* Copyright (c) 2026 Ahmed Amer. Export my data. */
async function exportMyData(){
 if(!session){toast('سجل دخولك أولاً');return}
 toast('جارٍ تجهيز بياناتك...');
 try{
  const data={exported_at:new Date().toISOString(),email:session.user.email};
  data.profile=await api('/rest/v1/profiles?select=*&id=eq.'+session.user.id);
  data.store=myStore?[myStore]:[];
  if(myStore){
   data.products=await api('/rest/v1/products?select=*&store_id=eq.'+myStore.id);
   data.orders=await api('/rest/v1/orders?select=*&store_id=eq.'+myStore.id);
  }
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(
   [JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download='rabyti-my-data.json';a.click();
  toast('تم تنزيل بياناتك ✅');
 }catch(e){toast('فشل التصدير: '+e.message)}
}
function addExportButton(){
 const s=$('sheet');if(!s||$('exportBtn'))return;
 if(!s.innerHTML.includes('deleteMyAccount'))return;
 const b=document.createElement('button');
 b.id='exportBtn';b.className='ghost';
 b.textContent='⬇️ تنزيل بياناتي';b.onclick=exportMyData;
 s.appendChild(b);
}
new MutationObserver(addExportButton)
 .observe(document.body,{childList:true,subtree:true});

/* Copyright (c) 2026 Ahmed Amer. Sync order handler. */
orderProduct=function(id){return orderProductSheet(id)};

/* Copyright (c) 2026 Ahmed Amer. Reliable public load. */
async function loadPublic(){
 let ok=0;
 try{stores=await api('/rest/v1/stores?select=*&visible=eq.true&order=created_at.desc&limit=100');ok++}
 catch(e){toast('خطأ المتاجر: '+e.message)}
 try{products=allProducts=await api('/rest/v1/products?select=*&visible=eq.true&order=created_at.desc&limit=100');ok++}
 catch(e){toast('خطأ المنتجات: '+e.message)}
 try{renderProducts()}catch(e){toast('خطأ العرض: '+e.message)}
 if(ok===2)console.log('PUBLIC LOAD OK',stores.length,products.length);
}
setTimeout(loadPublic,300);

/* Copyright (c) 2026 Ahmed Amer. Tidy floating buttons. */
function tidyFloatingButtons(){
 let box=$('footerButtons');
 if(!box){
  box=document.createElement('div');box.id='footerButtons';
  box.style.cssText='display:flex;gap:10px;flex-wrap:wrap;justify-content:center;padding:18px 12px 90px';
  (document.querySelector('footer')||document.body).appendChild(box);
 }
 ['subBtn','legalBtn','linkGoogleBtn'].forEach(id=>{
  const b=$(id);
  if(b&&b.parentNode!==box){b.style.position='static';box.appendChild(b)}
 });
}
setInterval(tidyFloatingButtons,800);

/* Copyright (c) 2026 Ahmed Amer. Tidy auth buttons. */
function tidyAuthButtons(){
 const box=$('footerButtons');if(!box)return;
 document.querySelectorAll('button').forEach(b=>{
  if(b.parentNode===box)return;
  if(b.textContent.includes('نسيت كلمة المرور')||
     b.textContent.includes('Google')){
   b.style.position='static';box.prepend(b);
  }
 });
}
setInterval(tidyAuthButtons,800);

/* Copyright (c) 2026 Ahmed Amer. Final button placement. */
setInterval(()=>{
 ['subBtn','legalBtn','linkGoogleBtn'].forEach(id=>{
  const b=$(id);if(!b)return;
  b.style.setProperty('position','static','important');
  b.style.setProperty('bottom','auto','important');
  b.style.setProperty('top','auto','important');
  b.style.setProperty('left','auto','important');
  b.style.setProperty('right','auto','important');
  const box=$('footerButtons');
  if(box&&b.parentNode!==box)box.appendChild(b);
 });
},250);

/* Copyright (c) 2026 Ahmed Amer. Transparent floating buttons. */
setInterval(()=>{
 const pos={subBtn:['left','16px','16px'],legalBtn:['right','16px','16px'],linkGoogleBtn:['left','16px','76px']};
 Object.keys(pos).forEach(id=>{
  const b=$(id);if(!b)return;
  if(b.parentNode!==document.body)document.body.appendChild(b);
  b.style.setProperty('position','fixed','important');
  b.style.setProperty(pos[id][0],pos[id][1],'important');
  b.style.setProperty(pos[id][0]==='left'?'right':'left','auto','important');
  b.style.setProperty('bottom',pos[id][2],'important');
  b.style.setProperty('top','auto','important');
  b.style.setProperty('z-index','999','important');
  b.style.setProperty('background','rgba(212,175,55,.42)','important');
  b.style.setProperty('color','#071527','important');
  b.style.setProperty('opacity','.72','important');
  b.style.setProperty('backdrop-filter','blur(4px)','important');
  b.style.setProperty('padding','8px 12px','important');
  b.style.setProperty('font-size','13px','important');
  b.style.setProperty('border','1px solid rgba(255,215,120,.8)','important');
 });
},250);
