const assert = require('node:assert/strict');
const { test } = require('node:test');
const JadeRgs = require('./src/rgs.js');
const { books } = require('./games/giltmaw/frontend/src/fixtures/books.json');

const origin = 'https://rgs.stake-engine.com';
const launch = '?rgs_url=rgs.stake-engine.com&sessionID=fixture-session&lang=en&social=true';
const config = {
  minBet: 250001, maxBet: 2000000, stepBet: 1, defaultBetLevel: 1000000,
  betLevels: [250001, 1000000, 2000000],
  jurisdiction: { socialCasino: true, disabledTurbo: true, minimumRoundDuration: 1000 }
};
const balance = { amount: 4000000, currency: 'XSC' };
const auth = { balance, config, round: null };
const baseEvents = books.find(b => b.events.at(-1).marks === 0 && b.events.length === 4).events;
const huntEvents = books.find(b => b.events.filter(e => e.type === 'reveal').length === 9).events;
const ratio = huntEvents.at(-1).marks / 100;
const json = (data, status = 200) => Response.json(data, { status });

function exchange(...responses) {
  const calls = [];
  const fetch = async (url, options) => {
    const headers = new Headers(options.headers);
    calls.push({ url, options, headers, body: options.body === undefined ? undefined : JSON.parse(options.body) });
    const response = responses.shift();
    if (!response) throw new Error('Unexpected request');
    return typeof response === 'function' ? response() : response;
  };
  return { calls, fetch };
}

function walletCall(call, path, body) {
  assert.equal(call.url, origin + path);
  assert.equal(call.options.method, 'POST');
  assert.equal(call.options.credentials, 'omit');
  assert.equal(call.options.referrerPolicy, 'no-referrer');
  assert.equal(call.options.redirect, 'error');
  assert.equal(call.headers.get('content-type'), 'application/json');
  assert.equal(call.headers.has('authorization'), false);
  assert.deepEqual(call.body, { sessionID: 'fixture-session', ...body });
}

test('auth uses the wallet contract and returns server balance, flags and exact levels', async () => {
  const io = exchange(json({ ...auth, config: { ...config, gameModes: [{ mode: 'BASE', costMultiplier: 1, maxBet: 2000000 }] } }));
  const rgs = new JadeRgs(launch, io.fetch);
  assert.equal(rgs.balance, null);
  assert.equal(rgs.replay, false);
  assert.equal(await rgs.init(), null);
  assert.equal(rgs.balance, 4000000);
  assert.equal(rgs.currency, 'XSC');
  assert.equal(rgs.social, true);
  assert.equal(rgs.mode, 'base');
  assert.equal(rgs.amount, 1000000);
  assert.deepEqual(rgs.levels, [250001, 1000000, 2000000]);
  assert.deepEqual(rgs.jurisdiction, config.jurisdiction);
  assert.equal(io.calls.length, 1);
  walletCall(io.calls[0], '/wallet/authenticate', {});
  assert.equal(JSON.stringify(rgs).includes('fixture-session'), false);
});

test('rejects untrusted hosts and ambiguous session parameters before any request', async () => {
  const io = exchange();
  for (const host of [
    'external.invalid', 'rgs.stake-engine.com.external.invalid', 'not-rgs.stake-engine.com',
    'rgs.example.com@rgs.stake-engine.com', 'https://rgs.stake-engine.com',
    'rgs.stake-engine.com:443', 'rgs.stake-engine.com.', 'rgs.stake-engine.com/path',
    'rgs.stake-engine.com?forward=other', 'rgs.stake-engine.com#frag',
    'rgs.stake-engine.com\\external.invalid', '127.0.0.1', 'rgs..stake-engine.com'
  ]) {
    const rgs = new JadeRgs(`?sessionID=fixture-session&rgs_url=${encodeURIComponent(host)}`, io.fetch);
    await assert.rejects(rgs.init(), { code: 'INVALID_LAUNCH' });
  }
  for (const suffix of ['&sessionID=second', '&rgs_url=rgs2.engine.io', '&replay=TRUE', '&replay=false&replay=true']) {
    await assert.rejects(new JadeRgs(launch + suffix, io.fetch).init(), { code: 'INVALID_LAUNCH' });
  }
  assert.equal(io.calls.length, 0);
});

test('inconsistent wallet increments or mode limits block play before a debit', async () => {
  for (const invalid of [
    { stepBet: 100000 }, { stepBet: 0 }, { stepBet: '1' },
    { gameModes: [{ mode: 'base', costMultiplier: 1, maxBet: 0 }] },
    { gameModes: [{ mode: 'base', costMultiplier: 1, maxBet: '2000000' }] }
  ]) {
    const io = exchange(json({ ...auth, config: { ...config, ...invalid } }));
    const rgs = new JadeRgs(launch, io.fetch);
    await assert.rejects(rgs.init(), { code: 'INVALID_RESPONSE' });
    await assert.rejects(rgs.play(250001), { code: 'NOT_READY' });
    assert.equal(io.calls.length, 1);
  }
});

