const INLINE_VAR_TOKEN_RE = /\{([^{}]+)\}/g;
const SCOPED_VAR_EXPR_RE = /^(local|global)(?:[:.]|\(([^)]+)\))(.*)$/i;
const HAS_INLINE_VAR_RE = /\{\s*(local|global)(?:[:.]|\([^)]+\))/i;

export function hasInlineVariableToken(value) {
  return typeof value === 'string' && HAS_INLINE_VAR_RE.test(value);
}

function resolveScopedPath(root, subPath) {
  if (!subPath) return root;
  const parts = subPath.replace(/\[(\d+)\]/g, '.$1').split('.').map(p => p.trim()).filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    if (cur === null || cur === undefined) return undefined;
    const key = parts[i];
    if (cur instanceof Map) {
      if (cur.has(key)) {
        cur = cur.get(key);
      } else {
        const numKey = Number(key);
        cur = cur.has(numKey) ? cur.get(numKey) : undefined;
      }
    } else if (typeof cur === 'object') {
      cur = cur[key];
    } else {
      return undefined;
    }
  }
  return cur;
}

function formatInlineValue(val) {
  if (val === undefined || val === null) return '';
  if (val instanceof Map) {
    try { return JSON.stringify(Object.fromEntries(val)); } catch (_) { return String(val); }
  }
  if (val instanceof Set) {
    try { return JSON.stringify(Array.from(val)); } catch (_) { return String(val); }
  }
  if (typeof val === 'object') {
    try { return JSON.stringify(val); } catch (_) { return String(val); }
  }
  return String(val);
}

// Replaces {local(...)}, {local:...}, {local....}, {global(...)}, {global:...}, {global....} inline
export function interpolateScopedVariables(str, resolveScoped) {
  if (typeof str !== 'string' || !str.includes('{') || typeof resolveScoped !== 'function') {
    return str;
  }

  return str.replace(INLINE_VAR_TOKEN_RE, (match, rawExpr) => {
    const trimmed = rawExpr.trim();
    const scopeMatch = trimmed.match(SCOPED_VAR_EXPR_RE);
    if (!scopeMatch) return match;

    const scope = scopeMatch[1].toLowerCase();
    const combined = (scopeMatch[2] ? scopeMatch[2] + (scopeMatch[3] || '') : (scopeMatch[3] || ''))
      .replace(/^[:.]/, '')
      .trim();
    if (!combined) return match;

    const normalized = combined.replace(/\[(\d+)\]/g, '.$1');
    const dotIdx = normalized.indexOf('.');
    const rootVar = (dotIdx === -1 ? normalized : normalized.slice(0, dotIdx)).trim();
    const subPath = dotIdx === -1 ? '' : normalized.slice(dotIdx + 1).trim();
    if (!rootVar) return match;

    const resolved = resolveScoped(scope, rootVar);
    if (!resolved || !resolved.found) return match;

    const finalVal = subPath ? resolveScopedPath(resolved.value, subPath) : resolved.value;
    return formatInlineValue(finalVal);
  });
}

// Transforms an input value via arithmetic, string, logic, array, or template formatters
export function applyModifier(rawVal, modifier, resolveVariable = null, resolveScoped = null) {
  if (!modifier) return rawVal;

  let val = rawVal;
  const modType = modifier.type;
  const modValue = (modifier.valueMode === 'variable' && modifier.valueVariableId && typeof resolveVariable === 'function')
    ? resolveVariable(modifier.valueVariableId)
    : modifier.value;

  if (modType && modType !== 'none') {
    switch (modType) {
      case 'add': {
        const numVal = Number(val);
        const numMod = Number(modValue);
        if (!isNaN(numVal) && !isNaN(numMod)) {
          val = numVal + numMod;
        } else {
          val = String(val ?? '') + String(modValue ?? '');
        }
        break;
      }
      case 'subtract':
        val = Number(val) - Number(modValue);
        break;
      case 'multiply':
        val = Number(val) * Number(modValue);
        break;
      case 'divide':
        val = Number(modValue) !== 0 ? Number(val) / Number(modValue) : 0;
        break;
      case 'invert':
        val = -Number(val);
        break;
      case 'abs':
        val = Math.abs(Number(val));
        break;
      case 'not':
        val = !val;
        break;
      case 'append':
        val = String(val ?? '') + String(modValue ?? '');
        break;
      case 'prepend':
        val = String(modValue ?? '') + String(val ?? '');
        break;
      case 'uppercase':
        val = String(val ?? '').toUpperCase();
        break;
      case 'lowercase':
        val = String(val ?? '').toLowerCase();
        break;
      case 'trim':
        val = String(val ?? '').trim();
        break;
      case 'at_index':
        val = val != null ? val[modValue] : undefined;
        break;
      case 'first':
        val = val != null ? val[0] : undefined;
        break;
      case 'last':
        val = val != null ? val[val.length - 1] : undefined;
        break;
      case 'random':
        val = (val != null && val.length > 0) ? val[Math.floor(Math.random() * val.length)] : undefined;
        break;
      case 'count':
        val = val != null ? val.length : 0;
        break;
      default:
        break;
    }
  }

  const format = modifier.format || modifier.customText;
  if (format && typeof format === 'string') {
    const strVal = String(val);
    val = format
      .replace(/\{value\.upper\}/g, strVal.toUpperCase())
      .replace(/\{value\.lower\}/g, strVal.toLowerCase())
      .replace(/\{value\}/g, strVal);
    if (typeof resolveScoped === 'function' && val.includes('{')) {
      val = interpolateScopedVariables(val, resolveScoped);
    }
  }

  return val;
}

// Sequentially applies an array or single modifier to an input value
export function applyModifiers(rawVal, modifiers, resolveVariable = null, resolveScoped = null) {
  if (!modifiers) return rawVal;
  if (Array.isArray(modifiers)) {
    return modifiers.reduce((acc, mod) => applyModifier(acc, mod, resolveVariable, resolveScoped), rawVal);
  }
  return applyModifier(rawVal, modifiers, resolveVariable, resolveScoped);
}

export default {
  applyModifier,
  applyModifiers,
  hasInlineVariableToken,
  interpolateScopedVariables
};
