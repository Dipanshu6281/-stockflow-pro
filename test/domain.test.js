import {test} from 'node:test';import assert from 'node:assert/strict';import {quote,checkout,paise,csvCell} from '../domain.js';
const p={id:'a',name:'Demo',sku:'A',price:10000,cost:6000,gst:18,stock:3};
test('integer billing and margin',()=>{const q=quote([p],[{id:'a',qty:2}]);assert.equal(q.total,23600);assert.equal(q.tax,3600);assert.equal(q.grossProfit,8000);assert.equal(paise('12.30'),1230)});
test('reject invalid cart',()=>{assert.throws(()=>quote([p],[{id:'a',qty:4}]));assert.throws(()=>quote([p],[{id:'a',qty:1},{id:'a',qty:1}]));assert.throws(()=>quote([p],[{id:'a',qty:-1}]))});
test('checkout deducts stock and retry is idempotent',()=>{const state={products:[p],sales:[]};const meta={id:'s',requestId:'r',cashier:'demo'};const r=checkout(state,[{id:'a',qty:2}],meta);assert.equal(r.state.products[0].stock,1);assert.equal(state.products[0].stock,3);assert.equal(checkout(r.state,[{id:'a',qty:2}],meta).reused,true)});
test('CSV formula escaping',()=>assert.equal(csvCell('=1+1'),'"\'=1+1"'));
