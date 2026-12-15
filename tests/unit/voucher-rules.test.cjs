const {test}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module');
const {parseVoucherRuleResult}=require('../../app/features/commerce/voucher-rules.ts');
const result={code:'ELIGIBLE',can_apply:true,eligible_subtotal:280000,eligible_quantity:2,eligible_variant_ids:['1','3'],currency:'VND',quota_status:'NOT_CONFIGURED',budget_status:'NOT_CONFIGURED',activation_code:null};
test('voucher result keeps the authoritative legacy contract without computing prices',()=>assert.deepEqual(parseVoucherRuleResult(result),result));
test('draft eligibility does not claim quota availability or permission to apply',()=>{const r={...result,can_apply:false,quota_status:'UNVERIFIED',activation_code:'QUOTA_NOT_AVAILABLE'};assert.deepEqual(parseVoucherRuleResult(r),r)});
test('contract rejects false activation and quota/budget claims',()=>{
 for(const patch of [{activation_code:'DRAFT'},{quota_status:'UNVERIFIED'},{budget_status:'UNVERIFIED'},{code:'DISABLED'}])assert.throws(()=>parseVoucherRuleResult({...result,...patch}),/Không thể kiểm tra/);
});
test('contract rejects floating/unsafe/negative money and invalid quantity or identifiers',()=>{
 for(const eligible_subtotal of [-1,0.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>parseVoucherRuleResult({...result,eligible_subtotal}));
 for(const patch of [{eligible_quantity:5001},{eligible_variant_ids:[1]},{currency:'USD'},{code:'SOME_UNKNOWN_RESULT'},{activation_code:'PUBLISHED'}])assert.throws(()=>parseVoucherRuleResult({...result,...patch}));
});
test('published V2 eligibility is accepted only as a non-applying, limit-free backend result (R7)',()=>{
 const published={...result,can_apply:false,activation_code:'PUBLISHED'};assert.deepEqual(parseVoucherRuleResult(published),published);
 for(const patch of [{can_apply:true},{quota_status:'UNVERIFIED'},{budget_status:'UNVERIFIED'},{quota_status:'NOT_EVALUATED'},{activation_code:'published'},{activation_code:'LIVE'}])
  assert.throws(()=>parseVoucherRuleResult({...published,...patch}),/Không thể kiểm tra/);
});
test('contract never carries extra private metadata into the caller',()=>{
 const parsed=parseVoucherRuleResult({...result,owner_user_id:'synthetic-id',coupon_code:'SYNTHETIC-PRIVATE',email:'owner@example.test'});
 assert.deepEqual(Object.keys(parsed).sort(),Object.keys(result).sort());
});
let response,calls=[];const original=Module._load;
Module._load=function(request,parent,...args){if(request==='../../lib/auth' && parent.filename.replace(/\\/g,'/').endsWith('/commerce/service.ts'))return{supabase:{rpc:async(...call)=>{calls.push(call);if(response instanceof Error)throw response;return response}}};return original.call(this,request,parent,...args)};
const {validateVoucherRules}=require('../../app/features/commerce/service.ts');Module._load=original;
test('voucher service forwards only code and cart identifiers to backend validation',async()=>{
 calls=[];response={data:result};const lines=[{id:1,size:'M',color:'#000000',qty:1}];assert.deepEqual(await validateVoucherRules(' OLD10 ',lines),result);assert.deepEqual(calls,[['validate_voucher_rules',{p_code:'OLD10',p_lines:lines}]]);
});
test('voucher service hides both backend errors and transport error details',async()=>{
 for(const fake of [{error:{message:'SYNTHETIC-PRIVATE owner@example.test'}},new Error('SYNTHETIC-PRIVATE')]){response=fake;await assert.rejects(validateVoucherRules('SYNTHETIC',[]),e=>e.message==='Không thể kiểm tra mã ưu đãi lúc này.')}
});
