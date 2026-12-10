import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from './api.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('health, validation, and item lifecycle', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = (method, route, body) => fetch(base + route, {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: {'content-type': 'application/json'},
  });
  assert.equal((await call('GET','/health')).status,200);
  assert.equal((await call('POST','/items',{name:'',quantity:-1})).status,400);
  const added = await call('POST','/items',{name:'Kabel',quantity:5});
  assert.equal(added.status,201);
  const route = '/items/' + (await added.json()).itemId;
  assert.equal((await (await call('GET',route)).json()).quantity,5);
  assert.equal((await (await call('PUT',route,{name:'Kabel',quantity:8})).json()).quantity,8);
  assert.equal((await call('DELETE',route)).status,204);
  for (const method of ['GET','PUT','DELETE']) {
    assert.equal((await call(method,route,method==='PUT'?{name:'Kabel',quantity:1}:undefined)).status,404);
  }
});

test('file persistence and recovery after server restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'inventory-test-'));
  const dbPath = join(dir, 'test.sqlite');
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    rmSync(dir, {recursive:true, force:true});
  });
  const start = async () => {
    server = createApp(dbPath).listen(0, '127.0.0.1');
    await once(server, 'listening');
    return 'http://127.0.0.1:' + server.address().port;
  };
  let base = await start();
  const created = await fetch(base + '/items', {method:'POST', body:JSON.stringify({name:'Kabel',quantity:5})});
  assert.equal(created.status,201);
  const item = await created.json();
  await new Promise(resolve => server.close(resolve));
  await assert.rejects(fetch(base + '/health'));
  base = await start();
  assert.equal((await fetch(base + '/health')).status,200);
  assert.deepEqual(await (await fetch(base + '/items/' + item.itemId)).json(), item);
});