test('non-integer wallet state and invalid default level do not expose a usable balance', async () => {
  for (const data of [
    { ...auth, balance: { ...balance, amount: '4000000' } },
    { ...auth, config: { ...config, defaultBetLevel: 3000000 } },
    { ...auth, config: { ...config, betLevels: [1.2, 1000000] } }
  ]) {
    const io = exchange(json(data));
    const rgs = new JadeRgs(launch, io.fetch);
    await assert.rejects(rgs.init(), { code: 'INVALID_RESPONSE' });
    assert.equal(rgs.balance, null);
    await assert.rejects(rgs.play(1000000), { code: 'NOT_READY' });
    assert.equal(io.calls.length, 1);
  }
});

const liveRound = ({ events = huntEvents, amount = 1000000, active = true, event = null } = {}) => ({
  betID: 17, amount, payout: Math.floor(amount * events.at(-1).marks / 100),
  payoutMultiplier: events.at(-1).marks / 100, active, event, state: events, mode: 'BASE'
});

const afterPlay = { ...balance, amount: 3000000 };
const afterFinish = { ...balance, amount: 12345678 };

test('play, checkpoint and settlement send only the documented fields and use authoritative balances', async () => {
  const io = exchange(json(auth), json({ balance: afterPlay, round: liveRound() }),
    json({ event: '2' }), json({ balance: afterFinish }));
  const rgs = new JadeRgs(launch, io.fetch);
  await rgs.init();
  await assert.rejects(rgs.play(1000000.5), { code: 'INVALID_AMOUNT' });
  await assert.rejects(rgs.play(999999), { code: 'INVALID_AMOUNT' });
  const round = await rgs.play(1000000);
  assert.deepEqual(round, { events: huntEvents, amount: 1000000, completed: 0,
    costMultiplier: 1, payoutMultiplier: ratio, active: true });
  assert.equal(rgs.balance, 3000000);
  await assert.rejects(rgs.play(1000000), { code: 'ROUND_ACTIVE' });
  await assert.rejects(rgs.save(10), { code: 'INVALID_CHECKPOINT' });
  await rgs.save(2);
  await rgs.save(2);
  await assert.rejects(rgs.save(1), { code: 'INVALID_CHECKPOINT' });
  await rgs.finish();
  await rgs.finish();
  assert.equal(rgs.balance, 12345678);
  assert.equal(io.calls.length, 4);
  walletCall(io.calls[1], '/wallet/play', { mode: 'base', amount: 1000000 });
  walletCall(io.calls[2], '/bet/event', { event: '2' });
  walletCall(io.calls[3], '/wallet/end-round', {});
});

test('auth resumes an active round at its recorded amount and completed spin count', async () => {
  const io = exchange(json({ ...auth, round: liveRound({ event: '8', amount: 777777 }) }),
    json({ event: '9' }), json({ balance: afterFinish }));
  const rgs = new JadeRgs(launch, io.fetch);
  const round = await rgs.init();
  assert.deepEqual(round, { events: huntEvents, amount: 777777, completed: 8,
    costMultiplier: 1, payoutMultiplier: ratio, active: true });
  assert.equal(rgs.amount, 777777);
  await assert.rejects(rgs.play(1000000), { code: 'ROUND_ACTIVE' });
  await rgs.save(9);
  await rgs.finish();
  assert.equal(rgs.amount, 1000000);
  assert.equal(rgs.balance, 12345678);
  assert.deepEqual(io.calls.map(call => new URL(call.url).pathname), [
    '/wallet/authenticate', '/bet/event', '/wallet/end-round'
  ]);
});

test('inactive rounds neither checkpoint nor settle and do not prevent the next round', async () => {
  const zero = liveRound({ events: baseEvents, amount: 250001, active: false });
  const io = exchange(json({ ...auth, round: { active: false } }),
    json({ balance: afterPlay, round: zero }), json({ balance: afterPlay, round: zero }));
  const rgs = new JadeRgs(launch, io.fetch);
  assert.equal(await rgs.init(), null);
  for (let i = 0; i < 2; i++) {
    const round = await rgs.play(250001);
    assert.equal(round.active, false);
    assert.equal(round.payoutMultiplier, 0);
    assert.equal(round.amount, 250001);
    await rgs.save(1);
    await rgs.finish();
  }
  assert.equal(io.calls.length, 3);
});

test('duplicate play while the first request is in flight never reaches the service', async () => {
  let resolvePlay;
  const pending = new Promise(resolve => { resolvePlay = resolve; });
  const io = exchange(json(auth), () => pending);
  const rgs = new JadeRgs(launch, io.fetch);
  await rgs.init();
  const playing = rgs.play(1000000);
  await assert.rejects(rgs.play(1000000), { code: 'BUSY' });
  await assert.rejects(rgs.finish(), { code: 'BUSY' });
  resolvePlay(json({ balance: afterPlay, round: liveRound() }));
  assert.equal((await playing).active, true);
  assert.equal(io.calls.length, 2);
});

