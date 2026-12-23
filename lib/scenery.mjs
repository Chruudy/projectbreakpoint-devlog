// @ts-check
// The drawings that give the page its look: a sunset over the city, and a mixtape. Every update is a song on it.

/** The sunset behind the title. */
export const SUNSET = `<svg class="sky" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="s-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff5f8f"/></linearGradient><clipPath id="s-round"><circle cx="820" cy="300" r="135"/></clipPath></defs>
<g fill="#fff"><circle cx="90" cy="60" r="1.6"/><circle cx="240" cy="110" r="1.2"/><circle cx="350" cy="38" r="1.6"/><circle cx="760" cy="52" r="1.2"/><circle cx="905" cy="120" r="1.6"/><circle cx="1010" cy="40" r="1.2"/><circle cx="1130" cy="96" r="1.6"/></g>
<g class="s-sun"><circle cx="820" cy="300" r="135" fill="url(#s-sun)"/>
<path class="s-bands" clip-path="url(#s-round)" d="M676 268h288v6H676zM676 296h288v9H676zM676 326h288v13H676z"/></g>
<path fill="#6d1f63" d="M0 370V280h70v-34h54v52h48v-92h66v110h44v-66h74v52h52v68zM1200 370V262h-62v-46h-66v78h-52v-30h-48v106z"/>
<path fill="#431449" d="M0 370v-52h110v-40h62v58h70v-34h90v68zM1200 370v-70h-88v32h-70v-56h-58v94z"/>
<path fill="#2b0f45" d="M0 420v-62h1200v62z"/>
<path stroke="#ff9f68" stroke-width="3" stroke-linecap="round" d="M744 372h152M770 386h100M792 400h56"/>
<g fill="#0b0820"><path d="M1092 420c-5-84-1-150 20-206l11 3c-19 58-22 126-15 203z"/><path d="M1118 216c-34-26-70-24-98 8 36-16 66-18 98-8zM1118 216c-20-42-54-58-88-50 38 10 64 24 88 50zM1118 216c6-44 36-64 72-60-30 12-52 30-72 60zM1118 216c36-22 74-14 94 20-32-18-62-22-94-20zM1118 216c30 6 46 32 44 64-12-28-24-46-44-64z"/><path d="M0 420v-16c140-14 280-8 420 0s260 4 380-2 280-8 400 2v16z"/></g></svg>`;

/** @param {number} x where the reel sits */
const reel = (x) => `<circle cx="${x}" cy="50" r="10" fill="#3a2422"/><circle cx="${x}" cy="50" r="6.5" fill="#f6eede"/><path class="t-spin" d="M${x - 4.5} 50h9M${x - 2.2} 46.1l4.5 7.8M${x + 2.2} 46.1l-4.5 7.8" stroke="#100d1e" stroke-width="2"/>`;

/** The mixtape above the updates. */
export const TAPE = `<svg class="tape" viewBox="0 0 157 100" aria-hidden="true"><rect x="1" y="1" width="155" height="98" rx="7" fill="#24203c" stroke="#5c5484" stroke-width="2"/><rect x="11" y="9" width="135" height="62" rx="4" fill="#f6eede"/><path d="M11 39h135v5.5H11z" fill="#ff4fd8"/><path d="M11 47.5h135v5.5H11z" fill="#ff9f68"/><path d="M11 56h135v5.5H11z" fill="#45c8e0"/><text x="18" y="29" font-size="14" fill="#24203c">Devlog</text><rect x="38" y="37" width="81" height="26" rx="5" fill="#100d1e"/>${reel(53)}${reel(104)}<path d="M31 99l7-20h81l7 20z" fill="#5c5484"/></svg>`;
