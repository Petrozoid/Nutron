(() => {
  'use strict';
  const ITERATIONS = 310000, FORMAT = 'nutron-v1', OLD_FORMAT = 'stillkey-v1';
  const subcategoryOptions = {
    'Email':['Google','Microsoft','Yahoo','GMX','AOL'],
    'Online Accounts':['Facebook','Tiktok','X','Instagram','Youtube','LinkedIn','Snapchat','Shopee','Lazada','Pinduoduo','Starlink','Pinterest','Amazon']
  };
  const providerDomains = {
    Google:'google.com',Microsoft:'microsoft.com',Yahoo:'yahoo.com',GMX:'gmx.com',AOL:'aol.com',
    Facebook:'facebook.com',Tiktok:'tiktok.com',X:'x.com',Instagram:'instagram.com',Youtube:'youtube.com',LinkedIn:'linkedin.com',Snapchat:'snapchat.com',
    Shopee:'shopee.com',Lazada:'lazada.com',Pinduoduo:'pinduoduo.com',Starlink:'starlink.com',Pinterest:'pinterest.com',Amazon:'amazon.com'
  };
  const categoryGlyphs = {'Banks':'🏦','Online Accounts':'🌐','Email':'✉','Emails':'✉','Cloud':'☁','Home':'⌂','Link in Bio':'🔗','Subcriptions':'✦'};
  const $ = id => document.getElementById(id);
  const screens = ['welcome','unlock','app'];
  const state = { entries: [], vaultPassword: null, fileName: 'my-nutron-vault.nutron', editingProtected: false, revealedPassword: false };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = bytes => { let s=''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
  const un64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  function show(id) { screens.forEach(x => $(x).hidden = x !== id); $('status').textContent = id === 'app' ? 'Unlocked' : 'Locked'; }
  async function derive(password, salt, iterations=ITERATIONS) {
    const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function encryptBytes(bytes, password) {
    const salt=random(16), iv=random(12), key=await derive(password,salt);
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);
    return {salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(cipher)),iterations:ITERATIONS};
  }
  async function decryptBytes(box,password) {
    const key=await derive(password,un64(box.salt),box.iterations||ITERATIONS);
    return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(box.iv)},key,un64(box.ciphertext)));
  }
  async function sealVault(password) {
    const box=await encryptBytes(enc.encode(JSON.stringify({entries:state.entries})),password);
    return JSON.stringify({format:FORMAT,...box},null,2);
  }
  function readFile(file) {
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsText(file);});
  }
  async function openFile(file) {
    try { const data=JSON.parse(await readFile(file)); if((data.format!==FORMAT&&data.format!==OLD_FORMAT)||!data.salt||!data.ciphertext) throw Error('This is not a Nutron vault file.');
      state.fileName=file.name; state.box=data; state.entries=[]; $('unlockHint').textContent=`Unlock ${file.name} with its vault password.`; $('unlockError').textContent=''; $('masterPassword').value=''; show('unlock'); $('masterPassword').focus();
    } catch(e) { alert(e.message==='This is not a Nutron vault file.'?e.message:'Could not read that vault file.'); }
  }
  async function fetchVaultByUrl(event) {
    event.preventDefault();
    const input=$('vaultUrl').value.trim(),button=$('fetchVault');$('urlError').textContent='';
    let remote;
    try {remote=new URL(input);if(remote.protocol!=='https:')throw Error('Use an HTTPS URL.');}
    catch(error){$('urlError').textContent=error.message==='Use an HTTPS URL.'?error.message:'Enter a valid HTTPS URL.';return;}
    button.disabled=true;button.textContent='Fetching…';
    try {
      const response=await fetch(remote.href,{mode:'cors',credentials:'omit',cache:'no-store'});
      if(!response.ok)throw Error(`The server returned ${response.status}.`);
      if(new URL(response.url).protocol!=='https:')throw Error('The download did not stay on HTTPS.');
      const blob=await response.blob();if(blob.size>100*1024*1024)throw Error('Vault files must be 100 MB or smaller.');
      const last=decodeURIComponent(new URL(response.url).pathname.split('/').pop()||'');
      const name=/\.nutron$/i.test(last)?last:'remote-vault.nutron';
      $('urlDialog').close();await openFile(new File([blob],name,{type:'application/vnd.nutron+json'}));
    } catch(error) {
      $('urlError').textContent=error instanceof TypeError?'Could not fetch that URL. Use a direct HTTPS download URL from a host that allows browser access (CORS).':error.message||'Could not download that vault.';
    } finally {button.disabled=false;button.textContent='Open vault';}
  }
  function createVault() {
    const p=prompt('Create a strong vault password (12 or more characters). You’ll need it every time you open the vault.');
    if(!p) return; if(p.length<12){alert('Use at least 12 characters for the vault password.');return;}
    state.entries=[];state.vaultPassword=p;state.fileName='my-nutron-vault.nutron';render();show('app');
  }
  async function unlock(e) {
    e.preventDefault(); const p=$('masterPassword').value;
    try {const bytes=await decryptBytes(state.box,p);const data=JSON.parse(dec.decode(bytes));if(!Array.isArray(data.entries))throw Error();state.entries=data.entries.map(entry=>{if(entry.protected)return entry;const {passcode,recoveryKeys,...clean}=entry;return clean;});state.vaultPassword=p;render();show('app');}
    catch{$('unlockError').textContent='Could not unlock this vault. Check the password and try again.';}
  }
  function saveFile() {
    if(!state.vaultPassword)return;
    sealVault(state.vaultPassword).then(text=>{const blob=new Blob([text],{type:'application/vnd.nutron+json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=state.fileName||'my-nutron-vault.nutron';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}).catch(()=>alert('Could not encrypt this vault for saving.'));
  }
  function lock() { state.entries=[];state.vaultPassword=null;state.box=null;show('welcome');render(); }
  function render() {
    const q=$('search').value.trim().toLowerCase(), items=$('items'); items.replaceChildren();
    const entries=state.entries.filter(x=>(x.title||'').toLowerCase().includes(q)||(x.username||'').toLowerCase().includes(q)||(x.email||'').toLowerCase().includes(q)||(x.accountName||'').toLowerCase().includes(q)||(x.category||x.genre||'').toLowerCase().includes(q)||(x.subcategory||'').toLowerCase().includes(q));
    $('itemCount').textContent=String(state.entries.length);
    if(!entries.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=state.entries.length?'No matches. Try a different search.':'Your vault is ready. Add an item to get started.';items.append(empty);return;}
    for(const entry of entries){const card=document.createElement('article');card.className='card';card.tabIndex=0;card.setAttribute('role','button');
      const top=document.createElement('div');top.className='cardtop';const avatar=document.createElement('div');avatar.className='avatar';const fallback=categoryGlyphs[entry.category||entry.genre]||entry.title?.trim()?.[0]?.toUpperCase()||'•';avatar.textContent=fallback;
      const icon=logoUrl(entry);if(icon){const img=document.createElement('img');img.className='brandicon';img.src=icon;img.alt='';img.onerror=()=>{img.remove();avatar.textContent=fallback;};avatar.replaceChildren(img);}
      const meta=document.createElement('div');meta.style.minWidth='0';const title=document.createElement('div');title.className='cardtitle';const cardTitle=(entry.title||'').trim()||(entry.accountName||'').trim()||(entry.subcategory||'').trim()||(entry.email||'').trim()||(entry.category||entry.genre||'').trim();title.textContent=cardTitle;title.setAttribute('aria-label',cardTitle||'Vault item');const sub=document.createElement('div');sub.className='subtitle';sub.textContent=entry.protected?'🔒 Protected with a second password':([entry.category||entry.genre,entry.subcategory,entry.accountName||entry.email||entry.username].filter(Boolean).join(' · ')||'No account details');meta.append(title,sub);top.append(avatar,meta);card.append(top);
      const bottom=document.createElement('div');bottom.className='cardbottom';
      if(entry.protected) bottom.textContent='Open protected item';
      else {
        const links=[];
        if(entry.url){try{const u=new URL(entry.url);if(u.protocol==='https:'||u.protocol==='http:')links.push({href:u.href,text:'↗ '+u.hostname});}catch{}}
        if(entry.email)links.push({href:'mailto:'+entry.email,text:'✉ '+entry.email});
        if(entry.recoveryEmail)links.push({href:'mailto:'+entry.recoveryEmail,text:'↩ '+entry.recoveryEmail});
        if(entry.phone)links.push({href:'tel:'+entry.phone.replace(/[^+\d*#]/g,''),text:'☎ '+entry.phone});
        if(links.length){links.forEach((item,index)=>{if(index)bottom.append(document.createTextNode('  ·  '));const link=document.createElement('a');link.href=item.href;link.textContent=item.text;link.style.color='inherit';if(item.href.startsWith('http')){link.target='_blank';link.rel='noopener noreferrer';}link.addEventListener('click',e=>e.stopPropagation());bottom.append(link);});}else bottom.textContent='Open item';
      }card.append(bottom);
      card.addEventListener('click',()=>openEntry(entry));card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openEntry(entry);}});items.append(card);
    }
  }
  function logoUrl(entry) {
    const custom=(entry.logoUrl||'').trim();
    if(custom){try{const u=new URL(custom);if(u.protocol==='https:')return u.href;}catch{}}
    let domain='';
    if(entry.url){try{const u=new URL(entry.url);if(u.protocol==='https:'||u.protocol==='http:')domain=u.hostname;}catch{}}
    if(!domain)domain=providerDomains[entry.subcategory]||'';
    return domain?`https://${domain}/favicon.ico`:'';
  }
  function updateSubcategoryOptions() {
    const category=$('category').value.trim().toLowerCase();
    const list=$('subcategoryOptions');list.replaceChildren();
    const key=category==='emails'?'Email':category==='email'?'Email':category==='online accounts'?'Online Accounts':'';
    for(const value of subcategoryOptions[key]||[]){const option=document.createElement('option');option.value=value;list.append(option);}
  }
  function resetForm() { $('itemForm').reset();updateSubcategoryOptions();$('entryId').value='';$('imagePreview').replaceChildren();$('imagePreview').dataset.image='';$('customFields').replaceChildren();$('secondFields').hidden=true;$('secondPassword').required=false;$('deleteItem').hidden=true;$('dialogTitle').textContent='Add an item';$('copyFeedback').textContent='';state.editingProtected=false;state.revealedPassword=false;$('password').type='password';$('togglePassword').textContent='Show password'; }
  function addCustomField(name='',value='') {
    const row=document.createElement('div');row.className='customrow';
    const label=document.createElement('input');label.type='text';label.maxLength=80;label.placeholder='Field name';label.setAttribute('aria-label','Additional field name');label.value=name;
    const val=document.createElement('input');val.type='text';val.maxLength=2000;val.placeholder='Value';val.setAttribute('aria-label','Additional field value');val.value=value;
    const remove=document.createElement('button');remove.type='button';remove.className='iconbutton removefield';remove.textContent='×';remove.setAttribute('aria-label','Remove additional field');remove.addEventListener('click',()=>row.remove());
    row.append(label,val,remove);$('customFields').append(row);
  }
  function newEntry(){resetForm();$('itemDialog').showModal();$('title').focus();}
  function putEntryInForm(entry, payload) {
    $('imagePreview').replaceChildren();$('imagePreview').dataset.image=payload.image||'';
    $('entryId').value=entry.id;$('title').value=payload.title||entry.title||'';$('category').value=payload.category||((payload.genre||entry.genre)==='Emails'?'Email':payload.genre||entry.genre)||'Online Accounts';$('subcategory').value=payload.subcategory||'';updateSubcategoryOptions();$('logoUrl').value=payload.logoUrl||'';$('accountName').value=payload.accountName||'';$('username').value=payload.username||'';$('password').value=payload.password||'';$('email').value=payload.email||'';$('recoveryEmail').value=payload.recoveryEmail||'';$('phone').value=payload.phone||'';$('passkey').value=payload.passkey||'';$('url').value=payload.url||'';$('recoveryCodes').value=payload.recoveryCodes||'';$('notes').value=payload.notes||'';
    for(const field of payload.customFields||[]) addCustomField(field.name||'',field.value||'');
    $('secondLayer').checked=!!entry.protected;$('secondFields').hidden=true;$('secondPassword').required=false;$('dialogTitle').textContent='Edit item';$('deleteItem').hidden=false;
    if(payload.image){const img=document.createElement('img');img.src=payload.image;$('imagePreview').append(img);}
  }
  async function openEntry(entry) {
    if(!entry.protected){putEntryInForm(entry,entry);$('itemDialog').showModal();return;}
    $('protectedTitle').textContent=entry.title||'Protected item';$('protectedPassword').value='';$('protectedError').textContent='';$('protectedDialog').dataset.entryId=entry.id;$('protectedDialog').showModal();$('protectedPassword').focus();
  }
  async function openProtected(e) {
    e.preventDefault();const entry=state.entries.find(x=>x.id===$('protectedDialog').dataset.entryId);if(!entry)return;
    try {const payload=JSON.parse(dec.decode(await decryptBytes(entry.protectedBox,$('protectedPassword').value)));$('protectedPassword').value='';$('protectedDialog').close();putEntryInForm(entry,payload);state.editingProtected=true;$('itemDialog').showModal();}
    catch{$('protectedError').textContent='That password did not unlock this item.';}
  }
  async function submitItem(e) {
    e.preventDefault();const old=state.entries.find(x=>x.id===$('entryId').value),id=old?.id||crypto.randomUUID();
    const file=$('image').files[0];let image=$('imagePreview').dataset.image||'';
    if(file){if(!file.type.startsWith('image/')){alert('Choose an image file.');return;}if(file.size>8*1024*1024){alert('Images must be 8 MB or smaller.');return;}image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file);});}
    const payload={id,title:$('title').value.trim(),category:$('category').value.trim(),subcategory:$('subcategory').value.trim(),logoUrl:$('logoUrl').value.trim(),accountName:$('accountName').value,username:$('username').value,password:$('password').value,email:$('email').value,recoveryEmail:$('recoveryEmail').value,phone:$('phone').value,passkey:$('passkey').value,url:$('url').value,recoveryCodes:$('recoveryCodes').value,notes:$('notes').value,image,customFields:[...$('customFields').querySelectorAll('.customrow')].map(row=>({name:row.children[0].value.trim(),value:row.children[1].value})).filter(field=>field.name||field.value)};
    const protectedItem=$('secondLayer').checked;let entry;
    if(protectedItem){const pw=$('secondPassword').value;
      if(!pw){$('secondFields').hidden=false;$('secondPassword').required=true;$('secondPassword').focus();alert('Enter the second password to encrypt this item.');return;}
      const box=await encryptBytes(enc.encode(JSON.stringify(payload)),pw);entry={id,title:payload.title,protected:true,protectedBox:box};
    } else entry={...payload,protected:false};
    const at=state.entries.findIndex(x=>x.id===id);if(at>=0)state.entries[at]=entry;else state.entries.push(entry);$('imagePreview').dataset.image='';$('itemDialog').close();render();
  }
  $('newVault').addEventListener('click',createVault);$('openVault').addEventListener('click',()=>$('fileInput').click());$('fileInput').addEventListener('change',e=>{if(e.target.files[0])openFile(e.target.files[0]);e.target.value='';});
  $('unlockForm').addEventListener('submit',unlock);$('unlockBack').addEventListener('click',()=>show('welcome'));$('saveVault').addEventListener('click',saveFile);$('lockVault').addEventListener('click',lock);$('search').addEventListener('input',render);$('addItem').addEventListener('click',newEntry);
  $('itemForm').addEventListener('submit',submitItem);$('closeDialog').addEventListener('click',()=>$('itemDialog').close());$('cancelItem').addEventListener('click',()=>$('itemDialog').close());$('deleteItem').addEventListener('click',()=>{const id=$('entryId').value;if(confirm('Delete this item from the vault?')){state.entries=state.entries.filter(x=>x.id!==id);$('imagePreview').dataset.image='';$('itemDialog').close();render();}});
  $('addCustomField').addEventListener('click',()=>addCustomField());
  $('category').addEventListener('input',updateSubcategoryOptions);
  $('cloudSetup').addEventListener('click',()=>$('cloudDialog').showModal());$('closeCloud').addEventListener('click',()=>$('cloudDialog').close());$('doneCloud').addEventListener('click',()=>$('cloudDialog').close());
  $('openVaultUrl').addEventListener('click',()=>$('urlDialog').showModal());$('closeUrl').addEventListener('click',()=>$('urlDialog').close());$('cancelUrl').addEventListener('click',()=>$('urlDialog').close());$('urlForm').addEventListener('submit',fetchVaultByUrl);
  $('secondLayer').addEventListener('change',e=>{$('secondFields').hidden=!e.target.checked;$('secondPassword').required=e.target.checked;});$('image').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>8*1024*1024){alert('Choose an image of 8 MB or smaller.');e.target.value='';return;}const r=new FileReader();r.onload=()=>{const img=document.createElement('img');img.src=r.result;$('imagePreview').replaceChildren(img);$('imagePreview').dataset.image=r.result;};r.readAsDataURL(f);});
  $('togglePassword').addEventListener('click',()=>{$('password').type=$('password').type==='password'?'text':'password';$('togglePassword').textContent=$('password').type==='password'?'Show password':'Hide password';});$('protectedForm').addEventListener('submit',openProtected);$('closeProtected').addEventListener('click',()=>$('protectedDialog').close());
  $('copyPassword').addEventListener('click',async()=>{const value=$('password').value;if(!value){$('copyFeedback').textContent='No password to copy';return;}try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);else throw Error('Clipboard API unavailable');$('copyFeedback').textContent='Copied';}catch{const helper=document.createElement('textarea');helper.value=value;helper.setAttribute('readonly','');helper.style.position='fixed';helper.style.opacity='0';document.body.append(helper);helper.select();const copied=document.execCommand('copy');helper.remove();$('copyFeedback').textContent=copied?'Copied':'Copy unavailable';}setTimeout(()=>$('copyFeedback').textContent='',1800);});
  if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
