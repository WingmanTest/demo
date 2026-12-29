// Shared between pickup and inventory. No scene or renderer required.
import {ITEMS} from 'sh/rpg';
import {visualItem} from './forms.js?v=19';
// Small inventory glyphs drawn in local coordinates. No second texture sheet.
const art={
 broth:['#ffcd77','#9c4423',`<path d="M8 28 Q10 53 32 53 Q54 53 56 28Z"/><ellipse cx="32" cy="27" rx="24" ry="10" fill="#e1ae70"/><ellipse cx="32" cy="29" rx="20" ry="7" fill="#893216"/><path d="M20 27l7 2 4-4 6 5 8-2M22 21Q16 14 23 8M33 19Q41 13 33 5M10 35Q32 51 54 35" stroke="#ffe2a7" fill="none"/>`],
 salve:['#ead69c','#40876b',`<path d="M24 8H40L38 19H26Z" fill="#ab6943"/><path d="M21 16H43V22H40V26Q58 34 48 52Q32 59 16 52Q6 34 24 26V22H21Z"/><path d="M14 34Q32 38 50 34L48 47Q34 51 16 47Z" fill="#50352f"/><path d="M32 31L39 40L32 51L25 40Z" fill="#e8b55e"/><path d="M20 32l5-4M24 19h15" stroke="#f1ffde"/>`],
 kit:['#ddb882','#89412d',`<path d="M9 22L39 12L55 22L51 47L22 55L7 44Z"/><path d="M9 22L23 31L55 22M23 31L22 55M17 17L32 26L32 52M30 14L44 23L43 49" fill="none" stroke="#49312a" stroke-width="5"/><path d="M28 33l8-2v8l-8 2ZM40 29l8-2v8l-8 2Z" fill="#efba5f"/><path d="M12 27l7 4v14l-7-5Z" fill="#d5c19f"/>`],
 fen_rime:['#dde8ae','#397052',`<path d="M26 42Q6 39 7 15Q19 20 24 29Q17 12 28 5Q38 17 32 32Q38 13 56 10Q54 27 39 35Q51 27 58 36Q45 47 33 44L29 57L20 55Z"/><path d="M27 47L28 15M27 47L49 17M27 43L14 25" fill="none" stroke="#284f3c"/><path d="M20 39L36 43L33 50L19 45Z" fill="#c58c4d"/>`],
 hound_pelt:['#deac81','#744433',`<path d="M9 12L22 16L31 7L41 17L57 12L50 26L43 29L48 40L55 48L40 46L32 58L24 47L9 51L19 32L13 28Z"/><path d="M21 23L32 15L42 24L36 21L40 36L35 33L31 48L26 33L23 38L26 22Z" fill="#522c22"/>`],
 cracked_fang:['#fff7d5','#b59c78',`<path d="M13 10Q30 3 45 15L44 30Q41 50 17 57Q30 42 23 28Z"/><path d="M14 11Q24 20 43 16L45 23L22 26Z" fill="#84654d"/><path d="M39 24L30 31L35 34L28 40M31 31L26 29" fill="none"/>`],
 wire_spool:['#ffcc75','#a35028',`<path d="M10 19L36 8L55 37L26 55Z"/><path d="M16 26L41 15M20 32L45 21M23 38L49 27M26 44L53 33" stroke="#70412c"/><ellipse cx="23" cy="14" rx="17" ry="7" transform="rotate(-24 23 14)"/><ellipse cx="41" cy="46" rx="18" ry="8" transform="rotate(-24 41 46)"/><ellipse cx="41" cy="46" rx="6" ry="3" fill="#302126"/>`],
};
for(const [id,hi,lo] of [['wire_scrap','#edb669','#ab5d35'],['bog_sinew','#de905b','#743225']]){
 art[id]=[hi,lo,`<g fill="none" stroke="url(#${id})" stroke-width="4" transform="rotate(-33 32 32)">`+
 [18,24,30,36,42].map(y=>`<ellipse cx="32" cy="${y}" rx="19" ry="10"/>`).join('')+
 '<path d="M12 42Q4 58 22 56M51 18L55 9"/></g><path d="M26 11L37 10L34 26L28 26Z" fill="#65412a"/>']
}
export function icon(id){
 const [hi,lo,shape]=art[id]||art.kit;
 return `<svg aria-hidden="true" viewBox="0 0 64 64"><defs><linearGradient id="${id}" x2=".65" y2="1"><stop stop-color="${hi}"/><stop offset=".55" stop-color="${lo}"/><stop offset="1" stop-color="#301e1d"/></linearGradient></defs><g fill="url(#${id})" stroke="#271919" stroke-width="1.7" stroke-linejoin="round">${shape}</g></svg>`;
}

