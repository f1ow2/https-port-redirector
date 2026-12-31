import {DEFAULT_SETTINGS, buildRules, originForDomain, validateSettings} from "./core.js";

async function readSettings() {
  const {settings} = await chrome.storage.local.get("settings");
  return validateSettings(settings ?? {...DEFAULT_SETTINGS, domains: []});
}

async function replaceRules(settings) {
  const rules = buildRules(settings);
  for (const rule of rules) {
    const support = await chrome.declarativeNetRequest.isRegexSupported({
      regex: rule.condition.regexFilter,
      isCaseSensitive: false
    });
    if (!support.isSupported) throw new Error("浏览器不支持该域名的跳转规则，请检查域名。");
  }
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map(rule => rule.id),
    addRules: rules
  });
  await chrome.action.setBadgeText({text: settings.enabled && rules.length ? "ON" : ""});
  await chrome.action.setBadgeBackgroundColor({color: "#4f46e5"});
}

let queue = Promise.resolve();
function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

async function saveSettings(input) {
  const settings = validateSettings(input);
  if (settings.enabled) {
    for (const domain of settings.domains) {
      if (!await chrome.permissions.contains({origins: [originForDomain(domain)]})) {
        throw new Error(`尚未获得 ${domain} 的访问权限，请在插件面板中重新保存并允许访问。`);
      }
    }
  }
  const previous = await readSettings();
  await replaceRules(settings);
  try {
    await chrome.storage.local.set({settings});
  } catch (error) {
    await replaceRules(previous);
    throw error;
  }
  return settings;
}

async function synchronize() {
  const settings = await readSettings();
  const permitted = [];
  for (const domain of settings.domains) {
    if (await chrome.permissions.contains({origins: [originForDomain(domain)]})) permitted.push(domain);
  }
  await replaceRules({...settings, domains: permitted});
}

chrome.runtime.onInstalled.addListener(() => {
  enqueue(async () => {
    const {settings} = await chrome.storage.local.get("settings");
    if (!settings) await chrome.storage.local.set({settings: {...DEFAULT_SETTINGS, domains: []}});
    await synchronize();
  }).catch(console.error);
});
chrome.runtime.onStartup.addListener(() => enqueue(synchronize).catch(console.error));
chrome.permissions.onRemoved.addListener(() => enqueue(synchronize).catch(console.error));
chrome.permissions.onAdded.addListener(() => enqueue(synchronize).catch(console.error));

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !message) return;
  if (message.type === "get-settings") {
    enqueue(async () => ({ok: true, settings: await readSettings()}))
      .then(respond, error => respond({ok: false, error: error.message}));
    return true;
  }
  if (message.type === "save-settings") {
    enqueue(async () => ({ok: true, settings: await saveSettings(message.settings)}))
      .then(respond, error => respond({ok: false, error: error.message}));
    return true;
  }
});
