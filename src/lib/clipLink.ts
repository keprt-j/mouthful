/** Links to Clip files their makers keep elsewhere. Only sites we know, rebuilt from the parts we recognize. */
export interface ClipLink {
  url: string;
  /** What people call the site. */
  site: string;
  /** Starts the download instead of showing the site's page about the file. */
  download: string;
}

const ID = /^[A-Za-z0-9_-]{10,100}$/;
const TOKEN = /^[A-Za-z0-9_-]{1,100}$/;

/** Accepts a link however it was copied. Null when it isn't one file on Google Drive or Dropbox. */
export function readClipLink(raw: unknown): ClipLink | null {
  if (typeof raw !== "string" || raw.length > 600) return null;
  const text = raw.trim().replace(/^<|>$/g, "");
  let from: URL;
  try {
    from = new URL(/^[a-z]+:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(from.protocol) || from.username || from.password || from.port) return null;
  const host = from.hostname.replace(/^www\./, "");

  if (host === "drive.google.com" || host === "drive.usercontent.google.com") {
    const id = /^\/file\/(?:u\/\d+\/)?d\/([^/]+)/.exec(from.pathname)?.[1] ?? (/^\/(open|uc|download)$/.test(from.pathname) ? from.searchParams.get("id") : null);
    if (!id || !ID.test(id)) return null;
    // Older files need this to open for anyone who doesn't own them.
    const key = from.searchParams.get("resourcekey");
    const extra = key && TOKEN.test(key) ? `&resourcekey=${key}` : "";
    return { site: "Google Drive", url: `https://drive.google.com/file/d/${id}/view${extra.replace("&", "?")}`, download: `https://drive.google.com/uc?export=download&id=${id}${extra}` };
  }
  if (host === "dropbox.com") {
    // Folders are /scl/fo and /sh, and a folder isn't a Clip file.
    if (!/^\/(scl\/fi|s)\/[A-Za-z0-9]+\/[^/]+$/.test(from.pathname)) return null;
    const key = from.searchParams.get("rlkey");
    if (key && !TOKEN.test(key)) return null;
    const url = (dl: 0 | 1) => `https://www.dropbox.com${from.pathname}?${key ? `rlkey=${key}&` : ""}dl=${dl}`;
    return { site: "Dropbox", url: url(0), download: url(1) };
  }
  return null;
}
