const {test}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module');
const {parseCheckoutQuote,checkoutFailure}=require('../../app/features/commerce/pricing-contract.ts');
const legacy={subtotal:300,discount:30,shipping_fee:30000,total:30270};
const q={...legacy,quote_version:2,currency:'VND',eligible_subtotal:300,eligible_quantity:2,merchandise_total:270,
 lines:[{product_id:1,variant_id:'1',size:'M',color:'#000000',quantity:1,base_price:200,unit_price:200,line_subtotal:200,eligible:true,discount:20,line_total:180},
 {product_id:2,variant_id:'2',size:'M',color:'#000000',quantity:1,base_price:100,unit_price:100,line_subtotal:100,eligible:true,discount:10,line_total:90}],
 voucher_status:'APPLIED',reason:'ELIGIBLE',quota_status:'AVAILABLE',budget_status:'NOT_CONFIGURED',rules_revision:'a'.repeat(64),pricing_revision:'b'.repeat(64),evaluated_at:'2026-12-12T00:01:00Z',expires_at:'2026-12-12T00:05:00Z'};
test('checkout parser preserves V1 and accepts authoritative V2 without exposing private fields',()=>{
 assert.deepEqual(parseCheckoutQuote({...legacy,owner_user_id:'synthetic'}),legacy);
 assert.deepEqual(parseCheckoutQuote({...q,rule_snapshot:{coupon_code:'SYNTHETIC'},owner_user_id:'synthetic'}),q);
});
test('pricing parser rejects unsafe money, floating values and inconsistent totals',()=>{
 for(const patch of [{total:1},{discount:-1},{subtotal:0.5},{total:Number.MAX_SAFE_INTEGER+1},{quote_version:3}])assert.throws(()=>parseCheckoutQuote({...q,...patch}));
});
test('pricing parser enforces allocation totals and zero discounts on ineligible lines',()=>{
 for(const lines of [[{...q.lines[0],discount:0,line_total:200},q.lines[1]],[{...q.lines[0],eligible:false},q.lines[1]],
 [q.lines[0],{...q.lines[1],variant_id:'1'}],[q.lines[0],{...q.lines[1],variant_id:'9223372036854775808'}]])assert.throws(()=>parseCheckoutQuote({...q,lines}));
});
test('pricing parser rejects unreserved availability claims, missing revision and invalid expiry',()=>{
 for(const patch of [{quota_status:'UNVERIFIED'},{budget_status:'UNVERIFIED'},{pricing_revision:''},{expires_at:q.evaluated_at},{expires_at:'invalid'},{eligible_subtotal:301},{eligible_quantity:3}])assert.throws(()=>parseCheckoutQuote({...q,...patch}));
});
test('checkout error contract maps business/conflict errors and hides arbitrary backend details',()=>{
 assert.equal(checkoutFailure({code:'PT001',message:'QUOTE_CHANGED'}).reason,'QUOTE_CHANGED');
 for(const code of ['40P01','40001','55P03'])assert.equal(checkoutFailure({code}).reason,'TRANSACTION_CONFLICT');
 const failed=checkoutFailure({message:'SYNTHETIC-PRIVATE owner@example.test',details:'secret'});assert.equal(failed.reason,'CHECKOUT_UNAVAILABLE');assert.equal(failed.refreshQuote,false);assert.ok(!JSON.stringify(failed).includes('SYNTHETIC'));
 assert.equal(checkoutFailure({message:'Mã ưu đãi cộng đồng này đã được sử dụng.'}).message,'Mã ưu đãi cộng đồng này đã được sử dụng.');
});
let response,calls=[],headers=[],session=null;const original=Module._load;
Module._load=function(request,parent,...args){if(request==='../../lib/auth'&&parent.filename.replace(/\\/g,'/').endsWith('/checkout/service.ts'))return{supabase:{auth:{getSession:async()=>{if(session instanceof Error)throw session;return{data:{session}}}},rpc:(...call)=>{calls.push(call);const result=(async()=>{if(response instanceof Error)throw response;return response})();result.setHeader=(name,value)=>{headers.push([name,value]);return result};return result}}};return original.call(this,request,parent,...args)};
const {quoteCheckout,placeOrder,accessTokenFor}=require('../../app/features/checkout/service.ts');Module._load=original;
const params={p_request:'synthetic-key',p_recipient:'Synthetic',p_phone:'0900000000',p_address:'Synthetic address',p_note:'',p_lines:[{id:1,size:'M',color:'#000000',qty:1}],p_coupon:'SYNTHETIC',p_expected_total:30270};
test('checkout service parses quote RPC and forwards only existing selection fields',async()=>{calls=[];response={data:q,error:null};assert.deepEqual((await quoteCheckout({p_lines:params.p_lines,p_coupon:params.p_coupon})).data,q);assert.deepEqual(calls,[['quote_checkout',{p_lines:params.p_lines,p_coupon:params.p_coupon}]]);});
test('checkout service preserves legacy RPC and routes revision-aware orders to real V2 RPC',async()=>{calls=[];response={data:'synthetic-order',error:null};await placeOrder({...params,p_quote_revision:undefined});await placeOrder({...params,p_quote_revision:q.pricing_revision});assert.deepEqual(calls,[['place_order_v09',params],['place_order_v2',{...params,p_quote_revision:q.pricing_revision}]]);});
test('checkout transport failure retains retry contract while business errors request a new quote',async()=>{response=new Error('SYNTHETIC-SECRET');const failed=await placeOrder(params);assert.equal(failed.error.refreshQuote,false);assert.ok(!JSON.stringify(failed).includes('SYNTHETIC-SECRET'));response={error:{code:'PT001',message:'BUDGET_NOT_AVAILABLE'}};assert.equal((await placeOrder(params)).error.refreshQuote,true);response={data:{...q,total:1},error:null};assert.equal((await quoteCheckout({p_lines:[],p_coupon:''})).error.reason,'CHECKOUT_UNAVAILABLE');});
test('private/unknown legacy denial maps to the same invalid-code contract without leaking error codes',()=>{assert.equal(checkoutFailure({message:'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu'}).reason,'INVALID_CODE');assert.equal(checkoutFailure({code:'SYNTHETIC-SECRET',message:'unknown'}).code,'');});
test('M1: an order is authorized only by a session verified to belong to the sending account',async()=>{
 session={user:{id:'account-a'},access_token:'token-a'};assert.equal(await accessTokenFor('account-a'),'token-a');assert.equal(await accessTokenFor('account-b'),null);
 session=null;assert.equal(await accessTokenFor('account-a'),null);session=new Error('SYNTHETIC-STORAGE');assert.equal(await accessTokenFor('account-a'),null);
 calls=[];headers=[];response={data:'synthetic-order',error:null};
 assert.equal((await placeOrder(params,'token-a')).data,'synthetic-order');assert.deepEqual(headers,[['Authorization','Bearer token-a']]);assert.deepEqual(calls,[['place_order_v09',params]]);
 headers=[];await placeOrder(params);assert.deepEqual(headers,[]);
});
