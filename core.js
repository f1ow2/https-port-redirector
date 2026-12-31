export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  sourcePort: 443,
  targetPort: 8443,
  domains: []
});

export function normalizeDomain(value) {
  const text = String(value).trim();
  if (!text || /\s/.test(text)) throw new Error("请填写有效的域名或完整网址。");
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new Error(`无效的域名或网址：${text}`);
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error(`请使用 HTTP/HTTPS 网址或域名：${text}`);
  }
  const domain = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!domain || !/^(?:[a-z\d_.-]+|\[[a-f\d:.]+\])$/i.test(domain)) {
    throw new Error(`无效的域名：${text}`);
  }
  return domain;
}

export function parseDomains(text) {
  return [...new Set(String(text).split(/[\s,，;；]+/).filter(Boolean).map(normalizeDomain))];
}

function validatePort(value, label) {
  if (!/^\d+$/.test(String(value))) throw new Error(`${label}必须是 1–65535 的整数。`);
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${label}必须是 1–65535 的整数。`);
  }
  return port;
}

export function validateSettings(input) {
  const sourcePort = validatePort(input.sourcePort, "原端口");
  const targetPort = validatePort(input.targetPort, "目标端口");
  if (sourcePort === targetPort) throw new Error("原端口和目标端口需要不同。");
  if (typeof input.enabled !== "boolean" || !Array.isArray(input.domains)) {
    throw new Error("设置格式无效，请重新保存。");
  }
  const domains = [...new Set(input.domains.map(normalizeDomain))];
  if (domains.length > 100) throw new Error("最多支持 100 个域名。");
  return {enabled: input.enabled, sourcePort, targetPort, domains};
}

export function originForDomain(domain) {
  return `https://${domain}/*`;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildRules(input) {
  const settings = validateSettings(input);
  if (!settings.enabled) return [];
  const portPattern = settings.sourcePort === 443 ? "(?::443)?" : `:${settings.sourcePort}`;
  return settings.domains.map((domain, index) => ({
    id: index + 1,
    priority: 1,
    action: {type: "redirect", redirect: {transform: {port: String(settings.targetPort)}}},
    condition: {
      regexFilter: `^https://${escapeRegex(domain)}\\.?${portPattern}(?:[/?#]|$)`,
      isUrlFilterCaseSensitive: false,
      resourceTypes: ["main_frame"]
    }
  }));
}

export function convertUrl(value, input) {
  const settings = validateSettings(input);
  if (!settings.enabled) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "https:" || Number(url.port || 443) !== settings.sourcePort) return null;
  const domain = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!settings.domains.includes(domain)) return null;
  url.port = String(settings.targetPort);
  return url.href;
}
