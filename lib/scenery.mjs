// @ts-check
// The drawings that give the page its look: a sunset over the city, and a mixtape. Every update is a song on it.

/** The red bridge over the bay. */
export const SUNSET = `<svg class="scene" viewBox="0 0 700 115" aria-hidden="true"><defs><linearGradient id="sun" x2="0" y2="1"><stop stop-color="#ffe293"/><stop offset="1" stop-color="#ff6680"/></linearGradient><pattern id="win" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 0h5v3H0z" fill="#ffae6888"/></pattern></defs>
<circle cx="453" cy="77" r="66" fill="url(#sun)"/>
<path fill="#772a50" d="M0 95L100 35 164 77 302 45 380 84 469 81 513 65 583 70 676 32 710 84V115H0Z"/>
<path fill="#301f3e" d="M475 95V68H501V41H527V80H544V21H552V11H567V21H575V58H586V31H622V82H643V60H688V48H700V101Z"/>
<path fill="url(#win)" d="M503 48H522V74H503ZM550 24H568V65H550ZM594 36H616V62H594Z"/>
<path fill="#141326" d="M0 110V54H66V74H170V85H215V115Z M484 95V73H511V85H530V68H610V85H643V54H673V76H700V115H486Z"/>
<path stroke="#ffa078" fill="none" stroke-width="1.8" d="M92 79Q155 74 209 21Q274 125 369 21Q435 82 506 81M210 28V78M229 48V78M249 64V78M268 72V78M314 72V78M334 59V78M351 44V78M369 25V78M389 39V78M414 57V78M439 69V78"/>
<path stroke="#f8586b" fill="none" stroke-width="6" d="M209 18V96M369 18V96M68 81L291 78 516 82"/>
<path stroke="#191427" stroke-width="4" fill="none" d="M209 20V98M369 20V98M68 83L291 80 516 84"/>
<path fill="#131224" d="M0 98Q273 83 501 98H700V115H0Z"/><path stroke="#fda470" stroke-linecap="round" stroke-width="2" d="M397 100H455M425 105H489M441 110H464"/>
</svg>`;

/** @param {number} x where the reel sits */
const reel = (x) => `<circle cx="${x}" cy="50" r="10" fill="#3a2422"/><circle cx="${x}" cy="50" r="6.5" fill="#f6eede"/><path class="t-spin" d="M${x - 4.5} 50h9M${x - 2.2} 46.1l4.5 7.8M${x + 2.2} 46.1l-4.5 7.8" stroke="#100d1e" stroke-width="2"/>`;

/** The mixtape above the updates. */
export const TAPE = `<svg class="tape" viewBox="0 0 157 100" aria-hidden="true"><rect x="1" y="1" width="155" height="98" rx="7" fill="#24203c" stroke="#5c5484" stroke-width="2"/><rect x="11" y="9" width="135" height="62" rx="4" fill="#f6eede"/><path d="M11 39h135v5.5H11z" fill="#ff4fd8"/><path d="M11 47.5h135v5.5H11z" fill="#ff9f68"/><path d="M11 56h135v5.5H11z" fill="#45c8e0"/><text x="18" y="29" font-size="14" fill="#24203c">Devlog</text><rect x="38" y="37" width="81" height="26" rx="5" fill="#100d1e"/>${reel(53)}${reel(104)}<path d="M31 99l7-20h81l7 20z" fill="#5c5484"/></svg>`;
