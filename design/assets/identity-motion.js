/* Purpose-built IFBA identity proposals, composed with the existing Lucide plane. */
(() => {
  const plane = window.IFBA_ICONS.Plane.replace(/<svg[^>]*>/, '').replace('</svg>', '');
  const aircraft = `<g transform="translate(18 2) scale(.94)" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${plane}</g>`;
  window.IFBA_MARKS = {
    // Original neural silhouette retained; six degrees more tilt, 4% larger aircraft, one tail connector.
    neural: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><g transform="translate(3 3) scale(.9) rotate(-38 24 24)"><path d="M23 7C20 3 13 5 12 10C7 9 3 14 5 19C1 22 2 28 6 30C4 36 9 41 14 40C17 45 24 42 25 38" stroke="#ff526b" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 11L17 18L10 26L17 34L14 40M17 18L24 15M10 26L21 26M17 34L25 38" stroke="#ff526b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><g fill="#ff526b"><circle cx="12" cy="11" r="2.3"/><circle cx="17" cy="18" r="2.3"/><circle cx="10" cy="26" r="2.3"/><circle cx="17" cy="34" r="2.3"/><circle cx="21" cy="26" r="2"/></g><path d="M21 26L24.241085 21.075459" stroke="#ff526b" stroke-width="1.5" stroke-linecap="round"/><g transform="rotate(38 33 20)"><g transform="translate(33 20) scale(1.04) translate(-33 -20)"><g transform="translate(21 8)" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${plane}</g></g></g></g></svg>`,
    trajectory: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M4 39L14 28L23 31L32 21" stroke="#ff526b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4" cy="39" r="2.4" fill="#ff526b"/><circle cx="14" cy="28" r="2.4" fill="#ff526b"/><circle cx="23" cy="31" r="2.4" fill="#ff526b"/>${aircraft}</svg>`,
    radar: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M38 36A19 19 0 1 1 11 9" stroke="#ff526b" stroke-width="2.3" stroke-linecap="round"/><path d="M6 27H15M13 39L18 32M24 43V36" stroke="#ff526b" stroke-width="1.5" stroke-linecap="round"/><g transform="translate(10 8) scale(1.2)" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${plane}</g></svg>`
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const selected = {};
  let popup;
  function closePopup() { popup?.remove(); popup=null; }
  function openPopup(anchor, html, extraClass='') {
    closePopup();
    const bounds=anchor.getBoundingClientRect();
    popup=document.createElement('div');popup.className='ifba-popover '+extraClass;
    popup.innerHTML=html;popup.style.left=Math.max(12,Math.min(bounds.left,innerWidth-344))+'px';
    popup.style.top=Math.min(bounds.bottom+8,Math.max(12,innerHeight-390))+'px';
    document.body.append(popup);
    if(!reduced.matches)popup.animate([{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:160,easing:'ease-out'});
    return popup;
  }
  document.addEventListener('pointerdown',e=>{if(popup&&!popup.contains(e.target)&&!e.target.closest('[data-kit-control]'))closePopup()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePopup()});
  window.addEventListener('resize',closePopup);
  window.enhanceIFBAControls = function() {
    closePopup();
    document.querySelectorAll('.airport-entry select,.people-fields select,.account-form select,.select-sort').forEach(select=>{
      const name=select.getAttribute('aria-label')||select.parentElement.firstChild.textContent.trim(),options=Array.from(select.options).map(o=>o.textContent);
      const value=selected[name]||select.value;
      const button=document.createElement('button');button.type='button';button.className='kit-select'+(select.classList.contains('select-sort')?' select-sort':'');button.dataset.kitControl='true';
      button.setAttribute('aria-label',name+': '+value);button.setAttribute('aria-haspopup','listbox');
      button.innerHTML=`<span>${value}</span>${window.IFBA_ICONS.ChevronDown}`;
      select.replaceWith(button);
      button.onclick=()=>{
        const airports=name==='Origin'||name==='Destination';
        const menu=openPopup(button,`<div class="popover-caption">${name==='Origin'?'Flying from':name==='Destination'?'Flying to':name}</div>${airports?`<label class="kit-airport-search">${window.IFBA_ICONS.Search}<input placeholder="Search city or airport" aria-label="Search airports"></label>`:''}<div class="kit-options" role="listbox" aria-label="${name}">${options.map(o=>`<button type="button" role="option" aria-selected="${o===value}" class="kit-option" data-value="${o}"><span class="option-icon">${window.IFBA_ICONS[airports?'PlaneTakeoff':name==='Passengers'?'UserRound':'Plane']}</span><span>${o}</span>${o===value?window.IFBA_ICONS.Check:''}</button>`).join('')}</div>`);
        menu.querySelector('input')?.focus();
        menu.querySelector('input')?.addEventListener('input',e=>menu.querySelectorAll('[data-value]').forEach(o=>o.hidden=!o.dataset.value.toLowerCase().includes(e.target.value.toLowerCase())));
        menu.querySelectorAll('[data-value]').forEach(option=>option.onclick=()=>{selected[name]=option.dataset.value;button.innerHTML=`<span>${selected[name]}</span>${window.IFBA_ICONS.ChevronDown}`;button.setAttribute('aria-label',name+': '+selected[name]);closePopup();button.focus()});
        const items=Array.from(menu.querySelectorAll('[data-value]'));
        menu.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const visible=items.filter(x=>!x.hidden);const index=visible.indexOf(document.activeElement);visible[(index+(e.key==='ArrowDown'?1:-1)+visible.length)%visible.length]?.focus()}});
        if(!airports)menu.querySelector('[aria-selected=true]')?.focus();
      };
    });
    document.querySelectorAll('.date-tile').forEach(tile=>{
      const input=tile.querySelector('input');if(!input)return;
      const button=document.createElement('button');button.type='button';button.className='date-tile';button.dataset.kitControl='true';button.setAttribute('aria-label',input.getAttribute('aria-label')+': '+input.value);button.disabled=input.disabled;
      button.innerHTML=tile.innerHTML;button.querySelector('input').remove();tile.replaceWith(button);
      button.onclick=()=>{
        let display=new Date(input.value+'T12:00:00'),chosen=new Date(display);
        function calendar(){
          const year=display.getFullYear(),month=display.getMonth();
          const offset=(new Date(year,month,1).getDay()+6)%7,last=new Date(year,month+1,0).getDate();
          const menu=openPopup(button,`<div class="calendar-caption">${input.getAttribute('aria-label')}</div><div class="calendar-header"><button class="calendar-nav" data-month="-1" aria-label="Previous month">${window.IFBA_ICONS.ChevronLeft}</button><strong>${display.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</strong><button class="calendar-nav" data-month="1" aria-label="Next month">${window.IFBA_ICONS.ChevronRight}</button></div><div class="calendar-grid">${['M','T','W','T','F','S','S'].map(d=>`<span class="weekday">${d}</span>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:last},(_,i)=>{const date=new Date(year,month,i+1,12),past=date<new Date(new Date().setHours(0,0,0,0));return `<button ${past?'disabled':''} class="calendar-day ${date.toDateString()===chosen.toDateString()?'selected':''}" data-day="${i+1}" aria-label="${date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}">${i+1}</button>`}).join('')}</div><div class="calendar-foot">Dates displayed in the departure airport’s local time</div>`,'calendar-popover');
          menu.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{display.setMonth(display.getMonth()+Number(b.dataset.month));calendar()});
          menu.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const date=new Date(year,month,Number(b.dataset.day),12);closePopup();document.dispatchEvent(new CustomEvent('ifba:date',{detail:{field:input.getAttribute('aria-label'),date}}))});
        }
        calendar();
      };
    });
  };
  window.animateIFBA = function() {
    if (reduced.matches) return;
    const container = document.querySelector('#app main, #app .hero, #app .home-compact');
    container?.animate([{opacity: .35, transform:'translateY(12px)'},{opacity:1, transform:'translateY(0)'}], {duration:360,easing:'cubic-bezier(.2,.8,.2,1)'});
    document.querySelectorAll('.flight-card, .track-card, .notification, .destination').forEach((card,index) => {
      card.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}], {duration:380, delay:Math.min(index*65,260),easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});
    });
    const forecast = document.querySelector('.chart-plot path[stroke="#007580"]');
    if (forecast) {
      const length=forecast.getTotalLength();
      forecast.animate([{strokeDasharray:`${length} ${length}`,strokeDashoffset:length},{strokeDasharray:`${length} ${length}`,strokeDashoffset:0}], {duration:850,easing:'cubic-bezier(.25,.6,.3,1)'});
    }
    document.querySelector('.recommendation-box')?.animate([{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,delay:120,fill:'backwards',easing:'ease-out'});
  };
})();
