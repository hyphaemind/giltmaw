const JadeRgs = (() => {
  const hostPattern = /^rgs[a-z0-9-]{0,55}\.(?:engine\.io|stake-engine\.com)$/i;
  const currencyCode = /^[A-Z]{3,5}$/;
  const codes = Object.freeze({
    ERR_VAL: 'The session or request is invalid. Reopen the game.',
    ERR_IPB: 'There is not enough balance for this round.',
    ERR_IS: 'The session has expired. Reopen the game.',
    ERR_ATE: 'This session is not available. Reopen the game.',
    ERR_GLE: 'Your play limit has been reached.',
    ERR_GEN: 'The game service could not complete the request.',
    ERR_MAINTENANCE: 'The game service is temporarily unavailable.',
    ERR_ACT: 'This action is not available now.',
    INVALID_LAUNCH: 'The game link is incomplete or invalid.',
    INVALID_RESPONSE: 'The game service returned an invalid response.',
    NETWORK: 'The game service could not be reached.',
    TIMEOUT: 'The game service took too long to respond.',
    RGS_ERROR: 'The game service could not complete the request.',
    NOT_READY: 'The game is not connected.',
    READ_ONLY: 'This recording cannot start a new round.',
    REPLAY_NOT_FOUND: 'This recording could not be found.',
    INVALID_AMOUNT: 'Select an available amount.',
    ROUND_ACTIVE: 'Complete the current round first.',
    BUSY: 'Wait for the current action to complete.',
    INVALID_CHECKPOINT: 'The round progress could not be saved.',
    RECOVERY_REQUIRED: 'Reopen the game to recover the round before continuing.'
  });

  const problem = code => Object.assign(new Error(codes[code]), { code });
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const micros = value => Number.isSafeInteger(value) && value >= 0;
  const stake = value => micros(value) && value > 0;
  const isSocial = currency => ['XGC','XSC','XEC','XRC','WRW'].includes(currency);
  const requireResponse = condition => { if (!condition) throw problem('INVALID_RESPONSE'); };
  const playDeclines = new Set(['ERR_IPB', 'ERR_GLE', 'ERR_ACT']);
  const cues = new Set(['orb', 'dragonfire', 'ignite', 'chest', 'bladeStrike', 'vaultEnter', 'vaultGift']);

  function parameter(query, key) {
    const values = query.getAll(key);
    if (values.length > 1) throw problem('INVALID_LAUNCH');
    return values[0];
  }

  function flag(query, key) {
    const value = parameter(query, key);
    if (value === undefined || value === 'false') return false;
    if (value === 'true') return true;
    throw problem('INVALID_LAUNCH');
  }

  function getOrigin(host) {
    if (!host || !hostPattern.test(host) || /\s/.test(host)) throw problem('INVALID_LAUNCH');
    return new URL(`https://${host}`).origin;
  }

  function getBalance(value, previous) {
    requireResponse(record(value) && micros(value.amount) && typeof value.currency === 'string' &&
      currencyCode.test(value.currency) && (!previous || value.currency === previous));
    return value;
  }

  function getConfig(config) {
    requireResponse(record(config) && Array.isArray(config.betLevels) && config.betLevels.length > 0 &&
      config.betLevels.every(stake) && config.betLevels.includes(config.defaultBetLevel));
    if (config.minBet !== undefined) {
      requireResponse(micros(config.minBet) && config.betLevels.every(level => level >= config.minBet));
    }
    if (config.maxBet !== undefined) {
      requireResponse(stake(config.maxBet) && config.betLevels.every(level => level <= config.maxBet));
    }
    if (config.stepBet !== undefined) {
      requireResponse(stake(config.stepBet) && config.betLevels.every(level => level % config.stepBet === 0));
    }
    if (config.gameModes !== undefined) {
      requireResponse(Array.isArray(config.gameModes));
      const base = config.gameModes.find(row => typeof row?.mode === 'string' && row.mode.toLowerCase() === 'base');
      requireResponse(base?.costMultiplier === 1);
      if (base.maxBet !== undefined) {
        requireResponse(stake(base.maxBet) && config.betLevels.every(level => level <= base.maxBet));
      }
    }
    const jurisdiction = {};
    if (config.jurisdiction != null) {
      requireResponse(record(config.jurisdiction));
      for (const key of ['socialCasino', 'disabledFullscreen', 'disabledTurbo', 'disabledSuperTurbo',
        'disabledAutoplay', 'disabledSlamstop', 'disabledSpacebar', 'disabledBuyFeature',
        'displayNetPosition', 'displayRTP', 'displaySessionTimer']) {
        const value = config.jurisdiction[key];
        if (value !== undefined) {
          requireResponse(typeof value === 'boolean');
          jurisdiction[key] = value;
        }
      }
      const duration = config.jurisdiction.minimumRoundDuration;
      if (duration !== undefined) {
        requireResponse(micros(duration));
        jurisdiction.minimumRoundDuration = duration;
      }
    }
    return { levels: [...new Set(config.betLevels)].sort((a, b) => a - b),
      amount: config.defaultBetLevel, jurisdiction };
  }

  function responseError(status, body, replay) {
    if (replay && status === 404) return problem('REPLAY_NOT_FOUND');
    const result = body?.error ?? body?.status?.statusCode;
    if (typeof result === 'string' && result.startsWith('ERR_') && Object.hasOwn(codes, result)) {
      return problem(result);
    }
    if (status === 429) return problem('ERR_ACT');
    if (status === 401) return problem('ERR_IS');
    if (status === 423 || status === 503) return problem('ERR_MAINTENANCE');
    return problem('RGS_ERROR');
  }

  function getRecording(events) {
    requireResponse(Array.isArray(events) && events.length >= 4 &&
      events.every((event, index) => record(event) && event.index === index));
    let state = events[0].state;
    requireResponse(events[0].type === 'huntStart' && state?.armor === 3 &&
      state.free === 0 && state.marks === 0 && state.done === false);
    let cursor = 1;
    let spins = 0;
    while (state.done === false) {
      const reveal = events[cursor++];
      requireResponse(reveal?.type === 'reveal' && reveal.usedFree === (state.free > 0) &&
        Array.isArray(reveal.board) && reveal.board.length === 4 &&
        reveal.board.every(row => typeof row === 'string' && /^[KSOTEC]{5}$/.test(row)));
      while (cues.has(events[cursor]?.type)) cursor++;
      const result = events[cursor++];
      const next = result?.next;
      requireResponse(result?.type === 'settle' && result.usedFree === reveal.usedFree &&
        micros(result.total) && record(next) && micros(next.marks) && next.marks === state.marks + result.total &&
        micros(next.armor) && next.armor <= state.armor && micros(next.free) &&
        next.done === (next.free === 0));
      state = next;
      spins++;
    }
    const ending = events[cursor];
    requireResponse(cursor === events.length - 1 && ending?.type === 'huntEnd' &&
      ending.marks === state.marks && typeof ending.victory === 'boolean');
    return { spins, payoutMultiplier: ending.marks / 100 };
  }

  function matchesPayout(value, ratio) {
    return Number.isFinite(value) && value >= 0 &&
      Math.abs(value - ratio) <= Number.EPSILON * Math.max(1, ratio);
  }

  function getWalletRound(raw, amount) {
    requireResponse(record(raw) && typeof raw.active === 'boolean' && stake(raw.amount) &&
      (amount === undefined || raw.amount === amount) &&
      (raw.mode === undefined || typeof raw.mode === 'string' && raw.mode.toLowerCase() === 'base'));
    const { spins, payoutMultiplier } = getRecording(raw.state);
    requireResponse(raw.active === (payoutMultiplier>0));
    if (raw.payout !== undefined) {
      requireResponse(micros(raw.payout) && BigInt(raw.payout)===BigInt(raw.amount)*BigInt(raw.state.at(-1).marks)/100n);
    }
    if (raw.payoutMultiplier !== undefined) requireResponse(matchesPayout(raw.payoutMultiplier, payoutMultiplier));
    let completed = 0;
    if (amount === undefined && raw.event != null && raw.event !== '') {
      requireResponse(typeof raw.event === 'string' && /^(?:0|[1-9][0-9]*)$/.test(raw.event));
      completed = Number(raw.event);
      requireResponse(micros(completed) && completed <= spins);
    }
    return { spins, round: { events: raw.state, amount: raw.amount, completed, costMultiplier: 1,
      payoutMultiplier, active: raw.active } };
  }

  return class JadeRgs {
    balance = null;
    currency = 'USD';
    levels = [];
    amount = 1000000;
    jurisdiction = {};
    mode = 'base';
    #social = false;
    #query;
    #fetch;
    #origin;
    #session;
    #init;
    #ready = false;
    #busy = false;
    #blocked = false;
    #levels;
    #defaultAmount;
    #active;

    constructor(search, fetchFn = globalThis.fetch.bind(globalThis)) {
      this.#query = new URLSearchParams(search);
      this.#fetch = fetchFn;
    }

    get replay() { return this.#query.getAll('replay').includes('true'); }
    get social() { return this.#social; }

    init() {
      return this.#init ??= this.#authenticate();
    }

    async #loadReplay() {
      const get = key => parameter(this.#query, key);
      const game=get('game'), version=get('version'), mode=get('mode'), event=get('event');
      if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(game||'') ||
         !/^\d{1,20}$/.test(version||'') || !/^base$/i.test(mode||'') || !/^\d{1,20}$/.test(event||'')) {
        throw problem('INVALID_LAUNCH');
      }
      const amount=get('amount'), currency=get('currency')?.toUpperCase();
      const data=await this.#request(`/bet/replay/${game}/${version}/${mode}/${event}`);
      const info=getRecording(data.state);
      requireResponse(matchesPayout(data.payoutMultiplier,info.payoutMultiplier) && data.costMultiplier===1);
      this.#social=get('social')==='true'||isSocial(currency);
      this.currency=currencyCode.test(currency||'')&&(!this.social||isSocial(currency))?currency:this.social?'XSC':'USD';
      if(/^\d+$/.test(amount||'')&&stake(Number(amount))&&Number.isSafeInteger(Math.floor(Number(amount)*Math.max(1,data.payoutMultiplier))))this.amount=Number(amount);
      return {events:data.state,amount:this.amount,completed:0,costMultiplier:data.costMultiplier,
        payoutMultiplier:data.payoutMultiplier,active:false};
    }

    async #authenticate() {
      this.#origin = getOrigin(parameter(this.#query, 'rgs_url'));
      if (flag(this.#query, 'replay')) return this.#loadReplay();
      const social = flag(this.#query, 'social');
      this.#session = parameter(this.#query, 'sessionID');
      if (!this.#session || /\s/.test(this.#session)) throw problem('INVALID_LAUNCH');
      const data = await this.#request('/wallet/authenticate', { sessionID: this.#session });
      const balance = getBalance(data.balance);
      const { levels, amount, jurisdiction } = getConfig(data.config);
      requireResponse(data.round == null || record(data.round) && typeof data.round.active === 'boolean');
      const resumed = data.round?.active ? getWalletRound(data.round) : null;
      this.balance = balance.amount;
      this.currency = balance.currency;
      this.levels = this.#levels = Object.freeze(levels);
      this.#defaultAmount = amount;
      this.amount = amount;
      this.jurisdiction = Object.freeze(jurisdiction);
      this.#social = social || isSocial(balance.currency) || jurisdiction.socialCasino === true;
      this.#ready = true;
      return resumed ? this.#adopt(resumed) : null;
    }

    #adopt({ spins, round }) {
      this.#active = round.active ? { spins, completed: round.completed } : null;
      this.amount = round.amount;
      return round;
    }

    async #exclusive(action) {
      if (!this.#ready) throw problem('NOT_READY');
      if (this.#blocked) throw problem('RECOVERY_REQUIRED');
      if (this.#busy) throw problem('BUSY');
      this.#busy = true;
      try { return await action(); }
      finally { this.#busy = false; }
    }

    async #mutate(action, declines) {
      try { return await action(); }
      catch (error) {
        if (!declines?.has(error.code)) this.#blocked = true;
        throw error;
      }
    }

    async play(amount) {
      if (this.replay) throw problem('READ_ONLY');
      return this.#exclusive(async () => {
        if (this.#active) throw problem('ROUND_ACTIVE');
        if (!this.#levels.includes(amount)) throw problem('INVALID_AMOUNT');
        if (amount > this.balance) throw problem('ERR_IPB');
        return this.#mutate(async () => {
          const data = await this.#request('/wallet/play', { sessionID: this.#session, mode: 'base', amount });
          const balance = getBalance(data.balance, this.currency);
          const result = getWalletRound(data.round, amount);
          this.balance = balance.amount;
          return this.#adopt(result);
        }, playDeclines);
      });
    }

    async save(completed) {
      if (this.replay) return;
      return this.#exclusive(async () => {
        if (!this.#active) return;
        if (!micros(completed) || completed < this.#active.completed || completed > this.#active.spins) {
          throw problem('INVALID_CHECKPOINT');
        }
        if (completed === this.#active.completed) return;
        const event = String(completed);
        await this.#mutate(async () => {
          const data = await this.#request('/bet/event', { sessionID: this.#session, event });
          requireResponse(data.event === event);
          this.#active.completed = completed;
        });
      });
    }

    async finish() {
      if (this.replay || (!this.#active && !this.#blocked && !this.#busy)) return;
      return this.#exclusive(async () => {
        await this.#mutate(async () => {
          const data = await this.#request('/wallet/end-round', { sessionID: this.#session });
          this.balance = getBalance(data.balance, this.currency).amount;
          this.#active = null;
          if (!this.#levels.includes(this.amount)) this.amount = this.#defaultAmount;
        });
      });
    }

    async #request(path, body) {
      const controller = new AbortController();
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(problem('TIMEOUT'));
          controller.abort();
        }, 10000);
      });
      const exchange = async () => {
        const options = { method: body ? 'POST' : 'GET', credentials: 'omit', referrerPolicy: 'no-referrer',
          redirect: 'error', cache: 'no-store', signal: controller.signal };
        if (body) {
          options.headers = { 'Content-Type': 'application/json' };
          options.body = JSON.stringify(body);
        }
        let response;
        try { response = await this.#fetch(this.#origin + path, options); }
        catch { throw problem('NETWORK'); }
        requireResponse(response && !response.redirected);
        if (this.replay && response.status === 404) throw problem('REPLAY_NOT_FOUND');
        let data;
        try { data = await response.json(); }
        catch { if (response.ok) throw problem('INVALID_RESPONSE'); }
        const status = data?.status?.statusCode;
        if (!response.ok || (data?.status !== undefined && status !== 'SUCCESS' && status !== 'OK')) {
          throw responseError(response.status, data, this.replay);
        }
        requireResponse(record(data));
        return data;
      };
      try { return await Promise.race([timeout, exchange()]); }
      finally { clearTimeout(timer); }
    }
  };
})();

if (typeof module !== 'undefined') module.exports = JadeRgs;