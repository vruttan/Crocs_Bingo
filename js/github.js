// GitHub Contents API client for the private data repo (same approach as
// the Darts app's results upload), plus the device's token config. No DOM
// or i18n here: calls resolve to `{ ok, kind }` results and callers map
// `kind` to translated text.
//
// Owner/repo are fixed rather than user-entered: they aren't secret, so
// setting up another iPad only ever needs the (secret, never-hardcoded)
// token.

const CONFIG_KEY = "crocs-bingo-github";
export const OWNER = "vruttan";
export const REPO = "Crocs_Bingo_Data";
const API_VERSION = "2022-11-28";

export function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY)) || {};
    return { token: saved.token || "" };
  } catch {
    return { token: "" };
  }
}

export function saveConfig({ token }) {
  const next = { token: (token || "").trim() };
  if (next.token) localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  else localStorage.removeItem(CONFIG_KEY);
  return next;
}

export function hasConfig(config) {
  return Boolean(config.token);
}

// btoa()/atob() only handle Latin1, so UTF-8 (accented pattern names) is
// widened first. GitHub returns base64 with embedded newlines.
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(b64.replace(/\n/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

function headers(config) {
  return {
    Authorization: `Bearer ${config.token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": API_VERSION,
    "Content-Type": "application/json",
  };
}

const repoUrl = () => `https://api.github.com/repos/${OWNER}/${REPO}`;
const contentsUrl = (path) => `${repoUrl()}/contents/${path}`;

// A 404 is ambiguous: GitHub also answers 404 when the token can't see a
// private repo, or can see it but lacks the Contents permission. Probe to
// tell those apart from a file that simply doesn't exist yet (null).
async function diagnoseNotFound(config) {
  for (const [url, kind] of [
    [repoUrl(), "reponotfound"],
    [`${repoUrl()}/contents/`, "nocontentsaccess"],
  ]) {
    let r;
    try {
      r = await fetch(url, { headers: headers(config), cache: "no-store" });
    } catch {
      return { ok: false, kind: "network" };
    }
    if (r.status === 401) return { ok: false, kind: "auth" };
    if (r.status === 404) return { ok: false, kind };
    // (The data repo is created with a README, so /contents/ is never
    // legitimately empty: a 404 there means the token lacks access.)
    if (!r.ok) return { ok: false, kind: "other", status: r.status };
  }
  return null;
}

// Reads a JSON file. A file that doesn't exist yet resolves to
// { ok: true, sha: null, data: null }. Never throws.
export async function getJson(config, path) {
  let r;
  try {
    r = await fetch(contentsUrl(path), { headers: headers(config), cache: "no-store" });
  } catch {
    return { ok: false, kind: "network" };
  }
  if (r.status === 404) return (await diagnoseNotFound(config)) || { ok: true, sha: null, data: null };
  if (r.status === 401) return { ok: false, kind: "auth" };
  if (r.status === 403) return { ok: false, kind: "nocontentsaccess" };
  if (!r.ok) return { ok: false, kind: "other", status: r.status };
  try {
    const json = await r.json();
    return { ok: true, sha: json.sha, data: JSON.parse(base64ToUtf8(json.content)) };
  } catch {
    return { ok: false, kind: "badfile" };
  }
}

// Writes a JSON file. `sha` is the version being replaced (null to
// create); if someone else wrote in between, GitHub refuses and this
// resolves to kind "conflict" so the caller can re-read and merge.
export async function putJson(config, path, data, sha, message) {
  const body = { message, content: utf8ToBase64(JSON.stringify(data, null, 2)), ...(sha ? { sha } : {}) };
  let r;
  try {
    r = await fetch(contentsUrl(path), { method: "PUT", headers: headers(config), body: JSON.stringify(body) });
  } catch {
    return { ok: false, kind: "network" };
  }
  if (r.ok) {
    const json = await r.json();
    return { ok: true, sha: json.content && json.content.sha };
  }
  if (r.status === 401) return { ok: false, kind: "auth" };
  if (r.status === 403) return { ok: false, kind: "nocontentsaccess" };
  if (r.status === 404) return { ok: false, kind: "reponotfound" };
  if (r.status === 409 || r.status === 422) return { ok: false, kind: "conflict" };
  return { ok: false, kind: "other", status: r.status };
}
