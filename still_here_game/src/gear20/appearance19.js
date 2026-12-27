// Each field is one fixed four-bit digit, plus the cosmetic helm bit.
// Append IDs within a field without renumbering earlier outfits. Reject
// unsupported values rather than applying them to a remote player's rig.
const table={
 weapon:['','hammer','otis_sword','peatcutter_axe','grist_iron_knife','cairnbreaker_maul','houndbane_pike','mirefang_spear','barrowhand_pike'],
 chest:['','jerkin','corded_girdle','sporehide_jerkin'],
 shoulders:['','shoulders','ashmane_mantle'],
 wrists:['','wrists','twinbound_grips','wayfarer_cinch'],
 feet:['','boots','rimeglass_boots'],
 trinket:['','lantern_charm','giltback_lantern']
};
const fields=Object.entries(table);
export function pack(eq){
 let n=eq.helm?1:0;
 for(const [key,list] of fields)n=n*16+Math.max(0,list.indexOf(eq[key]));
 return n;
}
export function unpack(n){
 if(!Number.isSafeInteger(n)||n<0)return;
 const eq={};
 for(let i=fields.length-1;i>=0;i--){
   const [key,list]=fields[i];
   if(n%16>=list.length)return;
   eq[key]=list[n%16];
   n=Math.floor(n/16);
 }
 if(n>1)return;
 eq.helm=!!n;
 return eq;
}
let helm=false;
try{helm=localStorage.getItem('sh_show_helm_19')==='1'}catch{}
export const showHelm=()=>helm;
export function toggleHelm(){
 helm=!helm;
 try{localStorage.setItem('sh_show_helm_19',helm?'1':'0')}catch{}
 window.dispatchEvent(new Event('sh-appearance'));
}
export function outfit(rpg,skills){
 const eq=rpg.getEquipment();
 if(eq.weapon==='otis_sword'&&skills?.getSnapshot().weaponType==='hammer')eq.weapon='hammer';
 eq.helm=helm;
 return eq;
}
