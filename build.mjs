import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { services, plans } from './src/content.mjs';
import { alternatives, decodeHTML, escapeHTML as esc, inLanguage, languageMenu, localMarkup, localeCodes, translate } from './src/i18n.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'dist');
const publish = process.env.UE_PUBLIC_LAUNCH === 'true' && process.env.VERCEL_ENV !== 'preview';
const previewHost = process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'https://limassol-studio-session.red-tetra-0002.chatgpt.site';
const configuredOrigin = publish ? process.env.UE_PUBLIC_ORIGIN : (process.env.UE_PREVIEW_ORIGIN || previewHost);
const url = new URL(configuredOrigin || '');
if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw Error('Use an HTTPS origin without a path, credentials or query.');
const origin = url.origin;
const json = value => JSON.stringify(value).replaceAll('<','\\u003c');
const asset = file => '/assets/' + file;
const serviceURL = service => '/' + service.slug + '/';
const arrow = '<span aria-hidden="true">↗</span>';
const link = (href,label,kind='button') => `<a class="${kind}" href="${esc(href)}">${esc(label)} ${arrow}</a>`;
const label = (n,txt) => `<p class="kicker"><span>${n}</span> ${esc(txt)}</p>`;
const current = (route,url) => route===url?' aria-current="page"':'';
const options = (list,selected) => list.map(([v,t])=>`<option value="${esc(v)}"${v===selected?' selected':''}>${esc(t)}</option>`).join('');
const looks=[['lounge','Interview lounge'],['desk','Presenter desk'],['bench','Demo bench'],['performance','DJ performance']];
const wordmark = `<span class="brandmark" aria-hidden="true"><i>U</i><i>E</i></span><span class="brandtext">STUDIOS<small>URBAN EDGE</small></span>`;
function nav(route) {
  return `<a class="skip" href="#main">Skip to content</a><header class="sitehead"><div class="headinner"><a href="/" class="brand" aria-label="UE Studios home">${wordmark}</a><nav aria-label="Main" class="desktopnav"><details class="drop"><summary>Sessions <span>⌄</span></summary><div class="dropdown">${services.filter(s=>!s.audience).map(s=>`<a href="${serviceURL(s)}"${current(route,serviceURL(s))}>${s.name}</a>`).join('')}</div></details><details class="drop"><summary>Sectors <span>⌄</span></summary><div class="dropdown">${services.filter(s=>s.audience).map(s=>`<a href="${serviceURL(s)}"${current(route,serviceURL(s))}>${s.name}</a>`).join('')}</div></details><a href="/studio-hire/"${current(route,'/studio-hire/')}>Studio &amp; rates</a><a href="/the-barbers-chair/"${current(route,'/the-barbers-chair/')}>Our show</a></nav><div class="headend"><a href="/contact/" class="headcta"><span class="cta-full">Book a session</span><span class="cta-small">Book</span>${arrow}</a><details class="mobilemenu"><summary aria-label="Site menu"><b></b><b></b></summary><nav aria-label="Mobile"><a href="/">Home</a>${services.map(s=>`<a href="${serviceURL(s)}"${current(route,serviceURL(s))}>${s.name}</a>`).join('')}<a href="/studio-hire/">Studio &amp; rates</a><a href="/the-barbers-chair/">Our show</a><a href="/contact/">Book a session</a></nav></details></div></div></header>`;
}
function footer() {
  return `<footer class="footer"><div class="wrap footgrid"><div><a href="/" class="brand" aria-label="UE Studios home">${wordmark}</a><p>Podcast, video and performance sessions.<br>Urban Edge Studios, Limassol, Cyprus.</p></div><div><h2>Explore</h2><a href="/studio-hire/">Studio hire &amp; rates</a><a href="/the-barbers-chair/">The Barber’s Chair</a><a href="/contact/">Book a session</a></div><div><h2>Sessions</h2>${services.map(s=>`<a href="${serviceURL(s)}">${s.name}</a>`).join('')}</div></div><div class="wrap footline"><span>© UE Studios · Urban Edge</span><a href="mailto:admin@uestudios.com.cy">admin@uestudios.com.cy</a></div></footer>`;
}
const crumbs=(name)=>`<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">${esc(name)}</span></nav>`;
const faq=(items)=>`<div class="faqs">${items.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
const cta=(title,copy,url='/contact/',action='Book a session')=>`<section class="cta"><div><p class="kicker">BOOKINGS</p><h2>${esc(title)}</h2><p>${esc(copy)}</p></div>${link(url,action)}</section>`;
const nextLinks=(slugs)=>`<aside class="related"><span class="kicker">ALSO IN THE STUDIO</span>${slugs.map(slug=>{const s=services.find(s=>s.slug===slug);return link(serviceURL(s),s.name,'textlink');}).join('')}</aside>`;
const runtimeKeys = {
  illustrated:'Illustrated set:', quote:'By quotation', heading:'UE STUDIOS / LIMASSOL', brief:'Session details',
  project:'Project', untitled:'Untitled session', format:'Format', production:'Production', scope:'Scope', set:'Set',
  clips:'Edited vertical clips requested', estimate:'Indicative price before applicable VAT', notes:'Production notes', pending:'To be discussed',
  disclaimer:'Saving a copy does not send a request. The studio confirms bookings by email.',
  downloaded:'Your session brief is ready to download.',
  sending:'Sending…', sent:'Request sent. We’ll email you to confirm availability and price.',
  guestSent:'Thank you. Your guest suggestion has been sent to the team.',
  invalid:'Please check your name, email and preferred date.',
  failed:'We couldn’t verify sending. Please email admin@uestudios.com.cy with your details.',
  guestTitle:'Suggest a guest', guestIntro:'Send your idea to The Barber’s Chair.',
  guestLabel:'Who would you like us to interview?', guestHint:'Include a guest name and your question.',
  guestSend:'Send guest suggestion', send:'Send booking request'
};
const formatSettings = services.map(({slug,plan,look})=>({slug,plan,look}));
function settingsFor(code,route) {
  if (!['/studio-hire/','/contact/'].includes(route)) return '';
  const ui = Object.fromEntries(Object.entries(runtimeKeys).map(([key,source])=>[key,translate(source, code)]));
  const config = {ui, planner:inLanguage('/contact/',code)};
  if(route==='/contact/') {
    config.plans=plans.map(p=>({...p,name:translate(p.name,code),detail:translate(p.detail,code)}));
    config.services=formatSettings;
  }
  return '<script type="application/json" id="session-settings">'+json(config)+'</script>';
}
function documentFor({route,title,meta,body,service,photo='studio-concept.webp',preload=false}, code){
  const pageUrl=origin+inLanguage(route,code), homeUrl=origin+inLanguage('/',code);
  const pageTitle=translate(title,code), description=translate(meta,code);
  const main=localMarkup(body,code).replace('value="LANGUAGE_CODE"', 'value="'+code+'"');
  const heading=decodeHTML(main.match(/<h1>([\s\S]*?)<\/h1>/)[1].replace(/<br\s*\/?>/g,' ').replace(/<[^>]*>/g,'')).trim();
  const ld=[{'@context':'https://schema.org','@type':'WebPage',name:pageTitle,description,inLanguage:code,url:pageUrl}];
  if(route==='/')ld.push({'@context':'https://schema.org','@type':'WebSite',name:'UE Studios',alternateName:'Urban Edge Studios',inLanguage:localeCodes,url:origin+'/'});
  else ld.push({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:translate('Home',code),item:homeUrl},{'@type':'ListItem',position:2,name:heading,item:pageUrl}]});
  if(service)ld.push({'@context':'https://schema.org','@type':'Service',name:heading,serviceType:translate(service.name,code),url:pageUrl,areaServed:{'@type':'City',name:{en:'Limassol',el:'Λεμεσός',ru:'Лимассол'}[code]},provider:{'@type':'Organization',name:'Urban Edge Studios',url:homeUrl}});
  const header=localMarkup(nav(route),code).replace('<div class="headend">','<div class="headend">'+languageMenu(route,code));
  const ogLocales=localeCodes.map(lang=>`<meta property="og:locale${lang===code?'':':alternate'}" content="${lang}_CY">`).join('');
  return `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(pageTitle)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${publish?'index,follow':'noindex,nofollow'}"><link rel="canonical" href="${pageUrl}">${alternatives(route,origin)}<meta name="theme-color" content="#101010"><meta property="og:type" content="website"><meta property="og:site_name" content="UE Studios"><meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${pageUrl}"><meta property="og:image" content="${origin+asset(photo)}">${ogLocales}<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64"><link rel="icon" href="/favicon.png" type="image/png" sizes="96x96"><link rel="icon" href="/assets/ue.svg" type="image/svg+xml" sizes="any"><link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"><link rel="stylesheet" href="/assets/style.css?v=booking1">${preload?`<link rel="preload" as="image" href="${asset(photo)}" fetchpriority="high">`:''}<script type="application/ld+json">${json(ld)}</script><script src="/assets/app.js?v=booking1" defer></script></head><body>${header}<main id="main" tabindex="-1">${main}</main>${localMarkup(footer(),code)}${settingsFor(code,route)}</body></html>`;
}
const allPages=[];
function add(route,title,meta,h1,body,other={}){allPages.push({route,title,meta,h1,body,...other});}
const serviceCards=list=>list.map(s=>`<a class="session-card" href="${serviceURL(s)}"><span class="cardtop">FORMAT &nbsp; ${s.code}<i aria-hidden="true">↗</i></span><h3>${esc(s.name)}</h3><p>${esc(s.teaser)}</p></a>`).join('');
const home=`<section class="hero-home"><img class="hero-image" src="/assets/studio-concept.webp" width="1672" height="941" fetchpriority="high" alt="Proposed lounge set with two chairs and boom microphones"><div class="hero-scrim"></div><div class="wrap hero-content">${label('●','LIMASSOL, CYPRUS')}<h1>Podcast &amp; video<br>studio in <em>Limassol.</em></h1><p>Record a podcast, film a YouTube video or play a DJ set upstairs at Urban Edge. We have three cameras, three Shure mics and a technician if you’d like a hand.</p><div class="actions">${link('#sessions','Explore the sessions')}${link('/studio-hire/','View rates','button ghost')}</div></div><div class="visual-caption"><b></b> LOUNGE SET CONCEPT <span> / </span> 01</div></section>
<div class="specstrip"><div class="wrap"><span>URBAN EDGE STUDIOS</span><span>03 <b>CAMERAS</b></span><span>03 <b>SHURE MICS</b></span><span>01 <b>FLEXIBLE ROOM</b></span></div></div>
<section class="wrap section" id="sessions">${label('01','SESSION GUIDE')}<div class="section-heading"><h2>What are you making?</h2><p>Start with what you want to take home. Each session has its own setup, crew options and file handoff.</p></div><div class="session-grid">${serviceCards(services.filter(s=>!s.audience))}</div></section>
<section class="wrap section audience-section" id="sectors">${label('UE','SECTOR GUIDE')}<div class="section-heading"><h2>Who is the session for?</h2><p>Start with the work you do. Here’s how we’d set up the room and plan the files for your team.</p></div><div class="session-grid">${serviceCards(services.filter(s=>s.audience))}</div></section>
<section class="feature wrap"><figure><img loading="lazy" src="/assets/dj-detail.webp" width="887" height="887" alt="Illustrative close-up of a performer working the decks"><figcaption>PERFORMANCE DETAIL · ILLUSTRATION</figcaption></figure><div>${label('02','ON THE DECKS')}<h2>Let them see<br>how you mix.</h2><p>For an artist promo, the angle on your hands matters as much as the wide shot. We combine both angles with a stereo feed from the decks.</p>${link('/dj-set-recording/','Explore DJ sessions','textlink')}</div></section>
<section class="wrap section home-bottom"><div>${label('03','THE ROOM')}<h2>One studio, a few different looks.</h2><p>Pull up two chairs for an interview, take the desk for a tutorial or clear the bench for a demonstration. Try the layouts and put your show name on the screen.</p>${link('/studio-hire/#sets','Try the set selector','textlink')}</div><div>${label('04','OUR HOUSE SHOW')}<h2>The Barber’s Chair</h2><p>Our interview project grew out of the shop. We give someone from Cyprus a chair, a little time and room to tell their story.</p>${link('/the-barbers-chair/','Meet the show','textlink')}</div></section>`;
add('/','Podcast & Video Studio in Limassol | UE Studios','Explore UE Studios in Limassol for video podcasts, YouTube filming, business interviews, DJ set recording and livestreams. Compare studio hire options.','Podcast & video studio in Limassol',home,{preload:true});

