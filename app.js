(() => {
  'use strict';
  const ITERATIONS = 310000, FORMAT = 'nutron-v1', OLD_FORMAT = 'stillkey-v1';
  const CLOUD_PROXY_URL = 'https://nutron-vault-relay.petrozoid.workers.dev';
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
  const state = { entries: [], authenticators: [], siteIcons: {}, vaultPassword: null, vaultId: null, fileName: 'my-nutron-vault.nutron', editingProtected: false, revealedPassword: false };
  let authInterval=null, authTickBusy=false;
  let vaultHandle=null, autosaveTimer=null, autosaveQueue=Promise.resolve();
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
  function decodeBase32(secret) {
    const text=String(secret||'').replace(/\s+/g,'').replace(/=+$/,'').toUpperCase();
    if(!text||/[^A-Z2-7]/.test(text))throw Error('Enter a valid Base32 secret.');
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let buffer=0,bits=0;const bytes=[];
    for(const char of text){buffer=(buffer<<5)|alphabet.indexOf(char);bits+=5;if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255);buffer&=(1<<bits)-1;}}
    if(bytes.length<10)throw Error('The secret is too short to create a secure code.');
    return new Uint8Array(bytes);
  }
  function parseOtpAuth(text) {
    const raw=String(text||'').trim();if(!raw.toLowerCase().startsWith('otpauth://'))return {secret:raw};
    let url;try{url=new URL(raw);}catch{throw Error('That otpauth URI is not valid.');}
    if(url.protocol!=='otpauth:'||url.hostname.toLowerCase()!=='totp')throw Error('Only time-based otpauth://totp URIs are supported.');
    const p=url.searchParams,secret=p.get('secret')||'';let label='';try{label=decodeURIComponent(url.pathname.slice(1));}catch{label=url.pathname.slice(1);}
    const colon=label.indexOf(':'),labelIssuer=colon>=0?label.slice(0,colon).trim():'';
    const account=colon>=0?label.slice(colon+1).trim():label.trim();
    const algorithm=(p.get('algorithm')||'SHA1').toUpperCase().replace('-','');
    const digits=Number(p.get('digits')||6),period=Number(p.get('period')||30);
    if(!['SHA1','SHA256','SHA512'].includes(algorithm))throw Error('Use SHA1, SHA256, or SHA512.');
    if(![6,8].includes(digits))throw Error('TOTP codes must use 6 or 8 digits.');
    if(!Number.isInteger(period)||period<10||period>300)throw Error('The TOTP period must be between 10 and 300 seconds.');
    return {secret,account,issuer:p.get('issuer')||labelIssuer,algorithm,digits,period};
  }
  async function totpCode(auth,now=Date.now()) {
    const secret=decodeBase32(auth.secret),period=Number(auth.period)||30,digits=Number(auth.digits)||6;
    const counter=BigInt(Math.floor(now/1000/period)),message=new Uint8Array(8);let value=counter;
    for(let i=7;i>=0;i--){message[i]=Number(value&255n);value>>=8n;}
    const key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:`SHA-${String(auth.algorithm||'SHA1').replace(/^SHA/i,'')}`},false,['sign']);
    const mac=new Uint8Array(await crypto.subtle.sign('HMAC',key,message)),offset=mac[mac.length-1]&15;
    const binary=((mac[offset]&127)<<24)|(mac[offset+1]<<16)|(mac[offset+2]<<8)|mac[offset+3];
    return String(binary%(10**digits)).padStart(digits,'0');
  }
  async function sealVault(password) {
    const box=await encryptBytes(enc.encode(JSON.stringify({entries:state.entries,authenticators:state.authenticators,siteIcons:state.siteIcons})),password);
    return JSON.stringify({format:FORMAT,vaultId:state.vaultId,savedAt:Date.now(),...box},null,2);
  }
  function readFile(file) {
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsText(file);});
  }
  async function openFile(file, handle=null) {
    try { const data=JSON.parse(await readFile(file)); if((data.format!==FORMAT&&data.format!==OLD_FORMAT)||!data.salt||!data.ciphertext) throw Error('This is not a Nutron vault file.');
      vaultHandle=handle; state.fileName=file.name; state.box=data; state.vaultId=data.vaultId||`${data.format}-${data.salt}`; state.entries=[]; state.authenticators=[]; state.siteIcons={}; setWorkspace('vault'); $('unlockHint').textContent=`Unlock ${file.name} with its vault password.`; $('unlockError').textContent=''; $('masterPassword').value=''; show('unlock'); $('masterPassword').focus();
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
      let response=null, name='remote-vault.nutron';
      const endpoints=[new URL('download-vault',location.href).href,new URL('/download-vault',CLOUD_PROXY_URL).href];
      for(const endpoint of endpoints){try{const proxied=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:remote.href}),cache:'no-store'});
          if(proxied.status===404||proxied.status===405)continue;
          response=proxied;if(!response.ok){let detail='Could not download that vault.';try{detail=(await response.json()).error||detail;}catch{}throw Error(detail);}
          const disposition=response.headers.get('content-disposition')||'',match=disposition.match(/filename="?([^";]+)"?/i);if(match)name=match[1];break;
        }catch(error){if(error instanceof TypeError||error.message==='Failed to fetch'||error.message.includes('NetworkError'))continue;throw error;}}
      if(!response){response=await fetch(remote.href,{mode:'cors',credentials:'omit',cache:'no-store'});if(!response.ok)throw Error(`The server returned ${response.status}.`);if(new URL(response.url).protocol!=='https:')throw Error('The download did not stay on HTTPS.');const last=decodeURIComponent(new URL(response.url).pathname.split('/').pop()||'');name=last||name;}
      const blob=await response.blob();if(blob.size>100*1024*1024)throw Error('Vault files must be 100 MB or smaller.');
      name=/\.nutron$/i.test(name)?name:'remote-vault.nutron';
      $('urlDialog').close();await openFile(new File([blob],name,{type:'application/vnd.nutron+json'}));
    } catch(error) {
      $('urlError').textContent=error instanceof TypeError?'Could not fetch that URL. If Nutron is hosted as a static site, use a direct download link that allows browser access (CORS).':error.message||'Could not download that vault.';
    } finally {button.disabled=false;button.textContent='Launch web vault';}
  }
  function createVault() {
    const p=prompt('Create a strong vault password (12 or more characters). You’ll need it every time you open the vault.');
    if(!p) return; if(p.length<12){alert('Use at least 12 characters for the vault password.');return;}
    vaultHandle=null;state.entries=[];state.authenticators=[];state.siteIcons={};state.vaultPassword=p;state.vaultId=crypto.randomUUID();state.fileName='my-nutron-vault.nutron';setWorkspace('vault');render();show('app');setSaveStatus('Choose Save file to create the vault file.');
  }
  async function unlock(e) {
    e.preventDefault(); const p=$('masterPassword').value;
    try {const bytes=await decryptBytes(state.box,p);const data=JSON.parse(dec.decode(bytes));if(!Array.isArray(data.entries))throw Error();
      state.entries=data.entries.map(entry=>{if(entry.protected)return entry;const {passcode,recoveryKeys,...clean}=entry;return clean;});state.authenticators=Array.isArray(data.authenticators)?data.authenticators:[];state.siteIcons={...(data.siteIcons||{})};for(const entry of state.entries){const key=siteIconKey(entry.url);if(key&&entry.logoImage&&!state.siteIcons[key])state.siteIcons[key]=entry.logoImage;}state.vaultPassword=p;setSaveStatus(vaultHandle?'Changes autosave directly to this vault file.':'Not saved to the vault file yet. Choose Save file to keep changes.');setWorkspace('vault');render();show('app');}
    catch{$('unlockError').textContent='Could not unlock this vault. Check the password and try again.';}
  }
  async function saveFile() {
    if(!state.vaultPassword)return;
    try{if(autosaveTimer){clearTimeout(autosaveTimer);autosaveTimer=null;}await autosaveQueue;let text=await sealVault(state.vaultPassword);
      if(vaultHandle){await writeVaultHandle(text);return;}
      if(window.showSaveFilePicker){try{vaultHandle=await window.showSaveFilePicker({suggestedName:state.fileName||'my-nutron-vault.nutron',types:[{description:'Nutron encrypted vault',accept:{'application/vnd.nutron+json':['.nutron']}}]});state.fileName=vaultHandle.name;text=await sealVault(state.vaultPassword);await writeVaultHandle(text);return;}catch(error){if(error.name==='AbortError')return;}}
      const blob=new Blob([text],{type:'application/vnd.nutron+json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=state.fileName||'my-nutron-vault.nutron';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setSaveStatus('Downloaded. Replace your local file or upload this copy to the cloud.');
    }catch(error){setSaveStatus('Save failed. Use Save file to retry.');alert('Could not encrypt or write this vault. Use Save file to retry.');}
  }
  function setSaveStatus(text){const status=$('saveStatus');if(status)status.textContent=text;}
  async function writeVaultHandle(text){const writable=await vaultHandle.createWritable();try{await writable.write(text);await writable.close();setSaveStatus('All changes saved to the vault file.');}catch(error){try{await writable.abort();}catch{}throw error;}}
  function writeCurrentVault(){const vaultId=state.vaultId,handle=vaultHandle,password=state.vaultPassword;if(!vaultId||!handle||!password)return Promise.resolve();autosaveQueue=autosaveQueue.catch(()=>{}).then(async()=>{if(state.vaultId!==vaultId||vaultHandle!==handle||!state.vaultPassword)return;const text=await sealVault(password);if(state.vaultId!==vaultId||vaultHandle!==handle||!state.vaultPassword)return;await writeVaultHandle(text);});return autosaveQueue;}
  function scheduleAutosave(){if(!state.vaultPassword||!state.vaultId)return;clearTimeout(autosaveTimer);if(!vaultHandle){setSaveStatus('Not saved to the vault file yet. Choose Save file to keep changes.');return;}setSaveStatus('Saving to the vault file…');autosaveTimer=setTimeout(()=>{autosaveTimer=null;writeCurrentVault().catch(()=>setSaveStatus('Could not autosave to the vault file. Choose Save file to keep changes.'));},350);}
  async function lock() { stopAuthTicker();if(autosaveTimer){clearTimeout(autosaveTimer);autosaveTimer=null;}if(vaultHandle&&state.vaultPassword){try{await writeCurrentVault();}catch{setSaveStatus('Could not save changes. Keep the vault open and choose Save file.');alert('Nutron could not save the latest changes to the vault file. The vault is still open; choose Save file to retry.');return;}}state.entries=[];state.authenticators=[];state.siteIcons={};state.vaultPassword=null;state.vaultId=null;state.box=null;setWorkspace('vault');show('welcome');render(); }
  function render() {
    const q=$('search').value.trim().toLowerCase(), items=$('items'); items.replaceChildren();
    const displayName=x=>(x.title||'').trim()||(x.accountName||'').trim()||(x.emails||[x.email,x.recoveryEmail].filter(Boolean))[0]||x.siteName||'';
    const entries=state.entries.filter(x=>(x.title||'').toLowerCase().includes(q)||(x.username||'').toLowerCase().includes(q)||(x.emails||[x.email,x.recoveryEmail].filter(Boolean)).some(email=>email.toLowerCase().includes(q))||(x.accountName||'').toLowerCase().includes(q)||(x.siteName||'').toLowerCase().includes(q)).sort((a,b)=>displayName(a).localeCompare(displayName(b),undefined,{sensitivity:'base',numeric:true}));
    $('itemCount').textContent=String(state.entries.length);
    if(!entries.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=state.entries.length?'No matches. Try a different search.':'Your vault is ready. Add an item to get started.';items.append(empty);return;}
    for(const entry of entries){const card=document.createElement('article');card.className='card';card.tabIndex=0;card.setAttribute('role','button');
      const top=document.createElement('div');top.className='cardtop';const avatar=document.createElement('div');avatar.className='avatar';const fallback=categoryGlyphs[entry.category||entry.genre]||entry.title?.trim()?.[0]?.toUpperCase()||'•';avatar.textContent=fallback;
      const icon=logoUrl(entry);if(icon){const img=document.createElement('img');img.className='brandicon';img.src=icon;img.alt='';img.onerror=()=>{img.remove();avatar.textContent=fallback;};avatar.replaceChildren(img);}
      const meta=document.createElement('div');meta.style.minWidth='0';const title=document.createElement('div');title.className='cardtitle';const emails=entry.emails||[entry.email,entry.recoveryEmail].filter(Boolean);const cardTitle=displayName(entry);title.textContent=cardTitle;title.setAttribute('aria-label',cardTitle||'Vault item');const sub=document.createElement('div');sub.className='subtitle';sub.textContent=entry.protected?'🔒 Protected with a second password':([entry.accountName||emails[0]||entry.username,entry.siteName].filter(Boolean).join(' · ')||'No account details');meta.append(title,sub);top.append(avatar,meta);card.append(top);
      const bottom=document.createElement('div');bottom.className='cardbottom';
      if(entry.protected) bottom.textContent='Open protected item';
      else {
        const links=[];
        if(entry.url){try{const u=new URL(entry.url);if(u.protocol==='https:'||u.protocol==='http:')links.push({href:u.href,text:'↗ '+u.hostname});}catch{}}
        for(const email of emails)if(email)links.push({href:'mailto:'+email,text:'✉ '+email});
        if(entry.phone)links.push({href:'tel:'+entry.phone.replace(/[^+\d*#]/g,''),text:'☎ '+entry.phone});
        if(links.length){links.forEach((item,index)=>{if(index)bottom.append(document.createTextNode('  ·  '));const link=document.createElement('a');link.href=item.href;link.textContent=item.text;link.style.color='inherit';if(item.href.startsWith('http')){link.target='_blank';link.rel='noopener noreferrer';}link.addEventListener('click',e=>e.stopPropagation());bottom.append(link);});}else bottom.textContent='Open item';
      }card.append(bottom);
      card.addEventListener('click',()=>openEntry(entry));card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openEntry(entry);}});items.append(card);
    }
  }
  function setWorkspace(view) {
    const showAuth=view==='auth';
    $('vaultWorkspace').hidden=showAuth;$('authWorkspace').hidden=!showAuth;
    $('workspaceTitle').textContent=showAuth?'Authenticator':'Vault';$('itemCount').hidden=showAuth;
    $('openAuthenticator').textContent=showAuth?'Back to vault':'Authenticator';
    if(showAuth){renderAuthenticators();startAuthTicker();}else stopAuthTicker();
  }
  function renderAuthenticators() {
    const list=$('authItems'),query=$('authSearch').value.trim().toLowerCase();list.replaceChildren();
    if(!state.authenticators.length){const empty=document.createElement('div');empty.className='authempty';empty.textContent='No authenticator accounts yet. Add one by scanning a QR code, choosing an image, or entering its details.';list.append(empty);return;}
    const matches=state.authenticators.filter(auth=>!query||[auth.account,auth.issuer].some(value=>(value||'').toLowerCase().includes(query))).sort((a,b)=>(a.issuer||a.account||'Authenticator').trim().localeCompare((b.issuer||b.account||'Authenticator').trim(),undefined,{sensitivity:'base',numeric:true})||(a.account||'').trim().localeCompare((b.account||'').trim(),undefined,{sensitivity:'base',numeric:true}));
    if(!matches.length){const empty=document.createElement('div');empty.className='authempty';empty.textContent='No matching authenticator accounts. Try another account name or issuer.';list.append(empty);return;}
    for(const auth of matches){
      const card=document.createElement('article');card.className='authcard';card.dataset.authId=auth.id;
      const head=document.createElement('div');head.className='authcardhead';const identity=document.createElement('div');identity.className='authidentity';const logo=document.createElement('div');logo.className='authlogo';logo.textContent=(auth.issuer||auth.account||'A').trim().slice(0,1).toUpperCase();if(auth.iconUrl){const img=document.createElement('img');img.src=auth.iconUrl;img.alt='';img.onerror=()=>img.remove();logo.replaceChildren(img);}const names=document.createElement('div');names.style.minWidth='0';const account=document.createElement('div');account.className='authaccount';account.textContent=auth.account||'Authenticator';const issuer=document.createElement('div');issuer.className='authissuer';issuer.textContent=auth.issuer||'';names.append(account,issuer);identity.append(logo,names);head.append(identity);card.append(head);
      const code=document.createElement('div');code.className='authcode';code.textContent='······';const timer=document.createElement('div');timer.className='authtimer';timer.textContent='Loading code…';card.append(code,timer);
      const actions=document.createElement('div');actions.className='authactions';const copy=document.createElement('button');copy.type='button';copy.className='secondary';copy.textContent='Copy code';copy.addEventListener('click',async()=>{try{const current=await totpCode(auth);await copyToClipboard(current);copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy code',1300);}catch(error){alert(error.message||'Could not copy the code.');}});
      const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='Edit';edit.addEventListener('click',()=>openAuthenticatorForm(auth));
      const remove=document.createElement('button');remove.type='button';remove.className='quiet';remove.textContent='Delete';remove.addEventListener('click',()=>{if(confirm(`Delete ${auth.account||'this authenticator'}?`)){state.authenticators=state.authenticators.filter(x=>x.id!==auth.id);renderAuthenticators();scheduleAutosave();}});
      actions.append(copy,edit,remove);card.append(actions);list.append(card);
    }
  }
  async function refreshAuthCodes() {
    if(authTickBusy||$('authWorkspace').hidden)return;authTickBusy=true;
    try {const now=Date.now();for(const card of $('authItems').querySelectorAll('.authcard')){const auth=state.authenticators.find(x=>x.id===card.dataset.authId);if(!auth)continue;const period=Number(auth.period)||30;const seconds=Math.floor(now/1000);const remaining=period-(seconds%period);card.querySelector('.authcode').textContent=await totpCode(auth,now);card.querySelector('.authtimer').textContent=`Refreshes in ${remaining}s`;}}
    catch(error){for(const timer of $('authItems').querySelectorAll('.authtimer'))timer.textContent=error.message||'Could not generate code.';}
    finally{authTickBusy=false;}
  }
  function startAuthTicker(){stopAuthTicker();refreshAuthCodes();authInterval=setInterval(refreshAuthCodes,1000);}
  function stopAuthTicker(){if(authInterval){clearInterval(authInterval);authInterval=null;}}
  async function copyToClipboard(text) {
    try {if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return;}}catch{}
    const helper=document.createElement('textarea');helper.value=text;helper.setAttribute('readonly','');helper.style.position='fixed';helper.style.opacity='0';document.body.append(helper);helper.select();const copied=document.execCommand('copy');helper.remove();if(!copied)throw Error('Clipboard access is unavailable in this browser.');
  }
  function openAuthenticatorForm(auth=null,preload={}) {
    $('authenticatorForm').reset();$('authId').value=auth?.id||'';$('authDialogTitle').textContent=auth?'Edit authenticator':'Add authenticator';$('deleteAuthenticator').hidden=!auth;$('authError').textContent='';
    $('authAccount').value=auth?.account||preload.account||'';$('authIssuer').value=auth?.issuer||preload.issuer||'';$('authSecret').value=auth?.secret||preload.secret||'';
    $('authAlgorithm').value=auth?.algorithm||preload.algorithm||'SHA1';$('authDigits').value=String(auth?.digits||preload.digits||6);$('authPeriod').value=String(auth?.period||preload.period||30);$('authSecret').type='password';$('toggleAuthSecret').textContent='Show secret';$('authenticatorDialog').showModal();
  }
  function authenticatorIconUrl(issuer) {
    const name=String(issuer||'').trim();if(!name)return '';
    const known=Object.keys(providerDomains).find(key=>key.toLowerCase()===name.toLowerCase());
    const domain=known?providerDomains[known]:(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(name)?name:'');
    return domain?`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`:'';
  }
  async function saveAuthenticator(event) {
    event.preventDefault();
    try {
      const source=$('authSecret').value.trim(),parsed=parseOtpAuth(source),secret=String(parsed.secret||'').replace(/[\s=]/g,'').toUpperCase();
      const account=$('authAccount').value.trim()||parsed.account||'';if(!account)throw Error('Enter an account label or use an otpauth URI with an account name.');
      const issuer=$('authIssuer').value.trim()||parsed.issuer||'';const auth={id:$('authId').value||crypto.randomUUID(),account,issuer,iconUrl:authenticatorIconUrl(issuer),secret,algorithm:parsed.algorithm||$('authAlgorithm').value,digits:parsed.digits||Number($('authDigits').value),period:parsed.period||Number($('authPeriod').value)};
      if(!Number.isInteger(auth.period)||auth.period<10||auth.period>300)throw Error('Set a refresh interval from 10 to 300 seconds.');
      await totpCode(auth);const index=state.authenticators.findIndex(x=>x.id===auth.id);if(index>=0)state.authenticators[index]=auth;else state.authenticators.push(auth);
      $('authenticatorDialog').close();if(!$('authWorkspace').hidden)renderAuthenticators();scheduleAutosave();
    } catch(error){$('authError').textContent=error.message||'Could not save this authenticator.';}
  }
  async function makeQrDetector() {
    if('BarcodeDetector' in window){try{const formats=await BarcodeDetector.getSupportedFormats();if(formats.includes('qr_code'))return new BarcodeDetector({formats:['qr_code']});}catch{}}
    if(typeof window.jsQR!=='function')throw Error('The QR decoder did not load. Refresh Nutron and try again.');
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context)throw Error('QR scanning is not available in this browser.');
    return {detect:async source=>{const sourceWidth=source.videoWidth||source.naturalWidth||source.width,sourceHeight=source.videoHeight||source.naturalHeight||source.height;if(!sourceWidth||!sourceHeight)return[];
      const scale=Math.min(1,768/Math.max(sourceWidth,sourceHeight));canvas.width=Math.max(1,Math.floor(sourceWidth*scale));canvas.height=Math.max(1,Math.floor(sourceHeight*scale));context.drawImage(source,0,0,canvas.width,canvas.height);
      const pixels=context.getImageData(0,0,canvas.width,canvas.height),result=window.jsQR(pixels.data,canvas.width,canvas.height,{inversionAttempts:'attemptBoth'});return result?[{rawValue:result.data}]:[];}};
  }
  async function openAuthFromQr(raw) {const parsed=parseOtpAuth(raw);if(!parsed.secret)throw Error('The QR code does not contain a TOTP secret.');decodeBase32(parsed.secret);openAuthenticatorForm(null,parsed);}
  async function importAuthImage(file) {
    if(!file)return;
    $('authMethodError').textContent='';
    try {const detector=await makeQrDetector(),bitmap=await createImageBitmap(file);let results;try{results=await detector.detect(bitmap);}finally{bitmap.close();}if(!results.length)throw Error('No QR code was found in that image.');$('authMethodDialog').close();await openAuthFromQr(results[0].rawValue);}
    catch(error){$('authMethodError').textContent=error.message||'Could not read the QR image.';$('authMethodDialog').showModal();}
  }
  let qrStream=null,qrLoop=null,qrScanning=false;
  function stopQrCamera(){qrScanning=false;if(qrLoop){clearTimeout(qrLoop);qrLoop=null;}if(qrStream){for(const track of qrStream.getTracks())track.stop();qrStream=null;}const video=$('qrVideo');if(video)video.srcObject=null;}
  async function startQrCamera() {
    $('qrError').textContent='';
    try {const detector=await makeQrDetector();if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera access is not available in this browser. Use manual entry or import an image.');qrStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});const video=$('qrVideo');video.srcObject=qrStream;await video.play();qrScanning=true;
      const scan=async()=>{if(!qrScanning)return;try{const found=await detector.detect(video);if(found.length){const raw=found[0].rawValue;stopQrCamera();$('qrScanDialog').close();try{await openAuthFromQr(raw);}catch(error){$('qrError').textContent=error.message||'That QR code is not supported.';$('qrScanDialog').showModal();}return;}}catch{}qrLoop=setTimeout(scan,300);};scan();
    } catch(error){stopQrCamera();$('qrError').textContent=error.message||'Could not start the camera. Check browser camera permission.';}
  }
  function logoUrl(entry) {
    if(!entry.noSiteIcon&&typeof entry.logoImage==='string'&&entry.logoImage.startsWith('data:image/'))return entry.logoImage;
    const key=siteIconKey(entry.url)||entry.siteKey||'';if(!entry.noSiteIcon&&key&&state.siteIcons[key])return state.siteIcons[key];
    const custom=(entry.logoUrl||'').trim();
    if(custom){try{const u=new URL(custom);if(u.protocol==='https:')return u.href;}catch{}}
    let domain='';
    if(entry.url){try{const u=new URL(entry.url);if(u.protocol==='https:'||u.protocol==='http:')domain=u.hostname;}catch{}}
    if(!domain)domain=providerDomains[entry.subcategory]||'';
    return domain?`https://${domain}/favicon.ico`:'';
  }
  function siteIconKey(value) {
    try {const host=new URL(value).hostname.toLowerCase().replace(/^www\./,'');if(['gmail.com','googlemail.com','mail.google.com','accounts.google.com'].includes(host))return 'gmail.com';return host;}catch{return '';}
  }
  function updateSubcategoryOptions() {
    const category=$('category').value.trim().toLowerCase();
    const list=$('subcategoryOptions');list.replaceChildren();
    const key=category==='emails'?'Email':category==='email'?'Email':category==='online accounts'?'Online Accounts':'';
    for(const value of subcategoryOptions[key]||[]){const option=document.createElement('option');option.value=value;list.append(option);}
  }
  function resetForm() { $('itemForm').reset();$('entryId').value='';$('emailFields').replaceChildren();addEmail();$('imagePreview').replaceChildren();$('imagePreview').dataset.image='';$('logoImagePreview').replaceChildren();$('logoImagePreview').dataset.image='';$('logoImagePreview').dataset.noSiteIcon='false';$('recoveryFields').replaceChildren();addRecoveryInfo();$('customFields').replaceChildren();$('secondFields').hidden=true;$('secondPassword').required=false;$('accountPassword2Fields').hidden=true;$('accountPassword2').type='password';$('toggleAccountPassword2').textContent='＋ Add another password';$('toggleAccountPassword2Visibility').textContent='Show password';$('accountPassword2Feedback').textContent='';$('deleteItem').hidden=true;$('dialogTitle').textContent='Add an item';$('copyFeedback').textContent='';state.editingProtected=false;state.revealedPassword=false;$('password').type='password';$('togglePassword').textContent='Show password'; }
  function normalizeRecoveryType(type){return ({'Recovery code':'Recovery Codes','Backup code':'Backup Codes','Backup key':'Backup Keys'})[type]||type||'Recovery Codes';}
  function addRecoveryInfo(type='Recovery Codes',value='') {
    const row=document.createElement('div');row.className='recoveryrow';
    const typeField=document.createElement('div');const typeLabel=document.createElement('label');typeLabel.textContent='Recovery information type';const select=document.createElement('select');select.setAttribute('aria-label','Recovery information type');for(const optionText of ['Recovery Codes','Recovery key','Passphrase','Backup Codes','Backup Keys']){const option=document.createElement('option');option.textContent=optionText;select.append(option);}select.value=normalizeRecoveryType(type);typeField.append(typeLabel,select);
    const valueField=document.createElement('div');const valueLabel=document.createElement('label');valueLabel.textContent='Recovery information';const input=document.createElement('textarea');input.rows=2;input.autocomplete='off';input.setAttribute('aria-label','Recovery information');input.value=value;valueField.append(valueLabel,input);
    const remove=document.createElement('button');remove.type='button';remove.className='iconbutton removefield';remove.textContent='×';remove.setAttribute('aria-label','Remove recovery information pair');remove.addEventListener('click',()=>row.remove());row.append(typeField,valueField,remove);$('recoveryFields').append(row);
  }
  function addCustomField(name='',value='') {
    const row=document.createElement('div');row.className='customrow';
    const label=document.createElement('input');label.type='text';label.maxLength=80;label.placeholder='Field name';label.setAttribute('aria-label','Additional field name');label.value=name;
    const val=document.createElement('input');val.type='text';val.maxLength=2000;val.placeholder='Value';val.setAttribute('aria-label','Additional field value');val.value=value;
    const remove=document.createElement('button');remove.type='button';remove.className='iconbutton removefield';remove.textContent='×';remove.setAttribute('aria-label','Remove additional field');remove.addEventListener('click',()=>row.remove());
    row.append(label,val,remove);$('customFields').append(row);
  }
  function addEmail(value='') {
    const row=document.createElement('div');row.className='emailrow';const input=document.createElement('input');input.type='email';input.autocomplete='off';input.placeholder='name@example.com';input.value=value;input.setAttribute('aria-label','Email address');const remove=document.createElement('button');remove.type='button';remove.className='iconbutton removefield';remove.textContent='×';remove.setAttribute('aria-label','Remove email');remove.addEventListener('click',()=>row.remove());row.append(input,remove);$('emailFields').append(row);
  }
  function newEntry(){resetForm();$('itemDialog').showModal();$('title').focus();}
  function putEntryInForm(entry, payload) {
    $('recoveryFields').replaceChildren();$('customFields').replaceChildren();
    $('imagePreview').replaceChildren();$('imagePreview').dataset.image=payload.image||'';
    $('logoImagePreview').replaceChildren();$('logoImagePreview').dataset.noSiteIcon=String(!!(payload.noSiteIcon||entry.noSiteIcon));const key=siteIconKey(payload.url||entry.url)||entry.siteKey||'';$('logoImagePreview').dataset.image=payload.logoImage||entry.logoImage||(!entry.noSiteIcon?state.siteIcons[key]:'')||'';if($('logoImagePreview').dataset.image){const img=document.createElement('img');img.src=$('logoImagePreview').dataset.image;img.alt='Custom site icon preview';$('logoImagePreview').append(img);}
    $('entryId').value=entry.id;$('title').value=payload.title||entry.title||'';$('accountName').value=payload.accountName||'';$('username').value=payload.username||'';$('password').value=payload.password||'';$('accountPassword2').value=payload.additionalPassword||'';$('accountPassword2Fields').hidden=!payload.additionalPassword;$('toggleAccountPassword2').textContent=payload.additionalPassword?'− Remove another password':'＋ Add another password';$('emailFields').replaceChildren();for(const email of payload.emails||[payload.email,payload.recoveryEmail].filter(Boolean))addEmail(email);if(!$('emailFields').children.length)addEmail();$('phone').value=payload.phone||'';$('url').value=payload.url||'';$('notes').value=payload.notes||'';
    const recoveryInformation=Array.isArray(payload.recoveryInformation)?payload.recoveryInformation:[{type:payload.recoveryType||'Recovery Codes',value:payload.recoveryValue||payload.recoveryCodes||''}];for(const pair of recoveryInformation){if(pair&&typeof pair==='object')addRecoveryInfo(pair.type||pair.recoveryType||'Recovery Codes',pair.value||pair.recoveryValue||'');}if(!$('recoveryFields').children.length)addRecoveryInfo();
    for(const field of Array.isArray(payload.customFields)?payload.customFields:[]) addCustomField(field.name||'',field.value||'');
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
    let accountUrl;try{accountUrl=new URL($('url').value.trim());if(!['http:','https:'].includes(accountUrl.protocol))throw Error();}catch{$('url').setCustomValidity('Enter a valid website URL beginning with http:// or https://.');$('url').reportValidity();$('url').setCustomValidity('');return;}
    const siteName=accountUrl.hostname.replace(/^www\./,'');let savedLogo=logoUrl({url:accountUrl.href});
    try {const response=await fetch(`https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(accountUrl.href)}&sz=128`);if(response.ok){const blob=await response.blob();savedLogo=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>resolve(savedLogo);reader.readAsDataURL(blob);});}}catch{}
    const file=$('image').files[0];let image=$('imagePreview').dataset.image||'';
    if(file){if(!file.type.startsWith('image/')){alert('Choose an image file.');return;}if(file.size>8*1024*1024){alert('Images must be 8 MB or smaller.');return;}image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file);});}
    const siteKey=siteIconKey(accountUrl.href),noSiteIcon=$('logoImagePreview').dataset.noSiteIcon==='true';const logoImage=noSiteIcon?'':($('logoImagePreview').dataset.image||state.siteIcons[siteKey]||'');if(logoImage)state.siteIcons[siteKey]=logoImage;
    const recoveryInformation=[...$('recoveryFields').querySelectorAll('.recoveryrow')].map(row=>({type:row.querySelector('select').value,value:row.querySelector('textarea').value})).filter(pair=>pair.value.trim());const firstRecovery=recoveryInformation[0]||{type:'Recovery Codes',value:''};
    const payload={id,title:$('title').value.trim()||siteName,siteName,siteKey,logoUrl:savedLogo,logoImage,noSiteIcon,accountName:$('accountName').value,username:$('username').value,password:$('password').value,additionalPassword:$('accountPassword2Fields').hidden?'':$('accountPassword2').value,emails:[...$('emailFields').querySelectorAll('input')].map(input=>input.value.trim()).filter(Boolean),phone:$('phone').value,recoveryInformation,recoveryType:firstRecovery.type,recoveryValue:firstRecovery.value,url:accountUrl.href,notes:$('notes').value,image,customFields:[...$('customFields').querySelectorAll('.customrow')].map(row=>({name:row.children[0].value.trim(),value:row.children[1].value})).filter(field=>field.name||field.value)};
    const protectedItem=$('secondLayer').checked;let entry;
    if(protectedItem){const pw=$('secondPassword').value;
      if(!pw){$('secondFields').hidden=false;$('secondPassword').required=true;$('secondPassword').focus();alert('Enter the second password to encrypt this item.');return;}
      const box=await encryptBytes(enc.encode(JSON.stringify(payload)),pw);entry={id,title:payload.title,siteKey:payload.siteKey,logoImage:payload.logoImage,noSiteIcon:payload.noSiteIcon,protected:true,protectedBox:box};
    } else entry={...payload,protected:false};
    const at=state.entries.findIndex(x=>x.id===id);if(at>=0)state.entries[at]=entry;else state.entries.push(entry);$('imagePreview').dataset.image='';$('itemDialog').close();render();scheduleAutosave();
  }
  $('newVault').addEventListener('click',createVault);$('openVault').addEventListener('click',async()=>{if(window.showOpenFilePicker){try{const [handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'Nutron encrypted vault',accept:{'application/vnd.nutron+json':['.nutron','.stillkey','.json']}}]});await openFile(await handle.getFile(),handle);return;}catch(error){if(error.name==='AbortError')return;}}$('fileInput').click();});$('fileInput').addEventListener('change',e=>{if(e.target.files[0])openFile(e.target.files[0]);e.target.value='';});
  $('unlockForm').addEventListener('submit',unlock);$('unlockBack').addEventListener('click',()=>show('welcome'));$('saveVault').addEventListener('click',saveFile);$('lockVault').addEventListener('click',lock);$('search').addEventListener('input',render);$('addItem').addEventListener('click',newEntry);
  $('itemForm').addEventListener('submit',submitItem);$('closeDialog').addEventListener('click',()=>$('itemDialog').close());$('cancelItem').addEventListener('click',()=>$('itemDialog').close());$('deleteItem').addEventListener('click',()=>{const id=$('entryId').value;if(confirm('Delete this item from the vault?')){state.entries=state.entries.filter(x=>x.id!==id);$('imagePreview').dataset.image='';$('itemDialog').close();render();scheduleAutosave();}});
  $('addCustomField').addEventListener('click',()=>addCustomField());
  $('addRecoveryInfo').addEventListener('click',()=>addRecoveryInfo());
  $('addEmail').addEventListener('click',()=>addEmail());
  $('openAuthenticator').addEventListener('click',()=>setWorkspace($('authWorkspace').hidden?'auth':'vault'));
  $('authSearch').addEventListener('input',renderAuthenticators);
  $('addAuthenticator').addEventListener('click',()=>{$('authMethodError').textContent='';$('authMethodDialog').showModal();});
  $('methodManual').addEventListener('click',()=>{$('authMethodDialog').close();openAuthenticatorForm();});
  $('methodGallery').addEventListener('click',()=>{$('authMethodDialog').close();$('authImageInput').click();});
  $('authImageInput').addEventListener('change',event=>{const file=event.target.files?.[0];event.target.value='';importAuthImage(file);});
  $('methodScan').addEventListener('click',()=>{$('authMethodDialog').close();$('qrError').textContent='';$('qrScanDialog').showModal();});
  $('closeAuthMethod').addEventListener('click',()=>$('authMethodDialog').close());
  $('authenticatorForm').addEventListener('submit',saveAuthenticator);$('closeAuthenticator').addEventListener('click',()=>$('authenticatorDialog').close());$('cancelAuthenticator').addEventListener('click',()=>$('authenticatorDialog').close());
  $('deleteAuthenticator').addEventListener('click',()=>{const id=$('authId').value;if(confirm('Delete this authenticator account?')){state.authenticators=state.authenticators.filter(x=>x.id!==id);$('authenticatorDialog').close();renderAuthenticators();scheduleAutosave();}});
  $('toggleAuthSecret').addEventListener('click',()=>{$('authSecret').type=$('authSecret').type==='password'?'text':'password';$('toggleAuthSecret').textContent=$('authSecret').type==='password'?'Show secret':'Hide secret';});
  $('startQrScan').addEventListener('click',startQrCamera);$('stopQrScan').addEventListener('click',stopQrCamera);$('closeQrScan').addEventListener('click',()=>{stopQrCamera();$('qrScanDialog').close();});$('qrScanDialog').addEventListener('close',stopQrCamera);
  $('readMe').addEventListener('click',()=>$('readMeDialog').showModal());$('closeReadMe').addEventListener('click',()=>$('readMeDialog').close());$('doneReadMe').addEventListener('click',()=>$('readMeDialog').close());
  $('openVaultUrl').addEventListener('click',()=>$('urlDialog').showModal());$('closeUrl').addEventListener('click',()=>$('urlDialog').close());$('cancelUrl').addEventListener('click',()=>$('urlDialog').close());$('urlForm').addEventListener('submit',fetchVaultByUrl);
  $('secondLayer').addEventListener('change',e=>{$('secondFields').hidden=!e.target.checked;$('secondPassword').required=e.target.checked;});$('image').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.size>8*1024*1024){alert('Choose an image of 8 MB or smaller.');e.target.value='';return;}const r=new FileReader();r.onload=()=>{const img=document.createElement('img');img.src=r.result;$('imagePreview').replaceChildren(img);$('imagePreview').dataset.image=r.result;};r.readAsDataURL(f);});
  $('logoImage').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;if(!f.type.startsWith('image/')||f.type==='image/svg+xml'||f.size>4*1024*1024){alert('Choose a PNG, JPEG, GIF, WebP, or icon image up to 4 MB.');e.target.value='';return;}const r=new FileReader();r.onload=()=>{const img=document.createElement('img');img.src=r.result;img.alt='Custom site icon preview';$('logoImagePreview').replaceChildren(img);$('logoImagePreview').dataset.image=r.result;$('logoImagePreview').dataset.noSiteIcon='false';};r.readAsDataURL(f);});$('clearLogoImage').addEventListener('click',()=>{$('logoImage').value='';$('logoImagePreview').replaceChildren();$('logoImagePreview').dataset.image='';$('logoImagePreview').dataset.noSiteIcon='true';});
  $('togglePassword').addEventListener('click',()=>{$('password').type=$('password').type==='password'?'text':'password';$('togglePassword').textContent=$('password').type==='password'?'Show password':'Hide password';});$('protectedForm').addEventListener('submit',openProtected);$('closeProtected').addEventListener('click',()=>$('protectedDialog').close());
  $('toggleAccountPassword2').addEventListener('click',()=>{const fields=$('accountPassword2Fields'),removing=!fields.hidden;fields.hidden=removing;if(removing){$('accountPassword2').value='';$('accountPassword2').type='password';$('toggleAccountPassword2Visibility').textContent='Show password';$('accountPassword2Feedback').textContent='';}$('toggleAccountPassword2').textContent=removing?'＋ Add another password':'− Remove another password';});
  $('toggleAccountPassword2Visibility').addEventListener('click',()=>{$('accountPassword2').type=$('accountPassword2').type==='password'?'text':'password';$('toggleAccountPassword2Visibility').textContent=$('accountPassword2').type==='password'?'Show password':'Hide password';});
  $('copyAccountPassword2').addEventListener('click',async()=>{const value=$('accountPassword2').value;if(!value){$('accountPassword2Feedback').textContent='No password to copy';return;}try{await copyToClipboard(value);$('accountPassword2Feedback').textContent='Copied';}catch{$('accountPassword2Feedback').textContent='Copy unavailable';}setTimeout(()=>$('accountPassword2Feedback').textContent='',1800);});
  $('copyPassword').addEventListener('click',async()=>{const value=$('password').value;if(!value){$('copyFeedback').textContent='No password to copy';return;}try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);else throw Error('Clipboard API unavailable');$('copyFeedback').textContent='Copied';}catch{const helper=document.createElement('textarea');helper.value=value;helper.setAttribute('readonly','');helper.style.position='fixed';helper.style.opacity='0';document.body.append(helper);helper.select();const copied=document.execCommand('copy');helper.remove();$('copyFeedback').textContent=copied?'Copied':'Copy unavailable';}setTimeout(()=>$('copyFeedback').textContent='',1800);});
  if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
