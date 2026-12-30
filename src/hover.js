// Runs in the visitor's browser (docs/adr/0012): resting the pointer or the keyboard on anything marked data-riv="<slug>"
// shows up to three of that product's alternatives. Asked from /api/rivals only when someone looks. Touch screens have no
// hover and keep the list on the product page.
export const HOVER_JS = `(function(){if(!window.matchMedia||!matchMedia('(hover:hover)').matches)return;var got={},box=null,on=null,T,H;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function hide(){clearTimeout(T);clearTimeout(H);on=null;if(box){box.remove();box=null}}
function later(){if(!box){hide();return}clearTimeout(H);H=setTimeout(hide,200)}
function ask(s){return got[s]||(got[s]=fetch('/api/rivals?p='+encodeURIComponent(s)).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){delete got[s];return {rivals:[]}}))}
function show(at){var s=at.getAttribute('data-riv');ask(s).then(function(d){if(on!==at||!at.isConnected||!d.rivals.length)return;if(box)box.remove();
box=el('div');box.id='rivpop';box.setAttribute('role','group');var t=(document.querySelector('meta[name=alt-label]')||{}).content||'ALTERNATIVES';box.setAttribute('aria-label',t);box.appendChild(el('div','lbl',t));
d.rivals.forEach(function(r){var a=el('a');a.href=r.url;var h=el('span','h');h.appendChild(el('b','',r.name));h.appendChild(el('small','',r.stars.toLocaleString('en')+' \\u2605'));a.appendChild(h);a.appendChild(el('span','p',r.tagline));box.appendChild(a)});
box.onpointerenter=function(){clearTimeout(H)};box.onpointerleave=later;document.body.appendChild(box);
var b=at.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight,up=b.bottom+h>innerHeight&&b.top-h>0;
box.style.top=(scrollY+(up?b.top-h+4:b.bottom-4))+'px';box.style.left=(scrollX+Math.max(8,Math.min(b.right-w-8,document.documentElement.clientWidth-w-8)))+'px'})}
function over(e,wait){var at=e.target.closest&&e.target.closest('[data-riv]');if(!at)return;clearTimeout(H);if(at===on)return;hide();on=at;T=setTimeout(function(){show(at)},wait)}
function out(e){if(!on||(e.relatedTarget&&(on.contains(e.relatedTarget)||(box&&box.contains(e.relatedTarget)))))return;later()}
document.addEventListener('pointerover',function(e){over(e,350)});document.addEventListener('pointerout',out);
document.addEventListener('focusin',function(e){if(box&&box.contains(e.target)){clearTimeout(H);return}if(e.target.matches(':focus-visible'))over(e,350)});document.addEventListener('focusout',out);
function stops(n){return [].filter.call(n.querySelectorAll('a[href],button'),function(x){return x.offsetParent!==null})}
document.addEventListener('keydown',function(e){if(e.key==='Escape'){hide();return}if(e.key!=='Tab'||!box||!on)return;var c=stops(on),m=stops(box),a=document.activeElement,last=c[c.length-1];
if(!e.shiftKey&&a===last){e.preventDefault();m[0].focus()}else if(e.shiftKey&&a===m[0]){e.preventDefault();last.focus()}else if(!e.shiftKey&&a===m[m.length-1])last.focus()})})();`;

export const HOVER_CSS = `#rivpop{position:absolute;z-index:500;width:340px;max-width:calc(100vw - 16px);box-sizing:border-box;padding:12px 14px;background:#07090C;border:1px solid #2A2F38;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.6)}#rivpop a{display:block;padding:8px 0 0;min-width:0}#rivpop .h{display:flex;justify-content:space-between;gap:10px}#rivpop b{font-weight:500;font-size:14px}#rivpop small{color:#9AA0AA;white-space:nowrap}#rivpop .p{display:block;color:#9AA0AA;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;
