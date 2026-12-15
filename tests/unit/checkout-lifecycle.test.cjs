const {test}=require('node:test'),assert=require('node:assert/strict');
const {placementOutcome,freezePlacement,nextSends,recoveryOrder,beginSend,afterPlacement,CheckoutAttempts}=require('../../app/features/checkout/request-lifecycle.ts');
const {checkoutFailure}=require('../../app/features/commerce/pricing-contract.ts');
const kind=(error,legacy)=>placementOutcome(checkoutFailure(error),legacy).kind;

test('transport loss, unknown server errors, conflicts and lost sessions never end an attempt (R1)',()=>{
 for(const error of [null,{message:'TypeError: Failed to fetch'},{code:'PGRST301',message:'JWT expired'},{code:'40001'},{code:'40P01'},{code:'55P03'},{code:'25000'},
  {message:'Vui lòng đăng nhập'},{code:'PT001',message:'NOT_ELIGIBLE'},{message:'Tài khoản quản trị không dùng để mua hàng.'},{code:'PT001',message:'QUOTE_REVISION_REQUIRED'},{code:'PT001',message:'CHECKOUT_UNAVAILABLE'},{message:'SYNTHETIC-UNKNOWN'}])
  assert.equal(kind(error),'unknown',JSON.stringify(error));
});
test('a payload mismatch on the same key means an order already exists for it',()=>{
 for(const error of [{code:'PT001',message:'IDEMPOTENCY_PAYLOAD_MISMATCH'},{code:'P0001',message:'IDEMPOTENCY_PAYLOAD_MISMATCH'}])assert.equal(kind(error),'existing_request');
 // place_order_v09 raises QUOTE_REVISION_REQUIRED only when the key already owns a V2 order.
 assert.equal(kind({code:'PT001',message:'QUOTE_REVISION_REQUIRED'},true),'existing_request');
 assert.equal(kind({code:'PT001',message:'QUOTE_REVISION_REQUIRED'},false),'unknown');
});
test('only failures raised after an empty key lookup, or by the identical payload, are confirmed',()=>{
 for(const message of ['QUOTE_CHANGED','TOTAL_CHANGED','OUT_OF_STOCK','QUOTA_NOT_AVAILABLE','BUDGET_NOT_AVAILABLE','EXPIRED','INVALID_ADDRESS','INVALID_CART'])
  assert.equal(kind({code:'PT001',message}),'confirmed_failure',message);
 for(const message of ['Không đủ tồn kho','Tổng tiền thay đổi, vui lòng tính lại','Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu','Thông tin giao hàng không hợp lệ'])
  assert.equal(kind({code:'P0001',message}),'confirmed_failure',message);
});
test('a frozen placement cannot be changed by later cart, coupon or quote edits',()=>{
 const lines=[{id:1,size:'M',color:'#000000',qty:1}];
 const params=freezePlacement({p_request:'synthetic',p_recipient:'R',p_phone:'0900000000',p_address:'Synthetic address',p_note:'',p_lines:lines,p_coupon:'V2',p_expected_total:1,p_quote_revision:'a'.repeat(64)});
 lines[0].qty=9;lines.push({id:2,size:'S',color:'#000000',qty:1});
 assert.deepEqual(params.p_lines,[{id:1,size:'M',color:'#000000',qty:1}]);
 assert.throws(()=>{'use strict';params.p_quote_revision='b'.repeat(64)});assert.throws(()=>{'use strict';params.p_lines[0].qty=2});assert.throws(()=>{'use strict';params.p_lines.push(lines[1])});
 assert.equal(params.p_quote_revision,'a'.repeat(64));
});
// Cart settlement moved to app/features/cart/cart-sync.ts (identity based): see tests/unit/cart-sync.test.cjs.
const build=key=>({p_request:key,p_recipient:'R',p_phone:'0900000000',p_address:'Synthetic address',p_note:'',p_lines:[{id:1,size:'M',color:'#000000',qty:1}],p_coupon:'V2',p_expected_total:1,p_quote_revision:'a'.repeat(64)});
let keys=0;const fresh=()=>'key-'+(++keys);
const noBuild=()=>{throw Error('must not rebuild')};
/** One send of the next payload for this account, ending with `result`. */
const send=(own,uid,result,builder=build)=>{const [p]=nextSends(own,builder,fresh);const sending=beginSend(own,uid,p);return {p,sending,after:afterPlacement(sending,p,result)};};

