// A schematic visible-light path. Angles and line separations are exaggerated.
function drawOptics(mode, sourceColor) {
  const emission = mode === 'emission';
  const absorption = mode === 'absorption';
  const light = emission ? '#ffa1dc' : sourceColor;
  const x = absorption ? 44 : 85;
  const labels = absorption
    ? [[44,'熱光源'],[162,'低溫氫氣'],[268,'狹縫'],[450,'稜鏡'],[692,'光屏']]
    : [[85,emission ? '氫放電管' : '高溫光源'],[268,'狹縫'],[450,'稜鏡'],[692,'光屏']];
  const panel = document.getElementById('optics');
  panel.setAttribute('aria-label', labels.map(([,name]) => name).join(' → '));
  document.getElementById('labels').innerHTML = labels.map(([at,name]) =>
    `<span style="left:${at/7.6}%">${name}</span>`).join('');

  const metal = (cx, y, width, height) => `
    <rect x="${cx-width/2}" y="${y}" width="${width}" height="${height}" rx="3" fill="url(#steel)" stroke="#687995" stroke-width=".8"/>
    <path d="M${cx-width/2+3} ${y+1}h${width-6}" stroke="#eef5ff" opacity=".75"/>`;
  const stand = (cx, y, width) => `
    <ellipse cx="${cx}" cy="203" rx="${width*.75}" ry="6" fill="#010310" opacity=".8" filter="url(#blur)"/>
    ${metal(cx,y,10,192-y)}${metal(cx,186,22,10)}${metal(cx,194,width,9)}
    <path d="M${cx-width/2+2} 201h${width-4}" stroke="#17213a" stroke-width="3"/>`;

  const tube = `
    ${stand(x,151,99)}
    <ellipse cx="85" cy="80" rx="98" ry="111" fill="url(#aura)"/>
    <path id="glassTube" d="M67 25H103v24c0 11-10 11-10 23v25c0 12 10 12 10 23v23H67v-23c0-11 10-11 10-23V72c0-12-10-12-10-23Z"
      fill="url(#pinkGlass)" stroke="#ffd8fd" stroke-width="1.6"/>
    <path id="plasma" d="M85 29V139" stroke="#ff3baf" stroke-width="21" filter="url(#glow)"/>
    <use href="#plasma" stroke-width="7" opacity=".8"/>
    <path d="M85 27V142" stroke="#fff5fb" stroke-width="5"/>
    <path d="M72 32v16q0 5 5 10m-5 76v-13" stroke="white" stroke-width="2" opacity=".88"/>
    ${metal(85,11,42,18)}${metal(85,138,42,18)}
    <path d="M65 24h40M65 144h40" stroke="#121629" stroke-width="3"/>`;

  const lamp = `
    ${stand(x,119,absorption ? 70:96)}
    <circle cx="${x}" cy="77" r="104" fill="url(#aura)"/>
    <circle cx="${x}" cy="77" r="37" fill="${light}" opacity=".22" stroke="white" stroke-width="2"/>
    <circle cx="${x}" cy="77" r="31" fill="url(#hot)"/>
    <path d="M${x-29} 66q5-14 18-17" stroke="white" opacity=".6" fill="none" stroke-width="3"/>
    ${metal(x,109,36,17)}${metal(x,115,38,5)}`;
  const gas = `
    ${stand(162,136,75)}
    <rect x="124" y="26" width="76" height="110" rx="10" fill="#75affb20" stroke="#9acaed" stroke-width="1.5"/>
    <path d="M130 39v78M194 36v88" stroke="#c8f1ff" stroke-width="3" opacity=".5"/>
    ${Array.from({length:25},(_,i) => `<circle cx="${135+(i*39)%55}" cy="${38+(i*23)%86}" r="2.5" fill="#91d6ff"/>`).join('')}
    ${metal(162,22,78,9)}${metal(162,130,78,9)}`;

  const rays = [['#ff4050',113],['#21e4ff',157],['#5366ff',178],['#a060ff',193]];
  function ray(color,y) {
    const start = 102+(y-113)*.13;
    return `<path d="M404 77L${495+(start-102)*.56} ${start}L692 ${y}" stroke="${color}" stroke-width="2.5" fill="none"/>
      <path d="M689 ${y+3}l13-6" stroke="${color}" stroke-width="5"/>`;
  }
  // Each small wedge fans out from the exit face, keeping the colours
  // aligned with the Balmer rays even close to the prism.
  const fan = emission ? '' : Array.from({length:100}, (_,i) => {
    const y = 102+i;
    const edge = 102+(y-113)*.13;
    const x = 495+(edge-102)*.56;
    const hue = i < 11 ? 355 : i < 55 ? (i-11)*4.1 : 180+(i-55)*2.35;
    return `<path d="M404 77L${x} ${edge}L692 ${y}" fill="none" stroke="hsl(${hue} 100% 60%)" stroke-width="1.65"/>`;
  }).join('');
  const split = emission ? rays.map(([color,y]) => ray(color,y)).join('') : `
    ${fan}
    <path d="M689 102l13-6v99l-13 6Z" fill="url(#fan)"/>
    ${absorption ? rays.map(([,y]) => ray('#0e1324',y)).join('') : ''}`;
  panel.innerHTML = `<svg viewBox="0 0 760 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <filter id="blur" x="-60%" y="-200%" width="220%" height="500%"><feGaussianBlur stdDeviation="4"/></filter>
      <filter id="glow" x="-100%" y="-100%" width="300%" height="300%" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="8"/></filter>
      <linearGradient id="steel">
        <stop stop-color="#1a243c"/><stop offset=".1" stop-color="#596985"/><stop offset=".25" stop-color="#adbbd0"/>
        <stop offset=".38" stop-color="#687a99"/><stop offset=".72" stop-color="#28354d"/><stop offset=".92" stop-color="#526180"/><stop offset="1" stop-color="#1b233d"/>
      </linearGradient>
      <linearGradient id="pinkGlass"><stop stop-color="#6b2e6f"/><stop offset=".22" stop-color="#eb78cb"/><stop offset=".5" stop-color="#fff"/><stop offset=".8" stop-color="#e347a1"/><stop offset="1" stop-color="#814379"/></linearGradient>
      <radialGradient id="aura"><stop stop-color="${light}" stop-opacity=".57"/><stop offset=".48" stop-color="${light}" stop-opacity=".16"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
      <radialGradient id="hot"><stop stop-color="#fff"/><stop offset=".68" stop-color="${light}"/><stop offset="1" stop-color="${light}" stop-opacity=".46"/></radialGradient>
      <linearGradient id="crystal" x1="0" y1=".1" x2=".95" y2=".85">
        <stop stop-color="#a6daff" stop-opacity=".77"/><stop offset=".43" stop-color="#7caff6" stop-opacity=".22"/><stop offset=".72" stop-color="#476bb6" stop-opacity=".13"/><stop offset="1" stop-color="#91d3ff" stop-opacity=".64"/>
      </linearGradient>
      <linearGradient id="fan" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="102" y2="201">
        <stop stop-color="#ff2338"/><stop offset=".21" stop-color="#ff722e"/><stop offset=".31" stop-color="#ffe343"/><stop offset=".43" stop-color="#62ff74"/><stop offset=".55" stop-color="#21e4ff"/><stop offset=".76" stop-color="#4656fd"/><stop offset="1" stop-color="#ac41ff"/>
      </linearGradient>
    </defs>
    <path d="M12 204H747" stroke="#34405b"/>
    ${emission ? tube : lamp}
    ${absorption ? gas : ''}
    ${stand(268,144,81)}
    <path d="M244 30l41-13v119l-41 13Z" fill="#3b4a66" stroke="#7b8da9"/>
    <path d="M251 32l39-12v120l-39 12Z" fill="url(#steel)" stroke="#7f90ad"/>
    <path d="M267 42v81" stroke="#090e1a" stroke-width="7"/>
    <path d="M267 43v78" stroke="${light}" stroke-width="2"/>
    <path d="M${x} 77H405" stroke="${light}" stroke-width="14" filter="url(#glow)"/>
    <path d="M${x} 77H405" stroke="${light}" stroke-width="4"/>
    <path class="flow" d="M${x} 77H405" stroke="#fff" stroke-width="2" stroke-dasharray="17 73"/>
    <ellipse cx="454" cy="195" rx="111" ry="9" fill="#080a16" filter="url(#blur)"/>
    <path d="M350 179L379 164H563L534 179Z" fill="#699be468" stroke="#a6ddff"/>
    <path d="M442 14L471 4L563 164L534 179Z" fill="url(#crystal)" stroke="#b7e0ff" stroke-width="1.5"/>
    <path d="M379 164L471 4" stroke="#a9d5ff" opacity=".45"/>
    <path d="M685 88L708 77L714 81V194L691 206L685 203Z" stroke="#899abe" fill="#37415e"/>
    <path d="M685 88L708 77V190L685 203Z" fill="#101729" stroke="#7183a2"/>
    <g id="split">${split}</g>
    ${emission ? '<use href="#split" filter="url(#blur)"/>' : ''}
    <path d="M350 179L442 14L534 179Z" fill="url(#crystal)" stroke="#cbebff" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M363 171L443 26L435 56Z" fill="white" opacity=".62"/>
    <path d="M359 174H523L492 168Z" fill="#d3edff" opacity=".52"/>
    <path d="M453 21L466 15 545 149Z" fill="#a8deff" opacity=".27"/>
    <circle cx="406" cy="77" r="4" fill="white"/>
  </svg>`;
}
