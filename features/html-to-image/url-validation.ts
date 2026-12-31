export type WebpageUrlValidation =
  | { ok: true; url: string }
  | { ok: false; error: string };

function isPrivateIpv4(hostname: string): boolean {
  const octets = hostname.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  const [first, second] = octets;
  return first === 0
    || first === 10
    || first === 127
    || first >= 224
    || (first === 169 && second === 254)
    || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168)
    || (first === 100 && second >= 64 && second <= 127)
    || (first === 192 && second === 0)
    || (first === 198 && (second === 18 || second === 19))
    || (first === 198 && second === 51)
    || (first === 203 && second === 0);
}

export function validateWebpageUrl(input: string): WebpageUrlValidation {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "Enter a webpage URL to preview." };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Enter a complete URL, including https://." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Only HTTP and HTTPS webpage URLs are supported." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "URLs with embedded usernames or passwords are not supported." };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    hostname === "localhost"
    || hostname.endsWith(".localhost")
    || hostname.endsWith(".local")
    || hostname.endsWith(".internal")
  ) {
    return { ok: false, error: "Local and internal network hosts cannot be previewed." };
  }
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return { ok: false, error: "IPv6 host addresses cannot be previewed." };
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) && isPrivateIpv4(hostname)) {
    return { ok: false, error: "Private and reserved network addresses cannot be previewed." };
  }
  if (!hostname.includes(".") && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
    return { ok: false, error: "Enter a public website hostname." };
  }

  return { ok: true, url: parsed.toString() };
}
