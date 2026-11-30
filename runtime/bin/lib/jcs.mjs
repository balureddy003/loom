// RFC 8785-style JSON Canonicalization Scheme (JCS), restricted to the values a Loom receipt uses.
// No dependency: object keys are sorted by UTF-16 code units, arrays keep their order, and the
// ECMAScript number/string serialization is used. Values outside the restricted domain are refused
// instead of serialized differently in another language.

export class CanonicalJsonError extends Error {
  constructor(message, path = "$") {
    super(`${path}: ${message}`);
    this.name = "CanonicalJsonError";
    this.code = "bad-json";
    this.path = path;
  }
}

const hasLoneSurrogate = (text) => {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
};

const string = (value, path) => {
  if (hasLoneSurrogate(value)) throw new CanonicalJsonError("string contains a lone surrogate", path);
  return JSON.stringify(value);
};

function canon(value, seen, path) {
  if (value === null) return "null";
  const type = typeof value;
  if (type === "boolean") return value ? "true" : "false";
  if (type === "string") return string(value, path);
  if (type === "number") {
    if (!Number.isFinite(value)) throw new CanonicalJsonError("number must be finite", path);
    return JSON.stringify(value);
  }
  if (type === "undefined") throw new CanonicalJsonError("undefined is not valid JSON", path);
  if (type === "bigint" || type === "symbol" || type === "function") throw new CanonicalJsonError(`${type} is not valid JSON`, path);
  if (type !== "object") throw new CanonicalJsonError(`unsupported value of type ${type}`, path);
  if (seen.has(value)) throw new CanonicalJsonError("cycle", path);
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const parts = [];
      for (let i = 0; i < value.length; i++) {
        if (!Object.hasOwn(value, i)) throw new CanonicalJsonError("sparse array", `${path}[${i}]`);
        parts.push(canon(value[i], seen, `${path}[${i}]`));
      }
      return `[${parts.join(",")}]`;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new CanonicalJsonError("only plain objects are canonicalizable", path);
    const keys = Object.keys(value);
    for (const key of keys) if (value[key] === undefined) throw new CanonicalJsonError("undefined object property", `${path}.${key}`);
    keys.sort();
    return `{${keys.map((key) => `${string(key, path)}:${canon(value[key], seen, `${path}.${key}`)}`).join(",")}}`;
  } finally {
    seen.delete(value);
  }
}

/** Canonical UTF-8 bytes for a restricted JSON value. Throws CanonicalJsonError, never falls back. */
export function canonicalBytes(value) {
  return Buffer.from(canon(value, new WeakSet(), "$"), "utf8");
}

/** Canonical JSON text (same restrictions as canonicalBytes). */
export function canonicalJson(value) {
  return canonicalBytes(value).toString("utf8");
}