test('official nested declines are safe and an explicit balance decline does not lock the wallet', async () => {
  const io = exchange(json(auth), json({ status: { statusCode: 'ERR_IPB', statusMessage: 'fixture-session' } }, 400),
    json({ balance: afterPlay, round: liveRound() }));
  const rgs = new JadeRgs(launch, io.fetch);
  await rgs.init();
  await assert.rejects(rgs.play(1000000), error => error.code === 'ERR_IPB' &&
    !error.message.includes('fixture-session') && !Object.hasOwn(error, 'cause'));
  assert.equal(rgs.balance, 4000000);
  assert.equal((await rgs.play(1000000)).active, true);
});

test('unknown mutations from transport, HTTP or malformed outcomes are never retried', async () => {
  for (const [reply, code] of [
    [() => { throw Error('server echoed fixture-session'); }, 'NETWORK'],
    [json({ status: { statusCode: 'ERR_GEN', statusMessage: 'fixture-session' } }), 'ERR_GEN'],
    [new Response('', { status: 503 }), 'ERR_MAINTENANCE'],
    [json({ balance: afterPlay, round: { ...liveRound(), payoutMultiplier: ratio + 0.01 } }), 'INVALID_RESPONSE']
  ]) {
    const io = exchange(json(auth), reply);
    const rgs = new JadeRgs(launch, io.fetch);
    await rgs.init();
    await assert.rejects(rgs.play(1000000), error => error.code === code && !error.message.includes('fixture-session'));
    await assert.rejects(rgs.play(1000000), { code: 'RECOVERY_REQUIRED' });
    assert.equal(rgs.balance, 4000000);
    assert.equal(io.calls.length, 2);
  }
});

test('lost settlement acknowledgement leaves last known balance and blocks duplicate settlement', async () => {
  const io = exchange(json(auth), json({ balance: afterPlay, round: liveRound() }),
    new Response('<html>unavailable</html>', { status: 502 }));
  const rgs = new JadeRgs(launch, io.fetch);
  await rgs.init();
  await rgs.play(1000000);
  await assert.rejects(rgs.finish(), { code: 'RGS_ERROR' });
  await assert.rejects(rgs.finish(), { code: 'RECOVERY_REQUIRED' });
  await assert.rejects(rgs.play(1000000), { code: 'RECOVERY_REQUIRED' });
  assert.equal(rgs.balance, 3000000);
  assert.equal(io.calls.length, 3);
});
const game='01996148-eecf-7678-be46-41de88c58951';
const replay=`?replay=true&rgs_url=rgsd.engine.io&game=${game}&version=2&mode=base&event=930&social=true&currency=XGC&amount=250000`;
test('replay is GET only even with a session parameter and never enters wallet mode',async()=>{
  const io=exchange(json({payoutMultiplier:ratio,costMultiplier:1,state:huntEvents}));
  const rgs=new JadeRgs(replay+'&sessionID=unused',io.fetch);
  const round=await rgs.init();
  assert.equal(round.amount,250000);
  assert.equal(round.payoutMultiplier,ratio);
  assert.equal(rgs.balance,null);
  assert.equal(rgs.currency,'XGC');
  assert.equal(io.calls[0].url,`https://rgsd.engine.io/bet/replay/${game}/2/base/930`);
  assert.equal(io.calls[0].options.method,'GET');
  assert.equal(io.calls[0].body,undefined);
  await assert.rejects(rgs.play(250000),{code:'READ_ONLY'});
  await rgs.save(1);await rgs.finish();assert.equal(io.calls.length,1);
});
test('optional replay parameters fall back; missing events stay read only',async()=>{
  const io=exchange(json({payoutMultiplier:0,costMultiplier:1,state:baseEvents}),new Response(null,{status:404}));
  const query=replay.replace('250000','abc').replace('XGC','??');
  const client=new JadeRgs(query,io.fetch);
  assert.equal((await client.init()).amount,1000000);
  assert.equal(client.currency,'XSC');
  await assert.rejects(new JadeRgs(replay,io.fetch).init(),{code:'REPLAY_NOT_FOUND'});
});
test('different Engine hosts, five letter tokens, plain errors and local low balance block',async()=>{
  const io=exchange(json({...auth,balance:{amount:900000,currency:'TRUMP'}}),json({error:'ERR_IPB',message:'private'},400));
  const client=new JadeRgs('?sessionID=s&rgs_url=rgs4.engine.io',io.fetch);
  await client.init();
  await assert.rejects(client.play(1000000),{code:'ERR_IPB'});
  assert.equal(io.calls.length,1);
  await assert.rejects(client.play(250001),{code:'ERR_IPB'});
  assert.equal(io.calls.length,2);
});
test('inconsistent server award is not presented or settled',async()=>{
 const io=exchange(json(auth),json({balance,round:{amount:1000000,mode:'base',active:true,state:huntEvents,payoutMultiplier:ratio,payout:1}}));
 const c=new JadeRgs(launch,io.fetch);await c.init();
 await assert.rejects(c.play(1000000),{code:'INVALID_RESPONSE'});
 await assert.rejects(c.play(1000000),{code:'RECOVERY_REQUIRED'});
 assert.equal(io.calls.length,2);
});
