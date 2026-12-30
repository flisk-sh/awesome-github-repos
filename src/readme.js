// Runs in the visitor's browser (docs/adr/0011): asks GitHub for the repo's README as HTML and shows it. Nothing is stored
// on our side. A README is a stranger's text, so it goes into a frame that cannot run scripts or send forms
// (sandbox without allow-scripts) and may load only pictures and video (its own CSP), on top of GitHub's own cleaning.
// gel:no-site-chrome the HTML here is the inside of that frame, not a page of the site
const FRAME_CSS = `html,body{margin:0;padding:0;background:#07090C;color:#D5D8DD;font:14px/1.65 system-ui,-apple-system,Segoe UI,sans-serif;overflow-wrap:break-word;overflow-y:hidden}body{display:flow-root}a{color:#7EB6FF}img,video{max-width:100%;height:auto}h1,h2{border-bottom:1px solid #1E2229;padding-bottom:6px;line-height:1.3}pre{overflow:auto;padding:12px;border:1px solid #1E2229;border-radius:8px;background:#07090C}code{font-family:ui-monospace,Menlo,monospace;font-size:12.5px}table{display:block;overflow:auto;border-collapse:collapse}td,th{border:1px solid #2A2F38;padding:6px 10px}blockquote{margin:0;padding-left:14px;border-left:3px solid #2A2F38;color:#9AA0AA}.anchor,svg.octicon{display:none}`;

export const README_JS = `(function(){var card=document.getElementById('readme');if(!card)return;var R=card.getAttribute('data-repo'),body=card.querySelector('.rb'),more=card.querySelector('.rm'),G='https://github.com/'+R;
function say(t){body.textContent=t+' ';var a=document.createElement('a');a.href=G+'#readme';a.rel='nofollow noopener';a.textContent='Read it on GitHub';a.style.textDecoration='underline';body.appendChild(a)}
function full(u,base){if(!u||/^[a-z][a-z0-9+.-]*:|^\\/\\//i.test(u))return u;try{return new URL(u.replace(/^\\//,''),base).href}catch(e){return u}}
function clean(html){var d=new DOMParser().parseFromString(html,'text/html'),at=d.querySelector('[data-path]'),dir=((at&&at.getAttribute('data-path'))||'').replace(/[^\\/]*$/,'');
function rel(u,kind){return full(u,G+'/'+kind+'/HEAD/'+(u&&u.charAt(0)==='/'?'':dir))}d.querySelectorAll('script,style,link,meta,base,iframe,frame,object,embed,form').forEach(function(e){e.remove()});
d.querySelectorAll('*').forEach(function(e){[].slice.call(e.attributes).forEach(function(a){if(/^on/i.test(a.name))e.removeAttribute(a.name)})});
d.querySelectorAll('img[src],source[src],video[src]').forEach(function(e){e.setAttribute('src',rel(e.getAttribute('src'),'raw'))});
d.querySelectorAll('source[srcset],img[srcset]').forEach(function(e){e.setAttribute('srcset',e.getAttribute('srcset').split(/,\\s+/).map(function(c){var p=c.trim().split(/\\s+/);p[0]=rel(p[0],'raw');return p.join(' ')}).join(', '))});
d.querySelectorAll('a[href]').forEach(function(e){var h=e.getAttribute('href');e.setAttribute('href',h.charAt(0)==='#'?G+h:rel(h,'blob'));e.setAttribute('rel','nofollow noopener noreferrer ugc');e.setAttribute('target','_blank')});
return d.body.innerHTML}
function show(html){var f=document.createElement('iframe');f.title='README of '+R;f.setAttribute('sandbox','allow-same-origin allow-popups allow-popups-to-escape-sandbox');f.setAttribute('referrerpolicy','no-referrer');f.style.cssText='display:block;width:100%;border:0;height:200px';
var seen=0;function size(){var b=f.contentDocument&&f.contentDocument.body;if(!b||!b.firstChild)return;var h=Math.ceil(b.getBoundingClientRect().height);if(h&&h!==seen){seen=h;f.style.height=h+'px';if(h>640&&!body.classList.contains('all'))more.hidden=false}}
f.onload=function(){size();if(window.ResizeObserver)new ResizeObserver(size).observe(f.contentDocument.body);[300,1000,3000,8000].forEach(function(t){setTimeout(size,t)})};
f.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \\'none\\'; img-src https: data:; media-src https:; style-src \\'unsafe-inline\\'"><style>'+${JSON.stringify(FRAME_CSS)}+'</style><body>'+clean(html);body.textContent='';body.appendChild(f)}
more.onclick=function(){body.classList.add('all');more.hidden=true};
var key='readme:'+R,had=null;try{had=sessionStorage.getItem(key)}catch(e){}if(had){show(had);return}
fetch('https://api.github.com/repos/'+R+'/readme',{headers:{Accept:'application/vnd.github.html+json'}}).then(function(r){if(r.status===404){card.hidden=true;return null}if(!r.ok)throw r.status;return r.text()}).then(function(h){if(h===null)return;try{sessionStorage.setItem(key,h)}catch(e){}show(h)}).catch(function(s){say(s===403||s===429?'GitHub is limiting requests from your network right now.':'The README could not be loaded.')})})()`;

// `repo` arrives escaped for an attribute.
export const readmeCard = (repo) => `<div class="card" id="readme" data-repo="${repo}" style="margin-top:20px"><div class="lbl">README &middot; LIVE FROM GITHUB</div><div class="rb" style="margin-top:12px;font-size:14px;color:#9AA0AA">Loading...</div><button type="button" class="rm btn" style="margin-top:12px" hidden>Show the whole README</button></div>`;
export const README_CSS = `#readme .rb{max-height:640px;overflow:hidden}#readme .rb.all{max-height:none}`;
