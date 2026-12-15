// Read by suffix so a reviewed migration version does not leak into test logic.
const fs=require('node:fs'),path=require('node:path');
function read(kind){
 if(!['reference','security'].includes(kind))throw Error('Unsupported Phase 1A migration kind');
 const names=fs.readdirSync('supabase/migrations').filter(n=>n.endsWith('_promotion_v2_phase1a_'+kind+'.sql'));
 if(names.length!==1)throw Error('Expected exactly one Phase 1A '+kind+' migration');
 return fs.readFileSync(path.join('supabase/migrations',names[0]),'utf8');
}
module.exports={read};
