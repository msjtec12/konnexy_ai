import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    result = (result << 8) | num;
  }
  return result >>> 0;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  const version = isIP(clean);
  if (version === 0) return true;

  if (version === 4) {
    const int = ipv4ToInt(clean);
    if (int === null) return true;
    const a = (int >>> 24) & 0xff;
    const b = (int >>> 16) & 0xff;

    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && ((int >>> 8) & 0xff) === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && ((int >>> 8) & 0xff) === 2) return true; // 192.0.2.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
    if (a >= 224) return true; // multicast + reserved + broadcast
    return false;
  }

  // IPv6
  if (clean === "::" || clean === "::1") return true;
  if (clean.startsWith("fc") || clean.startsWith("fd")) return true; // fc00::/7 unique local
  if (
    clean.startsWith("fe8") ||
    clean.startsWith("fe9") ||
    clean.startsWith("fea") ||
    clean.startsWith("feb")
  ) {
    return true; // fe80::/10 link-local
  }
  if (clean.startsWith("ff")) return true; // multicast

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  if (clean.startsWith("::ffff:")) {
    const mapped = clean.slice(7);
    if (isIP(mapped) === 4) {
      return isPrivateOrReservedIp(mapped);
    }
    return true;
  }

  return false;
}

export function validatePublicUrlSyntax(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("URL inválida.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Apenas protocolos http:// e https:// são permitidos.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Credenciais embutidas na URL não são permitidas.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    throw new Error("Host local ou interno bloqueado por segurança (SSRF).");
  }

  if (isIP(host) !== 0 && isPrivateOrReservedIp(host)) {
    throw new Error("Endereço IP privado ou reservado bloqueado por segurança (SSRF).");
  }

  return parsed;
}

export async function assertSafePublicUrl(
  rawUrl: string,
  resolveHost: (hostname: string) => Promise<Array<{ address: string }>> = (hostname) =>
    lookup(hostname, { all: true }),
): Promise<URL> {
  const parsed = validatePublicUrlSyntax(rawUrl);
  const host = parsed.hostname.toLowerCase();

  if (isIP(host) === 0) {
    let records: Array<{ address: string }>;
    try {
      records = await resolveHost(host);
    } catch {
      throw new Error("Não foi possível resolver o DNS do domínio informado.");
    }

    if (!records.length) {
      throw new Error("Domínio sem registros DNS válidos.");
    }

    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        throw new Error("O domínio resolve para um IP privado ou reservado (SSRF bloqueado).");
      }
    }
  }

  return parsed;
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  userAgent?: string;
}

export interface SafeFetchResult {
  finalUrl: string;
  status: number;
  contentType: string;
  redirectChain: string[];
  body: string;
  truncated: boolean;
}

export async function safePublicFetch(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 8_000;
  const maxBytes = options.maxBytes ?? 1_500_000;
  const maxRedirects = options.maxRedirects ?? 5;
  const userAgent = options.userAgent ?? "KonnexyAuditBot/1.0 (+https://konnexy.com.br)";

  let currentUrl = (await assertSafePublicUrl(rawUrl)).href;
  const redirectChain: string[] = [];

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const response = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.5",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        return {
          finalUrl: currentUrl,
          status: response.status,
          contentType: response.headers.get("content-type") ?? "",
          redirectChain,
          body: "",
          truncated: false,
        };
      }
      if (hop === maxRedirects) {
        throw new Error("Limite máximo de redirecionamentos excedido.");
      }
      const nextUrl = new URL(location, currentUrl).href;
      redirectChain.push(`${response.status} -> ${nextUrl}`);
      currentUrl = (await assertSafePublicUrl(nextUrl)).href;
      continue;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const reader = response.body?.getReader();
    if (!reader) {
      return {
        finalUrl: currentUrl,
        status: response.status,
        contentType,
        redirectChain,
        body: "",
        truncated: false,
      };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    let truncated = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        if (totalBytes + value.byteLength > maxBytes) {
          const allowed = maxBytes - totalBytes;
          if (allowed > 0) chunks.push(value.subarray(0, allowed));
          truncated = true;
          await reader.cancel();
          break;
        }
        chunks.push(value);
        totalBytes += value.byteLength;
      }
    }

    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return {
      finalUrl: currentUrl,
      status: response.status,
      contentType,
      redirectChain,
      body: new TextDecoder("utf-8", { fatal: false }).decode(combined),
      truncated,
    };
  }

  throw new Error("Não foi possível concluir a requisição.");
}