test('lifecycle: success ends, unambiguous confirmed failure ends, unknown keeps the frozen request',()=>{
 const {p,after:ok}=send(null,'u1',{kind:'success',order:'o1'});assert.match(p.p_request,/^key-/);
 assert.equal(ok.status,'succeeded');assert.equal(ok.order,'o1');
 assert.equal(send(null,'u1',{kind:'confirmed_failure'}).after,null);
 const {p:q,after:unknown}=send(null,'u1',{kind:'unknown'});
 assert.deepEqual({status:unknown.status,uid:unknown.uid,key:unknown.key,ambiguous:unknown.ambiguous,params:unknown.params},{status:'unknown',uid:'u1',key:q.p_request,ambiguous:true,params:q});
 assert.deepEqual(nextSends(unknown,noBuild,fresh),[q]);
 const resent=beginSend(unknown,'u1',q);assert.equal(resent.ambiguous,true);assert.deepEqual(resent.sent,[q]);
});
test('lifecycle: once ambiguous, a key stays reserved after a confirmed failure and the next payload reuses it (N2)',()=>{
 const {p,after:unknown}=send(null,'u1',{kind:'unknown'});
 const reserved=afterPlacement(beginSend(unknown,'u1',p),p,{kind:'confirmed_failure'});
 assert.equal(reserved.status,'reserved');assert.equal(reserved.key,p.p_request);assert.equal(reserved.ambiguous,true);
 const [next]=nextSends(reserved,key=>({...build(key),p_quote_revision:'b'.repeat(64)}),fresh);
 assert.equal(next.p_request,p.p_request);assert.equal(next.p_quote_revision,'b'.repeat(64));
 const sending=beginSend(reserved,'u1',next);assert.deepEqual(sending.sent,[p,next]);
 assert.equal(afterPlacement(sending,next,{kind:'confirmed_failure'}).status,'reserved');
 assert.equal(afterPlacement(sending,next,{kind:'success',order:'o'}).status,'succeeded');
});
test('M2: a mismatch proves an existing order; recovery resends only payloads sent under the key and nothing else ends it',()=>{
 const {p,after:unknown}=send(null,'u1',{kind:'unknown'});
 const reserved=afterPlacement(beginSend(unknown,'u1',p),p,{kind:'confirmed_failure'});
 const [next]=nextSends(reserved,key=>({...build(key),p_expected_total:2}),fresh);
 const existing=afterPlacement(beginSend(reserved,'u1',next),next,{kind:'existing_request'});
 assert.equal(existing.status,'existing');assert.equal(existing.exists,true);
 assert.deepEqual(recoveryOrder(existing,next),[p]);
 assert.deepEqual(nextSends(existing,noBuild,fresh),[next,p]);
 for(const result of [{kind:'confirmed_failure'},{kind:'unknown'},{kind:'existing_request'}])
  assert.equal(afterPlacement(beginSend(existing,'u1',p),p,result).status,'existing',result.kind);
 const recovered=afterPlacement(beginSend(existing,'u1',p),p,{kind:'success',order:'o1'});
 assert.equal(recovered.status,'succeeded');assert.equal(recovered.order,'o1');assert.equal(recovered.params,p);
 // Recovery adds no payload and never changes the key.
 assert.deepEqual(beginSend(existing,'u1',p).sent,[p,next]);assert.equal(beginSend(existing,'u1',p).key,p.p_request);
});
test('M1: attempts are stored per account; another account can neither read, replace nor end them',()=>{
 const store=new CheckoutAttempts();let events=0;store.subscribe(()=>events++);
 const {p:a,after:unknownA}=send(null,'A',{kind:'unknown'});store.update('A',()=>unknownA);
 assert.equal(store.get('B'),null);assert.equal(store.get(undefined),null);
 assert.notEqual(nextSends(store.get('B'),build,fresh)[0].p_request,a.p_request);
 for(const result of [{kind:'confirmed_failure'},{kind:'success',order:'oB'},{kind:'unknown'}]){
  const [b]=nextSends(store.get('B'),build,fresh);
  store.update('B',own=>beginSend(own,'B',b));store.update('B',own=>afterPlacement(own,b,result));
  assert.equal(store.get('A'),unknownA,result.kind);
 }
 assert.deepEqual(nextSends(store.get('A'),noBuild,fresh),[a]);
 assert.throws(()=>store.update('B',()=>unknownA),/own account/);
 assert.equal(store.get('B').uid,'B');
 assert.ok(store.lock('A'));assert.equal(store.lock('A'),false);assert.ok(store.lock('B'));assert.equal(store.isBusy('A'),true);store.unlock('A');assert.equal(store.isBusy('A'),false);
 assert.ok(events>0);
});
test('M1: a payload is never carried into another account\'s attempt',()=>{
 const {p,after:unknownA}=send(null,'A',{kind:'unknown'});
 const b=beginSend(unknownA,'B',freezePlacement(build('key-b')));
 assert.deepEqual(b.sent,[b.params]);assert.equal(b.ambiguous,false);assert.equal(b.exists,false);assert.notEqual(b.key,p.p_request);
});
test('Q1/A2: notices are kept per account until cleared for the orders their owner saw',()=>{
 const store=new CheckoutAttempts();
 store.addNotice('A','o1');store.addNotice('A','o1');store.addNotice('A','o2');
 const list=store.noticesFor('A');assert.deepEqual(list,['o1','o2']);assert.equal(store.noticesFor('A'),list);
 assert.deepEqual(store.noticesFor('B'),[]);assert.deepEqual(store.noticesFor(undefined),[]);
 store.clearNotices('B',['o1']);assert.deepEqual(store.noticesFor('A'),['o1','o2']);
 // A newer attempt of the same account does not drop the notice.
 const [p]=nextSends(null,build,fresh);store.update('A',own=>beginSend(own,'A',p));assert.deepEqual(store.noticesFor('A'),['o1','o2']);
 store.clearNotices('A',['o1']);assert.deepEqual(store.noticesFor('A'),['o2']);store.clearNotices('A',['o2']);assert.deepEqual(store.noticesFor('A'),[]);
});
test('F1: only the displayed own order acknowledges its notice',()=>{
 const {displayedNotice}=require('../../app/features/checkout/request-lifecycle.ts');
 const base={uid:'A',observedUid:'A',routeOrder:'o1',state:'ready',readFor:'A',rows:[{id:'o1',user_id:'A'}],notices:['o1']};
 assert.equal(displayedNotice(base),'o1');
 assert.equal(displayedNotice({...base,state:'loading'}),null,'loading');
 assert.equal(displayedNotice({...base,state:'error'}),null,'error');
 assert.equal(displayedNotice({...base,rows:[]}),null,'not found');
 assert.equal(displayedNotice({...base,routeOrder:'o2',rows:[{id:'o2',user_id:'A'}]}),null,'another order than the notice');
 assert.equal(displayedNotice({...base,routeOrder:null}),null,'orders list, not the order page');
 assert.equal(displayedNotice({...base,rows:[{id:'o1',user_id:'B'}]}),null,'row of another account');
 assert.equal(displayedNotice({...base,rows:[{id:'o1'}]}),null,'row without owner');
 assert.equal(displayedNotice({...base,readFor:'B'}),null,'read made for another account (late response)');
 assert.equal(displayedNotice({...base,readFor:undefined}),null,'no finished read');
 assert.equal(displayedNotice({...base,observedUid:'B'}),null,'session changed');
 assert.equal(displayedNotice({...base,observedUid:undefined}),null,'session unknown');
 assert.equal(displayedNotice({...base,uid:undefined}),null,'signed out');
 assert.equal(displayedNotice({...base,notices:[]}),null,'already acknowledged');
});
test('F1: acknowledging is idempotent and only touches notices',()=>{
 const store=new CheckoutAttempts();const [p]=nextSends(null,build,fresh);
 store.update('A',own=>beginSend(own,'A',p));const attempt=store.get('A');
 store.addNotice('A','o1');store.clearNotices('A',['o1']);store.clearNotices('A',['o1']);
 assert.deepEqual(store.noticesFor('A'),[]);assert.equal(store.get('A'),attempt);
});
