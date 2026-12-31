import type { Palette } from '../types';

const svgToDataUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s{2,}/g, ' ').trim())}`;

/** A mid-century sun sinking behind two ridges. */
export function solsticeArt(p: Palette): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 580">
      <defs>
        <clipPath id="sun-cut"><circle cx="350" cy="246" r="178"/></clipPath>
      </defs>
      <circle cx="350" cy="246" r="228" fill="none" stroke="${p.ink}" stroke-opacity=".13" stroke-width="1.3" stroke-dasharray="2 9"/>
      <circle cx="350" cy="246" r="202" fill="none" stroke="${p.ink}" stroke-opacity=".09" stroke-width="1"/>
      <circle cx="350" cy="246" r="178" fill="${p.accent}"/>
      <g clip-path="url(#sun-cut)" fill="${p.bg}">
        <rect x="150" y="288" width="400" height="7" rx="3.5"/>
        <rect x="150" y="313" width="400" height="12" rx="6"/>
        <rect x="150" y="344" width="400" height="18" rx="9"/>
        <rect x="150" y="382" width="400" height="26" rx="13"/>
        <rect x="150" y="427" width="400" height="38" rx="19"/>
      </g>
      <g fill="none" stroke="${p.ink}" stroke-width="2.4" stroke-linecap="round" opacity=".85">
        <path d="M128 148 q 13 -13 26 0 q 13 -13 26 0"/>
        <path d="M532 112 q 10 -10 20 0 q 10 -10 20 0"/>
        <path d="M486 158 q 7 -7 14 0 q 7 -7 14 0"/>
      </g>
      <path d="M0 446 C 108 382 210 388 318 432 C 424 476 546 446 700 378 L 700 580 L 0 580 Z" fill="${p.deep}"/>
      <path d="M0 446 C 108 382 210 388 318 432 C 424 476 546 446 700 378" fill="none" stroke="${p.bg}" stroke-opacity=".38" stroke-width="1.6"/>
      <path d="M0 504 C 140 458 262 508 398 494 C 520 481 612 448 700 464 L 700 580 L 0 580 Z" fill="${p.ink}"/>
      <path d="M0 504 C 140 458 262 508 398 494 C 520 481 612 448 700 464" fill="none" stroke="${p.accent}" stroke-width="2.6" opacity=".9"/>
      <g fill="${p.bg}" opacity=".5">
        <circle cx="92" cy="534" r="2.6"/><circle cx="118" cy="548" r="1.7"/><circle cx="588" cy="528" r="2.2"/>
        <circle cx="612" cy="542" r="1.6"/><circle cx="542" cy="548" r="2"/>
      </g>
    </svg>
  `);
}