for(const s of services){
 const url='/contact/?format='+s.slug+'&plan='+s.plan+'&look='+s.look;
 const imgalt=s.image==='ue-mackie.webp'?'The UE Studios Mackie ProFX12v3+ audio mixer':s.image==='dj-detail.webp'?'Illustration of a DJ performance at the decks':s.image==='camera-detail.webp'?'Illustrated camera and presenter framing':'Proposed two-seat interview lounge';
 const body=`<div class="wrap">${crumbs(s.name)}<section class="service-hero"><div>${label(s.code,s.label.toUpperCase())}<h1>${esc(s.h1)}<span class="stop">.</span></h1><p class="lead">${esc(s.intro)}</p><div class="actions">${link(url,s.cta)}${link('/studio-hire/#rates','Session rates','textlink')}</div></div><figure class="service-image ${s.art}"><img src="${asset(s.image)}" alt="${esc(imgalt)}" width="${s.image==='studio-concept.webp'?1672:s.image==='ue-mackie.webp'?840:887}" height="${s.image==='studio-concept.webp'?941:s.image==='ue-mackie.webp'?942:887}"><figcaption>FIG. ${s.code} &nbsp; / &nbsp; ${esc(s.note)}</figcaption></figure></section>
 <section class="section details-section"><div>${label('01','SESSION NOTES')}<h2>${esc(s.point)}</h2></div><div class="notes">${s.sections.map(([t,p],i)=>`<article><span class="note-no">0${i+1}</span><div><h3>${esc(t)}</h3><p>${esc(p)}</p></div></article>`).join('')}</div></section><section class="section questions"><div>${label('02','BEFORE YOU RECORD')}<h2>Good questions.</h2></div>${faq(s.faq)}</section>${cta('When would you like to record?','Send us your preferred date and the files you need. We’ll email you with availability and a price.',url,s.cta)}${nextLinks(s.related)}</div>`;
 add(serviceURL(s),s.title,s.meta,s.h1,body,{service:s,photo:s.image});
}
const setSVG=await fs.readFile(path.join(root,'src/templates/set.svg'),'utf8');
const studio=`<div class="wrap">${crumbs('Studio & rates')}<section class="text-hero">${label('UE / 01','STUDIO HIRE')}<h1>Studio hire &amp; <em>session rates.</em></h1><p class="lead">Some guests want a technician to run the whole recording. Others already know their way around the controls. Pick the level of help you need, then decide how the room should look.</p><div class="actions">${link('#rates','Compare rates')}${link('#sets','See the sets','textlink')}</div></section>
 <section id="rates" class="section"><div class="section-heading"><div>${label('01','RATE CARD')}<h2>What’s in the hour?</h2></div><p>Guide prices for up to 60 minutes of recording or broadcast. Figures are before any applicable VAT. Final price and availability are confirmed separately.</p></div><div class="rate-list">${plans.filter(p=>p.price!==null).map((p,i)=>`<article><div class="rate-index">0${i+1}</div><div><h3>${esc(p.name)}</h3><p>${esc(p.detail)}</p></div><div class="rate-price">€${p.price}</div>${link('/contact/?plan='+p.id+(p.id==='live'?'&format=livestream-studio':''),'Request this','textlink')}</article>`).join('')}</div><p class="rate-note">Edited vertical clips are €35 each. DJ sets, voiceovers, filming blocks and bespoke show branding are quoted separately.</p></section>
 <section id="sets" class="section set-split"><div>${label('02','SET DESIGN')}<h2>Your show,<br><em>your backdrop.</em></h2><p>It’s the same upstairs room in each layout. Try two chairs, a presenter desk or a demo bench. For a returning show, we can keep the lighting, logo and camera framing on file.</p><label for="set-name">Try your show name on the screen</label><input id="set-name" maxlength="55" placeholder="Your show name"><a id="use-look" class="textlink" href="/contact/?look=lounge">Request this set ↗</a></div><div class="set-monitor"><div class="console-top"><span>SET MONITOR</span><span>ILLUSTRATED CONCEPT</span></div><div class="stage">${setSVG}</div><div class="selector" aria-label="Illustrated set" role="group">${looks.slice(0,3).map(([id,n],i)=>`<button type="button" data-set="${id}" aria-pressed="${i===0}">${n}</button>`).join('')}</div></div></section>
 <section id="equipment" class="feature"><figure><img src="/assets/ue-mackie.webp" loading="lazy" width="840" height="942" alt="UE Studios’ own Mackie ProFX12v3+ 12-channel audio mixer"><figcaption>STUDIO EQUIPMENT · MACKIE PROFX12V3+</figcaption></figure><div>${label('03','AT THE CONTROLS')}<h2>Three angles.<br>A mixed master.</h2><p>Three Sony ZV-E10 cameras cover the room. Three Shure microphones sit on individual boom arms. The Mackie ProFX12v3+ handles the programme mix, and the technician uses the ATEM Mini Pro, OBS and Stream Deck to run the session.</p><p>The standard assisted handoff is a switched HD video and a copy of the mixed audio. If your editor needs the individual cameras or audio tracks, specify that in advance so we can confirm the capture plan.</p></div></section>${cta('Need a different kind of shoot?','Tell us the format, the number of speakers and what you want your editor to receive.','/contact/?plan=custom','Plan a custom session')}</div>`;
