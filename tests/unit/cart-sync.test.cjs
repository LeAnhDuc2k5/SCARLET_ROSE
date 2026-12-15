const {test}=require('node:test'),assert=require('node:assert/strict');
const {CustomerCarts,keepUnchanged,mergeLoaded,withoutLines,SAVE_DEBOUNCE_MS}=require('../../app/features/cart/cart-sync.ts');

const M={id:1,size:'M',color:'#000',qty:1},S={id:1,size:'S',color:'#000',qty:1},L={id:2,size:'L',color:'#000',qty:1};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
/** A store with scripted backend calls and a manual timer queue. */
function harness({session='A'}={}){
 const h={session,loads:[],saves:[],timers:[],backend:{A:{cart:[M],wishlist:[7]},B:{cart:[L],wishlist:[]}}};
 h.store=new CustomerCarts({
  tokenFor:async uid=>h.session===uid?'token-'+uid:null,
  load:(uid,token)=>{const d=deferred();h.loads.push({uid,token,...d});return d.promise;},
  save:(uid,snapshot,token)=>{const d=deferred();h.saves.push({uid,token,snapshot,...d});return d.promise;},
  schedule:(run,ms)=>{const timer={run,ms,live:true};h.timers.push(timer);return ()=>{timer.live=false;};},
 });
 h.fire=async()=>{const due=h.timers.filter(t=>t.live);h.timers=[];for(const t of due){t.live=false;t.run();}await tick();};
 h.ready=async uid=>{h.store.open(uid,lines=>lines);await tick();const l=h.loads.find(x=>x.uid===uid&&!x.done);l.done=true;l.resolve(structuredClone(h.backend[uid]));await tick();};
 return h;
}

test('keepUnchanged keeps objects of semantic no-ops but not of real edits (A5)',()=>{
 const cart=[M,S];
 assert.equal(keepUnchanged(cart,[{...M},S]),cart);
 const edited=keepUnchanged(cart,[{...M,qty:2},S]);assert.notEqual(edited[0],M);assert.equal(edited[1],S);
 const removed=keepUnchanged(cart,[S]);assert.equal(removed[0],S);assert.equal(removed.length,1);
 const readded=keepUnchanged([S],[S,{...M}]);assert.equal(readded[0],S);assert.notEqual(readded[1],M);
});
test('mergeLoaded reuses current objects one for one and nothing historical (A6)',()=>{
 const cart=[M,S];assert.equal(mergeLoaded(cart,[{...M},{...S}]),cart);
 const merged=mergeLoaded(cart,[{...S},{...L}]);assert.equal(merged[0],S);assert.notEqual(merged[1],L);
 assert.notEqual(mergeLoaded([S],[{...M}])[0],M);
});
test('withoutLines removes only the captured objects and keeps the array when nothing matches (N3, I13)',()=>{
 const cart=[M,S];assert.deepEqual(withoutLines(cart,[M]),[S]);
 assert.equal(withoutLines(cart,[{...M}]),cart);
 const edited=[{...M,qty:2},S];assert.equal(withoutLines(edited,[M]),edited);
});