/** A sweeping botanical branch with bold, veined leaves. */
export function botanicaArt(p: Palette): string {
  const bez = (t: number) => {
    const u = 1 - t;
    const x = u * u * u * 120 + 3 * u * u * t * 250 + 3 * u * t * t * 330 + t * t * t * 590;
    const y = u * u * u * 562 + 3 * u * u * t * 486 + 3 * u * t * t * 264 + t * t * t * 66;
    const dx = 3 * u * u * (250 - 120) + 6 * u * t * (330 - 250) + 3 * t * t * (590 - 330);
    const dy = 3 * u * u * (486 - 562) + 6 * u * t * (264 - 486) + 3 * t * t * (66 - 264);
    return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
  };

  const leafPath = 'M0 0 C 30 -50 112 -54 165 -6 C 168 -3 168 3 165 6 C 112 54 30 50 0 0 Z';
  const leaves = [
    { t: 0.14, side: 1, scale: 1.12, fill: p.accent, line: 'none', vein: p.bg },
    { t: 0.25, side: -1, scale: 1.02, fill: p.deep, line: 'none', vein: p.bg },
    { t: 0.39, side: 1, scale: 1.05, fill: p.tint, line: p.ink, vein: p.deep },
    { t: 0.52, side: -1, scale: 0.96, fill: p.accent, line: 'none', vein: p.bg },
    { t: 0.65, side: 1, scale: 0.9, fill: p.deep, line: 'none', vein: p.bg },
    { t: 0.77, side: -1, scale: 0.8, fill: p.accent, line: 'none', vein: p.bg },
    { t: 0.88, side: 1, scale: 0.7, fill: p.tint, line: p.ink, vein: p.deep },
  ];

  const leafMarkup = leaves
    .map((leaf) => {
      const pt = bez(leaf.t);
      const rot = pt.angle + leaf.side * 47;
      const stroke = leaf.line === 'none' ? '' : `stroke="${leaf.line}" stroke-width="2.2" stroke-opacity=".55"`;
      return `
        <g transform="translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${leaf.scale})">
          <path d="${leafPath}" fill="${leaf.fill}" ${stroke}/>
          <g fill="none" stroke="${leaf.vein}" stroke-linecap="round">
            <path d="M8 0 C 56 -5 110 -3 156 0" stroke-width="3" stroke-opacity=".82"/>
            <path d="M50 -2 L 74 -25 M 50 2 L 74 25 M 86 -3 L 108 -24 M 86 3 L 108 24 M 118 -2 L 132 -15 M 118 2 L 132 15" stroke-width="1.8" stroke-opacity=".5"/>
          </g>
        </g>`;
    })
    .join('');

  const tip = bez(0.985);
  const sprout = bez(0.68);

  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 580">
      <circle cx="356" cy="296" r="234" fill="${p.tint}" opacity=".82"/>
      <g fill="none" stroke="${p.deep}" stroke-opacity=".22" stroke-width="1.3">
        <circle cx="356" cy="296" r="264" stroke-dasharray="2 10"/>
        <path d="M96 232 C 170 142 300 108 434 142"/>
        <path d="M454 430 C 548 402 620 330 632 250"/>
      </g>
      <path d="M120 562 C 250 486 330 264 590 66" fill="none" stroke="${p.ink}" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M120 562 C 250 486 330 264 590 66" fill="none" stroke="${p.accent}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="14 11" opacity=".7"/>
      ${leafMarkup}
      <g transform="translate(${tip.x.toFixed(1)} ${tip.y.toFixed(1)}) rotate(${tip.angle.toFixed(1)}) scale(.7)">
        <path d="${leafPath}" fill="${p.deep}"/>
        <path d="M8 0 C 56 -5 110 -3 156 0" fill="none" stroke="${p.bg}" stroke-width="3" stroke-opacity=".8" stroke-linecap="round"/>
      </g>
      <g>
        <path d="M${sprout.x.toFixed(1)} ${sprout.y.toFixed(1)} C ${(sprout.x + 78).toFixed(1)} ${(sprout.y - 4).toFixed(1)} ${(sprout.x + 108).toFixed(1)} ${(sprout.y + 36).toFixed(1)} ${(sprout.x + 118).toFixed(1)} ${(sprout.y + 64).toFixed(1)}" fill="none" stroke="${p.ink}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="${(sprout.x + 122).toFixed(1)}" cy="${(sprout.y + 72).toFixed(1)}" r="10" fill="${p.accent}"/>
        <circle cx="${(sprout.x + 104).toFixed(1)}" cy="${(sprout.y + 88).toFixed(1)}" r="6.5" fill="${p.deep}"/>
      </g>
      <g fill="${p.accent}">
        <circle cx="176" cy="148" r="4.5"/><circle cx="204" cy="124" r="2.6"/><circle cx="590" cy="462" r="3.6"/>
      </g>
    </svg>
  `);
}

/** A lighthouse beam sweeping over quiet water. */
export function harborArt(p: Palette): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 580">
      <circle cx="350" cy="300" r="250" fill="${p.tint}" opacity=".85"/>
      <circle cx="520" cy="150" r="54" fill="${p.bg}" stroke="${p.ink}" stroke-opacity=".25" stroke-width="1.4"/>
      <path d="M300 470 L 322 196 L 378 196 L 400 470 Z" fill="${p.bg}" stroke="${p.ink}" stroke-width="2.2"/>
      <path d="M312 330 L 388 330 L 392 372 L 308 372 Z" fill="${p.accent}"/>
      <path d="M318 240 L 382 240 L 385 276 L 315 276 Z" fill="${p.deep}" opacity=".75"/>
      <rect x="314" y="160" width="72" height="38" rx="4" fill="${p.ink}"/>
      <path d="M350 150 L 392 160 L 308 160 Z" fill="${p.accent}"/>
      <circle cx="350" cy="179" r="9" fill="${p.bg}"/>
      <path d="M359 172 L 640 96 L 640 250 Z" fill="${p.accent}" opacity=".22"/>
      <path d="M341 172 L 60 96 L 60 250 Z" fill="${p.accent}" opacity=".22"/>
      <path d="M0 470 C 120 452 220 486 350 470 C 480 454 590 486 700 468 L 700 580 L 0 580 Z" fill="${p.deep}"/>
      <g stroke="${p.bg}" stroke-opacity=".45" stroke-width="2" stroke-linecap="round">
        <path d="M70 506 h 70"/><path d="M180 530 h 50"/><path d="M470 512 h 80"/><path d="M560 540 h 60"/><path d="M300 548 h 60"/>
      </g>
      <path d="M0 470 C 120 452 220 486 350 470 C 480 454 590 486 700 468" fill="none" stroke="${p.ink}" stroke-width="2"/>
    </svg>
  `);
}