add('/studio-hire/','Podcast Studio Hire, Sets & Rates in Limassol | UE Studios','Compare hourly studio hire in Limassol, from self-service recording to a technician-led podcast. Explore interchangeable sets, audio gear and files.','Studio hire & session rates',studio);
const showBody=`<div class="wrap">${crumbs('The Barber’s Chair')}<section class="show-hero">${label('UE ORIGINAL','SHOW IN DEVELOPMENT')}<h1>The Barber’s <em>Chair.</em></h1><p class="lead">A haircut can take half an hour. Sometimes that’s just enough time to hear a story you’d otherwise miss.</p></section><section class="show-layout"><div class="chair-plate"><span>UE ORIGINAL &nbsp; / &nbsp; 01</span><strong>The<br>Barber’s<br><em>Chair.</em></strong><span>INTERVIEWS FROM CYPRUS</span></div><div><h2>People you meet in Cyprus</h2><p>Chris’s idea for the show came from Urban Edge Barbers. The guest might be a familiar face, a musician, or someone who’s lived in Limassol for years with a story that rarely gets heard.</p><p>Some guests may have a haircut. Others may sit down with a coffee. The working format is a 20–45 minute conversation in English, Greek or Russian, with subtitles and shorter extracts planned. The first guest and release date are still being decided.</p><h3>Have a guest in mind?</h3><p>Tell us who you’d like to see in the chair and the one question you’d most like to ask them.</p>${link('/contact/?format=house','Suggest a guest')}</div></section>${nextLinks(['podcast-studio','podcast-editing'])}</div>`;
add('/the-barbers-chair/','The Barber’s Chair | A Cyprus Interview Show by UE Studios','Meet The Barber’s Chair, the Urban Edge interview show in development about people, work and life in Limassol and across Cyprus.','The Barber’s Chair',showBody);
const emailLink='<a href="mailto:admin@uestudios.com.cy">admin@uestudios.com.cy</a>';
const form=`<form id="planner" class="planner" action="/booking.php" method="post">
<input type="hidden" name="lang" value="LANGUAGE_CODE">
<div hidden><input name="website" tabindex="-1" autocomplete="off" aria-hidden="true"></div>
<div class="form-head"><span class="kicker">Session details</span></div>
<label for="format">What are you making?</label>
<select id="format" name="format">${options([...services.map(s=>[s.slug,s.name]),['house','The Barber’s Chair · guest idea']])}</select>
<div id="session-fields">
<div class="pair"><div><label for="plan">Production option</label><select id="plan" name="plan">${options(plans.map(p=>[p.id,p.name+(p.price===null?' · quote':' · €'+p.price)]),'assisted')}</select></div>
<div><label for="look">Set look</label><select id="look" name="look">${options(looks)}</select></div></div>
<div class="pair"><div><label for="show">Show or project title</label><input id="show" name="show" maxlength="80" placeholder="Working title"></div>
<div><label for="clips">Edited vertical clips</label><select id="clips" name="clips">${options([['0','None'],['1','1 clip · €35'],['2','2 clips · €70'],['3','3 clips · €105']])}</select></div></div>
<div class="pair"><div><label for="date">Preferred date</label><input type="date" name="date" id="date"></div><div><label for="time">Time in Cyprus</label><input type="time" name="time" id="time"></div></div>
</div>
<label for="notes" id="notes-label">What would you like to leave with?</label><textarea id="notes" name="notes" maxlength="1200" rows="3" placeholder="E.g. a two-person interview and three clips for LinkedIn"></textarea>
<div id="pricing" hidden><p id="scope" class="scope"></p><div class="estimate"><span>Planning estimate<small>Before any applicable VAT</small></span><output id="total" aria-live="polite"></output></div></div>
<div class="form-head"><span class="kicker">Your details</span></div>
<div class="pair"><div><label for="name">Your name</label><input id="name" name="name" autocomplete="name" maxlength="100" required pattern=".*\\S.*"></div><div><label for="email">Email address</label><input id="email" type="email" name="email" autocomplete="email" maxlength="254" required></div></div>
<p class="scope privacy">Only your name and email are required. We’ll use your details to respond to this request.</p>
<button type="submit" class="button"${publish?'':' disabled'}><span id="submit-label">Send booking request</span> ${arrow}</button>
<p id="message" role="status" tabindex="-1" class="form-status"></p>
<button class="save-plan" type="button" id="save-plan" hidden>Save a copy of the session plan <span aria-hidden="true">↓</span></button>
<p id="download-status" role="status" class="form-status"></p>
</form>`;
add('/contact/','Request a Studio Booking in Limassol | UE Studios','Request a recording session at UE Studios in Limassol. Choose your format, set and technician, see an estimate and ask about available dates.','Book your session',`<div class="wrap">${crumbs('Book a session')}<section class="contact"><div>${label('UE / 02','BOOKINGS')}<h1>Book your <em>session.</em></h1><p class="lead" id="booking-intro">Tell us what you’re making and when you’d like to come in. If your dates are flexible, leave them open.</p><div class="notice"><div id="booking-explainer"><b>How booking works</b><p>We’ll email you to confirm availability and the final price. Your slot is reserved once we confirm it in writing. No payment is taken here.</p></div><p>Contact the studio directly at ${emailLink}</p></div><a class="textlink" href="/studio-hire/#rates">Review studio rates ↗</a></div>${form}</section></div>`);
await fs.mkdir(out,{recursive:true});
// The mail endpoint and its allowed options are generated only for SiteGround.
const endpoint=path.join(out,'booking.php');
if(publish){
  const catalog={
    formats:Object.fromEntries([...services.map(s=>[s.slug,{name:s.name,plan:s.plan}]),['house',{name:'The Barber’s Chair',plan:'custom'}]]),
    plans:Object.fromEntries(plans.map(p=>[p.id,{name:p.name,price:p.price}])),
    looks:Object.fromEntries(looks),
    messages:Object.fromEntries(localeCodes.map(code=>[code,Object.fromEntries(['sent','guestSent','invalid','failed','guestHint'].map(k=>[k,translate(runtimeKeys[k],code)]))]))
  };
  const php=await fs.readFile(path.join(root,'src/booking.php'),'utf8');
  await fs.writeFile(endpoint,php.replace('@@CATALOG@@',()=>json(catalog)));
}else await fs.rm(endpoint,{force:true});
await fs.cp(path.join(root,'src/icons'),out,{recursive:true});
if (!publish) await fs.rm(path.join(out,'sitemap.xml'),{force:true});
await fs.cp(path.join(root,'src/assets'),path.join(out,'assets'),{recursive:true});
const sitemapEntries = [];
for (const page of allPages) {
  for(const code of localeCodes) {
    const route=inLanguage(page.route,code);
    const dir=path.join(out,route);
    await fs.mkdir(dir,{recursive:true});
    await fs.writeFile(path.join(dir,'index.html'),documentFor(page,code));
    if(publish)sitemapEntries.push(`<url><loc>${esc(origin+route)}</loc>${alternatives(page.route,origin,true)}</url>`);
  }
}
// Older cached versions of the English planner use this endpoint.
await fs.writeFile(path.join(out,'assets','plans.json'),JSON.stringify({plans,services:formatSettings}));
await fs.writeFile(path.join(out,'robots.txt'),publish?`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n');
if(publish)await fs.writeFile(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${sitemapEntries.join('')}</urlset>`);
console.log(`Built ${allPages.length*localeCodes.length} pages (${localeCodes.join(', ')}; ${publish?'approved public origin':'review / noindex'}).`);
