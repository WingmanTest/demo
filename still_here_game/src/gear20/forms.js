// Keep inventory icons consistent with weapon families and the saved starter.
export function visualItem(id, skills){
 if(id==='cairnbreaker_maul')return 'hammer';
 if(id==='houndbane_pike'||id==='barrowhand_pike'||id==='mirefang_spear')return 'spear';
 if(id!=='otis_sword')return id;
 // The starter may be in the bag while another weapon is active.
 const starter=skills?.getSnapshot().weaponOverride??((skills?.getClass()??'burden')==='burden'?'hammer':'sword');
 return starter==='hammer'?'hammer':id;
}
export const wearsHide=eq=>eq.chest==='jerkin'||eq.chest==='sporehide_jerkin';
export function showPart(name,key,eq){
 if(key===1)return name.startsWith('Mantle')||!!eq.shoulders;
 if(key===2)return !!eq.feet;
 if(key===3)return !!eq.wrists;
 if(key===4)return !eq.chest||(wearsHide(eq)&&name.startsWith('Steel'));
 return true;
}
