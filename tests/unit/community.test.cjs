const {test}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module');
let response;
const original=Module._load;
Module._load=function(request,parent,...args){
 if(request==='../../lib/auth' && parent.filename.endsWith('community\\service.ts') || request==='../../lib/auth' && parent.filename.endsWith('community/service.ts'))return{supabase:{rpc:async()=>{if(response instanceof Error)throw response;return response}}};
 return original.call(this,request,parent,...args);
};
const {subscribeCommunity}=require('../../app/features/community/service.ts');Module._load=original;
test('community preserves generic verification result without private response fields',async()=>{
 response={data:{status:'verification_required',code:'PRIVATE-SYNTHETIC',used:true}};
 assert.deepEqual(await subscribeCommunity('other@example.test',true),{status:'verification_required'});
});
test('community does not surface raw RPC errors',async()=>{
 response={error:{message:'PRIVATE-SYNTHETIC member@example.test',code:'P0001'}};
 await assert.rejects(subscribeCommunity('member@example.test',true),e=>e.message==='Không thể đăng ký lúc này. Vui lòng thử lại.');
});
test('community does not surface thrown transport details',async()=>{
 response=new Error('PRIVATE-SYNTHETIC member@example.test');
 await assert.rejects(subscribeCommunity('member@example.test',true),e=>e.message==='Không thể đăng ký lúc này. Vui lòng thử lại.');
});
test('community retains verified owner offer contract and explicit consent result',async()=>{
 const offer={code:'SR5-'+'A'.repeat(20),discount_percent:5,used:false};response={data:offer};
 assert.deepEqual(await subscribeCommunity('member@example.test',true),offer);
 response={data:{status:'consent_required'}};assert.deepEqual(await subscribeCommunity('member@example.test',false),{status:'consent_required'});
});
test('community rejects malformed or unavailable backend responses safely',async()=>{
 response={data:{code:'INVALID',discount_percent:99,used:false}};await assert.rejects(subscribeCommunity('member@example.test',true),/Chưa nhận được/);
 response={error:{code:'PGRST202',message:'PRIVATE-SYNTHETIC'}};await assert.rejects(subscribeCommunity('member@example.test',true),/đang được cập nhật/);
});
