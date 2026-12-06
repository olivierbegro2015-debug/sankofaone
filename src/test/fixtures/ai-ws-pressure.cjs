// Local-only regression for the transitive ws package actually resolved by the AI SDK.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { once } = require('node:events');
const gatewayRequire = createRequire(require.resolve('@lovable.dev/ai-gateway'));
const { WebSocket, WebSocketServer } = gatewayRequire('ws');
const MiB = 1024 * 1024;

async function main() {
  assert.equal(typeof global.gc, 'function');
  global.gc();
  const baseline = process.memoryUsage().rss;
  let peak = baseline;
  const sample = () => { peak = Math.max(peak, process.memoryUsage().rss); };
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address === 'object');
  const url = `ws://127.0.0.1:${address.port}`;
  let maximumQueued = 0;
  let maximumPongs = 0;
  try {
    // Both directions matter: the SDK is a client, not just a server.
    for (const direction of ['client', 'server']) {
      for (let round = 0; round < 12; round++) {
        const connected = once(server, 'connection');
        const client = new WebSocket(url);
        await once(client, 'open');
        const [peer] = await connected;
        const victim = direction === 'client' ? client : peer;
        const attacker = direction === 'client' ? peer : client;
        // Deterministic slow writer: cork the real socket so pong callbacks cannot drain.
        victim._socket.cork();
        let pongs = 0;
        const sendPong = victim.pong;
        victim.pong = function (...args) { pongs++; return sendPong.apply(this, args); };
        victim.on('ping', () => {
          maximumQueued = Math.max(maximumQueued, victim.bufferedAmount);
          sample();
        });
        const closed = once(victim, 'close');
        attacker.on('error', () => {});
        for (let i = 0; i < 1000; i++) attacker.ping(Buffer.alloc(125, i % 256));
        await closed;
        assert(pongs > 0 && pongs <= 60, `unbounded pong queue: ${pongs} pongs`);
        maximumPongs = Math.max(maximumPongs, pongs);
        client.terminate();
        peer.terminate();
        sample();
      }
    }
    // A healthy connection must still work after the abusive connections are closed.
    const connected = once(server, 'connection');
    const client = new WebSocket(url);
    await once(client, 'open');
    const [peer] = await connected;
    const received = once(peer, 'message');
    const payload = Buffer.alloc(1024 * 1024, 65);
    client.send(payload);
    const [message] = await received;
    assert.equal(message.length, payload.length);
    const pong = once(client, 'pong');
    client.ping('healthy');
    const [reply] = await pong;
    assert.equal(reply.toString(), 'healthy');
    client.terminate();
    peer.terminate();
  } finally {
    for (const client of server.clients) client.terminate();
    await new Promise(resolve => server.close(resolve));
  }
  sample();
  global.gc();
  const retained = Math.max(0, process.memoryUsage().rss - baseline);
  assert(maximumQueued < 64 * 1024, `pong buffer grew to ${maximumQueued}`);
  assert(peak - baseline < 48 * MiB, `RSS growth ${peak - baseline}`);
  assert(retained < 32 * MiB, `retained RSS ${retained}`);
  console.log(JSON.stringify({ connections: 24, sentPings: 24000, maximumPongs,
    maximumQueued, peakGrowthMiB: (peak - baseline) / MiB, retainedMiB: retained / MiB }));
}

main().catch(error => { console.error(error); process.exitCode = 1; });