export function itemView(rpg,skills){
const data={shoulders:0,jerkin:1,boots:2,hammer:3,wrists:4,lantern_charm:5,otis_sword:6,peatcutter_axe:7,corded_girdle:8,grist_iron_knife:6};
const original={weapon:'hammer',chest:'jerkin',shoulders:'shoulders',wrists:'wrists',feet:'boots',trinket:'lantern_charm'};
const visual=id=>visualItem(id,skills);
// Burden's starter uses a legacy sword ID. Follow the skill engine without changing the save.
const itemLabel=id=>id==='otis_sword'&&visual(id)==='hammer'?'Ward Hammer':ITEMS[id]?.name;
// Profile and stone colours follow the matching weapon meshes in forge19.
const spearHeads={
 houndbane_pike:'<path fill="#c5ccda" d="M32 24L32 3 36 22 32 32 28 22Z M28 32L19 17 22 11 24 19Z M36 32L45 17 42 11 40 19Z"/><path fill="#ffc365" d="M32 22L36 29 32 35 28 29Z"/>',
 mirefang_spear:'<path fill="#e1d2b9" d="M27 30Q36 16 27 4Q46 13 34 31Z"/><path fill="#52b8a0" d="M28 20L21 33 24 22Z M37 23L43 33 42 20Z M32 23L36 29 31 35 28 30Z"/>',
 barrowhand_pike:'<path fill="#9393ad" d="M32 3L37 15 43 22 37 21 45 30 37 27 42 36 32 30 22 36 27 27 19 30 27 21 21 22 27 15Z"/><path fill="#be9af5" d="M32 12L36 25 32 32 28 25Z"/>'
};
function tile(id,empty=false){
 if(spearHeads[id])return '<i class="tile"><svg aria-hidden="true" viewBox="0 0 64 64" style="width:100%;background:#100e14"><g transform="rotate(45 32 32) translate(0 -7)" stroke="#ede3d9" stroke-width=".65"><path d="M32 31V75" stroke="#875334" stroke-width="5"/><path d="M31 31V75" stroke="#d89e66" stroke-width="1.3"/><path d="M28 36h8m-8 4h8m-8 29h8" stroke="#e1b772" stroke-width="2"/>'+spearHeads[id]+'</g></svg></i>';
 const n=data[visual(id)]??data[original[ITEMS[id]?.slot]]??0;return '<i class="tile '+(empty?'empty':id)+'"><i class="icon" style="--x:'+(n%3*50)+'%;--y:'+Math.floor(n/3)*50+'%"></i></i>';
}
function comparison(id) {
 const next=rpg.previewEquip(id), result=[];
 if(!next)return result;
 const now=rpg.getStats();
 for(const [key,title] of Object.entries({attack:'Attack',defense:'Defense',maxHp:'Max HP',critChance:'Crit'})){
   const fmt=n=>key==='critChance'?+(n*100).toFixed(2)+'%':String(n);
   if(fmt(next[key])!==fmt(now[key]))result.push({
     text:title+' '+fmt(now[key])+' → '+fmt(next[key]), gain:next[key]>now[key]
   });
 }
 return result;
}
return {tile, visual, itemLabel, comparison, original};
}
