import assert from 'node:assert/strict';
const base = process.env.WEB_URL || 'http://127.0.0.1:8081';
async function call(path, status, method='GET', data) {
  const res = await fetch(base+path, {method, signal:AbortSignal.timeout(5000), ...(data ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)} : {})});
  assert.equal(res.status,status,method+' '+path);
  return res;
}
assert.match(await (await call('/',200)).text(),/Inventaris Lab/);
assert.deepEqual(await (await call('/api/health',200)).json(),{status:'ok'});
const item = await (await call('/api/items',201,'POST',{name:'Smoke test',quantity:2})).json();
const path = '/api/items/'+item.itemId;
try {
  assert.ok((await (await call('/api/items',200)).json()).some(x=>x.itemId===item.itemId));
  assert.equal((await (await call(path,200)).json()).quantity,2);
  await call(path,200,'PUT',{name:item.name,quantity:3});
  assert.equal((await (await call(path,200)).json()).quantity,3);
} finally { await call(path,204,'DELETE'); }
await call(path,404);
console.log('PASS: Web, health, list, create, read, update, delete, 404');
