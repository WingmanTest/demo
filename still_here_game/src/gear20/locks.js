// Device-local protection follows an item ID between bag and equipment.
// Quest items and worn gear retain their independent sale restrictions.
const key='sh_protected35';
let locks=new Set();
try{
 const rows=JSON.parse(localStorage.getItem(key)||'[]');
 if(Array.isArray(rows))locks=new Set(rows.filter(k=>typeof k==='string'));
}catch{}
export const protectedItem=id=>locks.has(id);
export function toggleProtection(id){
 if(locks.has(id))locks.delete(id);else locks.add(id);
 try{localStorage.setItem(key,JSON.stringify([...locks]))}catch{}
 return locks.has(id);
}
