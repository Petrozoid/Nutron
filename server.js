'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const port = Number(process.env.PORT) || 8765;
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8'};
const allowedHosts = ['google.com','googleusercontent.com','googleapis.com','box.com','boxcloud.com','box.net','boxcdn.net','mediafire.com','mediafireusercontent.com','mfi.re'];
const allowedHost = host => allowedHosts.some(domain => host===domain || host.endsWith('.'+domain));
function sendError(res,status,message){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify({error:message}));}
function getName(url){const value=decodeURIComponent(url.pathname.split('/').pop()||'');return value&&!/[<>:"/\\|?*\x00-\x1f]/.test(value)?value:'remote-vault.nutron';}
function mediafireDownload(html,base){
  const anchors=html.match(/<a\b[^>]*>/gi)||[];
  for(const tag of anchors){if(!/downloadbutton|download/i.test(tag))continue;const match=tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i);if(!match)continue;
    try{const url=new URL(match[2].replace(/&amp;/g,'&'),base);if(url.protocol==='https:'&&allowedHost(url.hostname))return url;}catch{}
  }
  return null;
}
async function fetchCloudFile(input){
  let url=new URL(input);if(url.protocol!=='https:'||!allowedHost(url.hostname))throw Error('Use a public HTTPS share or download link from Google Drive, Box, or MediaFire.');
  if(url.hostname==='drive.google.com'){
    const id=url.pathname.match(/^\/file\/d\/([^/]+)/)?.[1]||url.searchParams.get('id');
    if(id){url=new URL('https://drive.google.com/uc');url.searchParams.set('export','download');url.searchParams.set('id',id);}
  }
  if(url.hostname.endsWith('box.com')&&/^\/s\//.test(url.pathname))url.searchParams.set('download','1');
  for(let attempt=0;attempt<6;attempt++){
    if(url.protocol!=='https:'||!allowedHost(url.hostname))throw Error('The download redirected to an unsupported host.');
    const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(45000),headers:{'User-Agent':'Nutron local vault downloader'}});
    if(response.status>=300&&response.status<400){const next=response.headers.get('location');if(!next)throw Error('The file host returned an invalid redirect.');url=new URL(next,url);continue;}
    if(!response.ok)throw Error(`The file host returned ${response.status}. Check that the share is public and the link is valid.`);
    const type=(response.headers.get('content-type')||'').toLowerCase();
    if(type.includes('text/html')){
      const html=await response.text();if(html.length>5*1024*1024)throw Error('The file host returned an oversized preview page.');
      const next=mediafireDownload(html,url.href);if(next){url=next;continue;}
      throw Error('This link opened a preview page instead of the vault file. Create a public download link, or download the file and use Launch local vault.');
    }
    const declared=Number(response.headers.get('content-length')||0);if(declared>100*1024*1024)throw Error('Vault files must be 100 MB or smaller.');
    const reader=response.body?.getReader();if(!reader)throw Error('The file host returned an empty response.');
    const chunks=[];let total=0;while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>100*1024*1024){await reader.cancel();throw Error('Vault files must be 100 MB or smaller.');}chunks.push(Buffer.from(value));}
    return {data:Buffer.concat(chunks,total),name:getName(url)};
  }
  throw Error('The file host redirected too many times.');
}
http.createServer(async(req,res)=>{
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname); } catch { res.writeHead(400).end('Bad request'); return; }
  if(pathname==='/download-vault'&&req.method==='POST'){
    try{
      let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16000){sendError(res,413,'The link is too long.');return;}}
      const body=JSON.parse(raw);if(typeof body.url!=='string')throw Error('Enter a valid share or download URL.');
      const file=await fetchCloudFile(body.url);res.writeHead(200,{'Content-Type':'application/vnd.nutron+json','Content-Length':file.data.length,'Content-Disposition':`attachment; filename="${file.name.replace(/["\\\r\n]/g,'_')}"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(file.data);
    }catch(error){sendError(res,400,error.message||'Could not download that vault.');}
    return;
  }
  if(pathname==='/download-vault'){sendError(res,405,'Use POST to download a vault.');return;}
  if(pathname==='/') pathname='/index.html';
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end('Forbidden');return;}
  fs.readFile(file,(error,data)=>{
    if(error){res.writeHead(error.code==='ENOENT'?404:500).end('Not found');return;}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"}).end(data);
  });
}).listen(port,'127.0.0.1',()=>console.log(`Nutron is running at http://127.0.0.1:${port} (close this window to stop).`));
