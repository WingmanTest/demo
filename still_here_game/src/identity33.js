// Keep the existing single save slot. Names and class loadouts belong to
// Social and Skills respectively. Only visual choices travel in the look code.
export const key='sh_visage_v1';
export const options={
 origin:['Human','Eryndor'],frame:['Masculine','Feminine'],build:['Lean','Balanced','Powerful'],
 face:['Oval','High cheekbones','Square','Heart','Long'],brow:['Natural','Arched','Straight','Low'],
 skin:['Ivory','Sand','Honey','Bronze','Umber','Ebony','Ash','Dusk'],
 eye:['Hazel','Amber','Fern','Fjord','Violet','Silver','Frost','Rose'],
 hair:['Side part','Cropped','Long','Twin knots','Shaved'],beard:['Clean','Full beard','Goatee','Moustache','Short beard'],
 tone:['Black','Walnut','Copper','Wheat','Ash','Silver','Indigo','Wine'],
 mark:['Unmarked','Starfall','Briar','Sunward','Rime','Pilgrim','Scar'],
 ink:['Ivory','Gold','Copper','Crimson','Jade','Azure','Lilac','Ink'],
 ear:['Short','Swept','Long']
};
export const palettes={
 skin:['ebc9b4','d9a17e','c4895c','a26548','784738','53332e','ae9c9f','796778'],
 dusk:['dfd3ed','c4bfd9','a299bd','8a789f','6d638c','534669','718493','4d566e'],
 eye:['845136','de9337','6fb386','6badce','bc89ff','e2e6fa','8beaff','ea87a2'],
 tone:['211f26','503125','923f25','dda660','9e9083','e6e8f2','393457','702e48'],
 ink:['fff1d1','f7b650','c4774b','99283d','57d7b6','72c5ff','d39dff','332034']
};
export const raceOf=a=>a.origin?'eryndor':'human';
export function initial(origin=0){
 return {origin,frame:0,build:1,face:origin?1:0,brow:0,skin:origin?3:1,eye:origin?4:0,hair:origin?2:0,
  beard:origin?0:1,tone:origin?5:1,mark:origin?1:0,ink:origin?6:7,ear:1};
}
const fields=Object.keys(options);
export function encode(a){
 let n=0;
 for(const k of fields){
   if(!Number.isInteger(a?.[k])||!options[k][a[k]])return null;
   n=n*options[k].length+a[k];
 }
 return n;
}
export function decode(n){
 if(!Number.isSafeInteger(n)||n<0)return null;
 const a={};
 for(let i=fields.length-1;i>=0;i--){
  const k=fields[i],r=options[k].length;a[k]=n%r;n=Math.floor(n/r);
 }
 return n===0?a:null;
}
function read(k){try{return localStorage.getItem(k)}catch{return null}}
function json(k){try{return JSON.parse(read(k))}catch{return null}}
export const savedLook=()=>decode(json(key)?.look);
export function creationDefaults(){
 const name=read('sh_player_name_v1')||read('sh_name')||'';
 return {name:/^(Traveler|Burden|Stonebearer)-\d+$/.test(name)?'':name.slice(0,14),job:json('sh_skills_v1')?.classId||'burden'};
}
export function saveLook(look,identity){
 const n=encode(look);
 if(n===null)throw Error('Choose a valid appearance.');
 const changes=[];
 if(identity){
  const {name,job}=identity;
  if(!/^[A-Za-z][A-Za-z .'-]{1,13}$/.test(name))throw Error('Use 2–14 letters, spaces, dots, hyphens or apostrophes.');
  const skills=json('sh_skills_v1')||{v:1,loadouts:{}};
  changes.push(['sh_name',name],['sh_player_name_v1',name],['sh_skills_v1',JSON.stringify({...skills,classId:job})]);
 }
 changes.push([key,JSON.stringify({look:n})]);
 const undo=[];
 try{
  for(const [k,v] of changes){undo.push([k,localStorage.getItem(k)]);localStorage.setItem(k,v)}
 }catch{
  for(const [k,v] of undo.reverse())try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}
  throw Error('Save failed. Allow device storage and try again.');
 }
}
