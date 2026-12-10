import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export function createApp(dbPath = ':memory:') {
  const db = new DatabaseSync(dbPath);
  db.exec('CREATE TABLE IF NOT EXISTS items (itemId TEXT PRIMARY KEY, name TEXT NOT NULL, quantity INTEGER NOT NULL)');
  const list = db.prepare('SELECT * FROM items ORDER BY rowid');
  const get = db.prepare('SELECT * FROM items WHERE itemId = ?');
  const insert = db.prepare('INSERT INTO items VALUES (?, ?, ?)');
  const update = db.prepare('UPDATE items SET name = ?, quantity = ? WHERE itemId = ?');
  const remove = db.prepare('DELETE FROM items WHERE itemId = ?');
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(data === undefined ? undefined : JSON.stringify(data));
    };
    const path = (req.url ?? '').split('?')[0];
    const { method } = req;
    if (method === 'GET' && path === '/health') return send(200, {status:'ok'});
    if (method === 'GET' && path === '/items') return send(200, list.all());
    const id = /^\/items\/([a-f0-9-]{36})$/.exec(path)?.[1];
    const create = method === 'POST' && path === '/items';
    if (!create && (!id || !['GET','PUT','DELETE'].includes(method))) {
      return send(404,{error:'route not found'});
    }
    if (method === 'GET') {
      const item = get.get(id);
      return item ? send(200,item) : send(404,{error:'item not found'});
    }
    if (method === 'DELETE') {
      return remove.run(id).changes ? send(204) : send(404,{error:'item not found'});
    }
    let body = '';
    let payload;
    try {
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 8192) return send(413,{error:'body too large'});
      }
      payload = JSON.parse(body);
    } catch {
      return send(400,{error:'invalid request body'});
    }
    const {name,quantity} = payload ?? {};
    if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
        !Number.isSafeInteger(quantity) || quantity < 0) {
      return send(400,{error:'invalid name or quantity'});
    }
    const item = {itemId: create ? randomUUID() : id,name:name.trim(),quantity};
    try {
      if (!create && !get.get(id)) return send(404,{error:'item not found'});
      if (create) insert.run(item.itemId,item.name,item.quantity);
      else if (!update.run(item.name,item.quantity,id).changes) return send(404,{error:'item not found'});
      return send(create ? 201 : 200,item);
    } catch {
      return send(500,{error:'storage operation failed'});
    }
  });
  server.once('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp(process.env.INVENTORY_DB || './inventory.sqlite').listen(8080,'0.0.0.0');
}