test('loads and saves only with a token of the cart\'s own account (I7)',async()=>{
 const h=harness();await h.ready('A');
 assert.equal(h.loads[0].token,'token-A');assert.deepEqual(h.store.get('A').cart,[M]);assert.equal(h.store.get('A').status,'ready');
 assert.equal(h.saves.length,0,'a freshly loaded cart is not written back');
 h.store.mutate('A',c=>({cart:[...c.cart,S]}));h.session='B';await h.fire();
 assert.equal(h.saves.length,0,'no write of A under B');assert.equal(h.store.get('A').rev,1);assert.equal(h.store.get('A').persistedRev,0);
 h.session='A';h.store.open('A',l=>l);await h.fire();
 assert.equal(h.saves.length,1);assert.equal(h.saves[0].token,'token-A');assert.deepEqual(h.saves[0].snapshot.cart,[M,S]);
});
test('changes survive without any mounted view and are written debounced, serialized, newest snapshot first (I8, I9)',async()=>{
 const h=harness();await h.ready('A');
 h.store.mutate('A',c=>({cart:[{...M,qty:2}]}));
 assert.equal(h.timers.at(-1).ms,SAVE_DEBOUNCE_MS);
 await h.fire();assert.equal(h.saves.length,1);
 h.store.mutate('A',c=>({cart:[{...M,qty:3}]}));await h.fire();
 assert.equal(h.saves.length,1,'one write in flight per account');
 h.saves[0].resolve(true);await tick();assert.equal(h.store.get('A').persistedRev,1);
 await h.fire();assert.equal(h.saves.length,2);assert.equal(h.saves[1].snapshot.cart[0].qty,3);
 h.saves[1].resolve(true);await tick();assert.equal(h.store.get('A').persistedRev,2);assert.equal(h.store.get('A').writing,false);
});
test('a failed or lost write is retried with backoff until acknowledged',async()=>{
 const h=harness();await h.ready('A');
 h.store.mutate('A',()=>({cart:[{...M,qty:2}]}));await h.fire();
 h.saves[0].resolve(false);await tick();assert.equal(h.store.get('A').saveError,true);assert.equal(h.timers.at(-1).ms,1000);
 await h.fire();h.saves[1].reject(new Error('lost'));await tick();assert.equal(h.timers.at(-1).ms,2000);
 await h.fire();h.saves[2].resolve(true);await tick();
 assert.equal(h.store.get('A').saveError,false);assert.equal(h.store.get('A').persistedRev,1);assert.deepEqual(h.saves[2].snapshot.cart,[{...M,qty:2}]);
});
test('backend snapshots never replace dirty, in-flight or concurrently changed carts; older loads lose (I10, A6)',async()=>{
 const h=harness();await h.ready('A');
 h.store.mutate('A',()=>({cart:[{...M,qty:2}]}));h.store.open('A',l=>l);await tick();
 assert.equal(h.loads.length,1,'a dirty cart is not reloaded');
 await h.fire();h.saves.forEach(s=>s.resolve(true));await tick();
 h.store.open('A',l=>l);h.store.open('A',l=>l);await tick();assert.equal(h.loads.length,2,'one refresh at a time');
 h.store.mutate('A',()=>({cart:[{...M,qty:5}]}));
 h.loads[1].resolve({cart:[M],wishlist:[7]});await tick();
 assert.equal(h.store.get('A').cart[0].qty,5,'a load that started before a change is discarded');
});
test('a refresh of a clean cart keeps identities and a failed refresh keeps the usable cart',async()=>{
 const h=harness();await h.ready('A');const before=h.store.get('A');
 h.store.open('A',l=>l);await tick();h.loads[1].resolve({cart:[{...M}],wishlist:[7]});await tick();
 assert.equal(h.store.get('A'),before);
 h.store.open('A',l=>l);await tick();h.loads[2].reject(new Error('down'));await tick();
 assert.equal(h.store.get('A').status,'ready');assert.equal(h.store.get('A').cart,before.cart);
});
test('settlement removes captured lines once, keeps edited/added/re-added lines and the latest wishlist (I11)',async()=>{
 const h=harness();h.backend.A={cart:[M,S],wishlist:[7]};await h.ready('A');
 const [m,s]=h.store.get('A').cart;
 h.store.mutate('A',c=>({cart:[c.cart[0],{...c.cart[1],qty:2}],wishlist:[...c.wishlist,9]}));
 h.store.mutate('A',c=>({cart:[...c.cart,{...L}]}));
 h.store.settle('A','order-1',[m,s]);
 assert.deepEqual(h.store.get('A').cart.map(l=>l.size+l.qty),['S2','L1']);assert.deepEqual(h.store.get('A').wishlist,[7,9]);
 const rev=h.store.get('A').rev;h.store.settle('A','order-1',[m,s]);assert.equal(h.store.get('A').rev,rev,'idempotent');
 assert.equal(h.store.isSettled('order-1'),false);
 await h.fire();assert.deepEqual(h.saves[0].snapshot.wishlist,[7,9]);h.saves[0].resolve(true);await tick();
 assert.equal(h.store.isSettled('order-1'),true,'settled only after the write was acknowledged');
});
test('settlement is not acknowledged by a write that predates it, and needs no write when nothing changes (A3)',async()=>{
 const h=harness();await h.ready('A');const [m]=h.store.get('A').cart;
 h.store.mutate('A',c=>({wishlist:[1]}));await h.fire();assert.equal(h.saves.length,1);
 h.store.settle('A','order-2',[m]);assert.deepEqual(h.store.get('A').cart,[]);
 h.saves[0].resolve(true);await tick();assert.equal(h.store.isSettled('order-2'),false);
 await h.fire();h.saves[1].resolve(true);await tick();assert.equal(h.store.isSettled('order-2'),true);
 h.store.settle('A','order-3',[{...M}]);assert.equal(h.store.isSettled('order-3'),true,'nothing to remove, nothing pending');
});
test('settlement and writes of one account never touch another account (I6)',async()=>{
 const h=harness();await h.ready('A');const [m]=h.store.get('A').cart;
 h.session='B';await h.ready('B');const b=h.store.get('B');
 h.store.settle('A','order-4',[m]);
 assert.equal(h.store.get('B'),b);assert.deepEqual(h.store.get('A').cart,[]);
 await h.fire();assert.equal(h.saves.length,0,'A is not signed in: its settlement waits');
 assert.equal(h.store.isSettled('order-4'),false);
 h.session='A';h.store.open('A',l=>l);await h.fire();assert.equal(h.saves[0].uid,'A');assert.equal(h.saves[0].token,'token-A');
 h.saves[0].resolve(true);await tick();assert.equal(h.store.isSettled('order-4'),true);
});
test('a settlement for a cart that is not loaded waits and, without identities, keeps the lines',async()=>{
 const h=harness();h.store.settle('A','order-5',[M]);assert.equal(h.store.isSettled('order-5'),false);
 await h.ready('A');assert.equal(h.store.get('A').cart.length,1);assert.equal(h.store.isSettled('order-5'),true);
});
test('mutations are refused until the cart is ready and no-op changes are not revisions',async()=>{
 const h=harness();h.store.open('A',l=>l);assert.equal(h.store.mutate('A',()=>({cart:[S]})),false);
 await tick();h.loads[0].resolve({cart:[M],wishlist:[]});await tick();
 assert.equal(h.store.mutate('A',c=>({cart:c.cart.map(l=>({...l}))})),false);assert.equal(h.store.get('A').rev,0);
});
test('F3: an acknowledged settlement keeps only an idempotency tombstone, open ones keep their lines',async()=>{
 const h=harness();await h.ready('A');const [m]=h.store.get('A').cart;
 h.store.settle('A','order-6',[m]);
 assert.equal(h.store['settlements'].size,1,'open while its write is not acknowledged');
 await h.fire();h.saves[0].resolve(false);await tick();
 assert.equal(h.store['settlements'].size,1,'kept across a failed write and its retry');assert.equal(h.store.isSettled('order-6'),false);
 await h.fire();h.saves[1].resolve(true);await tick();
 assert.equal(h.store['settlements'].size,0);assert.equal(h.store['settled'].has('order-6'),true);assert.equal(h.store.isSettled('order-6'),true);
 h.store.mutate('A',()=>({cart:[S]}));const rev=h.store.get('A').rev;
 h.store.settle('A','order-6',[m]);assert.equal(h.store.get('A').rev,rev,'settling again is a no-op');assert.equal(h.store['settlements'].size,0);
});
test('R5-1: favorites show catalog products only and never prune the stored wishlist',()=>{
 const {visibleWishlist}=require('../../app/features/cart/cart-utils.ts');
 const products=[{id:1},{id:2}];
 assert.deepEqual(visibleWishlist([2,999,1],products),[2,1]);
 assert.deepEqual(visibleWishlist([2,999],[]),[],'catalog missing: nothing shown');
 const stored=[2,999];visibleWishlist(stored,products);assert.deepEqual(stored,[2,999],'input untouched');
});
