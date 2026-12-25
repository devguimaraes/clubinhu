const VIDEO_ID = /^[\w-]{11}$/;
const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/** Aceita os formatos de link que o YouTube entrega ao copiar. */
export function parseYoutubeId(raw: string): string | null {
  const value = raw.trim();
  if (!URL.canParse(value)) {
    return null;
  }
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  const [first, second] = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (url.hostname === "youtu.be") {
    id = first;
  } else if (HOSTS.has(url.hostname)) {
    id =
      first === "watch"
        ? url.searchParams.get("v")
        : first === "live" || first === "embed"
          ? second
          : null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}