/** Paper lanterns rising into the evening sky. */
export function lanternArt(p: Palette): string {
  const lantern = (x: number, y: number, s: number, fill: string) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 -34 h 16"/><ellipse cx="0" cy="0" rx="30" ry="38" fill="${fill}"/><path d="M-26 -14 Q 0 -6 26 -14 M-30 0 H 30 M-26 14 Q 0 6 26 14" stroke="${p.bg}" stroke-opacity=".55" stroke-width="2" fill="none"/><path d="M-7 38 h 14 v 8 h -14 Z" fill="${p.ink}"/><path d="M0 46 v 22" stroke="${p.ink}" stroke-width="1.6"/></g>`;
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 580">
      <rect x="0" y="0" width="700" height="580" fill="${p.tint}" opacity=".6"/>
      <circle cx="350" cy="470" r="210" fill="${p.accent}" opacity=".14"/>
      ${lantern(350, 250, 1.6, p.accent)}
      ${lantern(190, 170, 1, p.deep)}
      ${lantern(520, 140, 0.9, p.deep)}
      ${lantern(120, 360, 0.7, p.accent)}
      ${lantern(590, 330, 0.75, p.accent)}
      ${lantern(270, 90, 0.55, p.ink)}
      ${lantern(450, 70, 0.5, p.ink)}
      <g fill="${p.ink}" opacity=".35">
        <circle cx="80" cy="80" r="2"/><circle cx="640" cy="60" r="2"/><circle cx="610" cy="220" r="1.6"/><circle cx="60" cy="250" r="1.6"/><circle cx="400" cy="150" r="1.4"/>
      </g>
      <path d="M0 520 C 160 490 300 540 440 512 C 540 492 620 520 700 506 L 700 580 L 0 580 Z" fill="${p.ink}"/>
    </svg>
  `);
}

/** Rows of fruit trees under a low sun. */
export function orchardArt(p: Palette): string {
  const tree = (x: number, y: number, s: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="0" width="8" height="34" fill="${p.ink}"/><circle cx="0" cy="-14" r="30" fill="${p.deep}"/><circle cx="-16" cy="-4" r="18" fill="${p.deep}"/><circle cx="17" cy="-6" r="19" fill="${p.deep}"/><g fill="${p.accent}"><circle cx="-10" cy="-20" r="3.4"/><circle cx="9" cy="-8" r="3.4"/><circle cx="2" cy="-30" r="3"/></g></g>`;
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 580">
      <circle cx="350" cy="330" r="120" fill="${p.accent}"/>
      <circle cx="350" cy="330" r="150" fill="none" stroke="${p.accent}" stroke-opacity=".3" stroke-width="1.4"/>
      <path d="M0 360 C 160 320 300 372 460 344 C 560 326 640 350 700 338 L 700 580 L 0 580 Z" fill="${p.tint}"/>
      ${tree(110, 372, 1.1)}${tree(250, 366, 1)}${tree(450, 368, 1.05)}${tree(590, 362, 1.1)}
      <path d="M0 430 C 180 400 340 446 520 418 C 600 406 660 420 700 414 L 700 580 L 0 580 Z" fill="${p.deep}" opacity=".35"/>
      ${tree(60, 470, 1.6)}${tree(220, 478, 1.5)}${tree(380, 472, 1.55)}${tree(540, 480, 1.5)}${tree(670, 470, 1.6)}
      <path d="M0 540 L 700 540 L 700 580 L 0 580 Z" fill="${p.ink}"/>
    </svg>
  `);
}

/** Layered ridgelines under a high sun. */
export function atlasArt(p: Palette): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 580">
      <circle cx="352" cy="292" r="242" fill="${p.tint}" opacity=".8"/>
      <circle cx="466" cy="176" r="92" fill="${p.accent}"/>
      <circle cx="466" cy="176" r="116" fill="none" stroke="${p.accent}" stroke-opacity=".32" stroke-width="1.4" stroke-dasharray="2 9"/>
      <g fill="none" stroke="${p.ink}" stroke-opacity=".16" stroke-width="1.3">
        <path d="M86 196 C 140 150 198 142 252 154"/>
        <path d="M108 234 C 152 200 196 194 238 202"/>
        <path d="M540 320 C 586 312 622 292 650 262"/>
      </g>
      <g fill="none" stroke="${p.ink}" stroke-width="2.4" stroke-linecap="round" opacity=".8">
        <path d="M152 108 q 11 -11 22 0 q 11 -11 22 0"/>
        <path d="M206 138 q 7 -7 14 0 q 7 -7 14 0"/>
      </g>
      <path d="M-10 462 L 146 274 L 218 342 L 312 214 L 432 372 L 522 292 L 712 468 L 712 580 L -10 580 Z" fill="${p.deep}" opacity=".5"/>
      <path d="M312 214 L 336 246 L 320 239 L 308 258 L 294 241 L 280 247 Z" fill="${p.bg}" opacity=".8"/>
      <path d="M146 274 L 166 300 L 153 294 L 144 309 L 133 296 L 122 300 Z" fill="${p.bg}" opacity=".65"/>
      <path d="M-10 522 L 136 346 L 226 430 L 362 282 L 486 444 L 574 364 L 712 524 L 712 580 L -10 580 Z" fill="${p.deep}"/>
      <path d="M362 282 L 390 320 L 371 311 L 357 334 L 340 314 L 322 322 Z" fill="${p.bg}" opacity=".9"/>
      <path d="M136 346 L 158 375 L 143 368 L 132 388 L 118 371 L 106 376 Z" fill="${p.bg}" opacity=".75"/>
      <path d="M-10 580 L 112 468 L 218 534 L 336 430 L 470 548 L 566 482 L 712 580 Z" fill="${p.ink}"/>
      <path d="M336 430 L 364 580 L 332 580 C 338 538 318 494 288 468 Z" fill="${p.accent}" opacity=".9"/>
      <path d="M336 430 C 322 468 302 498 288 468" fill="none" stroke="${p.bg}" stroke-opacity=".35" stroke-width="1.4"/>
      <g fill="${p.bg}" opacity=".55">
        <circle cx="88" cy="522" r="2.4"/><circle cx="602" cy="520" r="2.2"/><circle cx="628" cy="544" r="1.5"/><circle cx="116" cy="550" r="1.6"/>
      </g>
    </svg>
  `);
}
