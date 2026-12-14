document.getElementById('year')&&(document.getElementById('year').textContent=new Date().getFullYear());const menu=document.querySelector('.menu-toggle'),nav=document.querySelector('.nav');if(menu&&nav){menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',open?'true':'false');menu.setAttribute('aria-label',open?'Close navigation':'Open navigation')});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation')}))}
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));}

/* Site-wide scroll reveals and refined header motion */
(()=>{
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header=document.querySelector('.site-header');
  const updateHeader=()=>{if(header)header.classList.toggle('jw-scrolled',window.scrollY>24)};
  updateHeader();window.addEventListener('scroll',updateHeader,{passive:true});
  if(reduce)return;
  const targets=document.querySelectorAll('main section:not(.hero),.page-hero,.poem-title-card,.journal-card,.poem-list>.poem-card,.portrait-grid figure,.reader-engagement');
  targets.forEach((el,i)=>{if(el.classList.contains('reveal'))return;el.classList.add('jw-reveal');if(el.matches('.poem-title-card,.journal-card,.portrait-grid figure'))el.style.setProperty('--jw-delay',((i%4)*85)+'ms');});
  if(!('IntersectionObserver'in window)){targets.forEach(el=>el.classList.add('jw-visible'));return;}
  const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('jw-visible');observer.unobserve(entry.target);}})},{threshold:.12,rootMargin:'0px 0px -45px 0px'});
  targets.forEach(el=>observer.observe(el));
})();
