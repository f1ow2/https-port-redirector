import {convertUrl, normalizeDomain, originForDomain, parseDomains, validateSettings} from "./core.js";

const form = document.querySelector("#settings-form");
const enabled = document.querySelector("#enabled");
const sourcePort = document.querySelector("#source-port");
const targetPort = document.querySelector("#target-port");
const domains = document.querySelector("#domains");
const addCurrent = document.querySelector("#add-current");
const save = document.querySelector("#save");
const status = document.querySelector("#status");
let currentTab;
let currentDomain;
let busy = false;
let savedEnabled = true;

function setStatus(text, kind = "") {
  status.textContent = text;
  status.className = kind;
}

function readForm() {
  return validateSettings({
    enabled: enabled.checked,
    sourcePort: sourcePort.value,
    targetPort: targetPort.value,
    domains: parseDomains(domains.value)
  });
}

function fillForm(settings) {
  enabled.checked = settings.enabled;
  sourcePort.value = settings.sourcePort;
  targetPort.value = settings.targetPort;
  domains.value = settings.domains.join("\n");
  updatePreview();
}

function updatePreview() {
  const host = currentDomain ?? "example.com";
  const url = new URL(`https://${host}/`);
  url.port = targetPort.value || "8443";
  document.querySelector("#preview").textContent = url.href;
}

async function request(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) throw new Error(response?.error || "插件未就绪，请重新打开面板。");
  return response.settings;
}

// Invoke permissions.request directly from the button gesture, before awaiting other work.
async function commit(settings, jump = true) {
  if (busy) return;
  const permissionRequest = settings.enabled && settings.domains.length
    ? chrome.permissions.request({origins: settings.domains.map(originForDomain)})
    : Promise.resolve(true);
  busy = true;
  save.disabled = true;
  addCurrent.disabled = true;
  enabled.disabled = true;
  setStatus("正在保存…");
  try {
    if (!await permissionRequest) throw new Error("未获得网站访问权限，设置未保存。");
    const saved = await request({type: "save-settings", settings});
    savedEnabled = saved.enabled;
    fillForm(saved);
    setStatus(saved.enabled
      ? saved.domains.length ? "已保存，访问这些网站时会自动跳转。" : "已启用，请添加需要自动跳转的网站。"
      : "自动跳转已关闭。", "success");
    if (jump && currentTab?.id) {
      const freshTab = await chrome.tabs.get(currentTab.id);
      const converted = convertUrl(freshTab.url, saved);
      if (converted) {
        await chrome.tabs.update(currentTab.id, {url: converted});
        setStatus("已保存，正在打开转换后的网址。", "success");
      }
    }
  } catch (error) {
    enabled.checked = savedEnabled;
    setStatus(error.message, "error");
  } finally {
    busy = false;
    save.disabled = false;
    addCurrent.disabled = !currentDomain;
    enabled.disabled = false;
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  try { void commit(readForm()); } catch (error) { setStatus(error.message, "error"); }
});
addCurrent.addEventListener("click", () => {
  try {
    const settings = readForm();
    settings.enabled = true;
    settings.domains = [...new Set([...settings.domains, currentDomain])];
    void commit(validateSettings(settings));
  } catch (error) { setStatus(error.message, "error"); }
});
enabled.addEventListener("change", () => {
  try { void commit(readForm(), false); } catch (error) { setStatus(error.message, "error"); }
});
targetPort.addEventListener("input", updatePreview);

async function initialize() {
  save.disabled = true;
  enabled.disabled = true;
  try {
    const [settings, tabs] = await Promise.all([
      request({type: "get-settings"}),
      chrome.tabs.query({active: true, currentWindow: true})
    ]);
    currentTab = tabs[0];
    savedEnabled = settings.enabled;
    if (currentTab?.url?.startsWith("https://")) currentDomain = normalizeDomain(currentTab.url);
    document.querySelector("#current-domain").textContent = currentDomain ?? "请先打开 HTTPS 网站";
    addCurrent.disabled = !currentDomain;
    fillForm(settings);
    if (!settings.domains.length) setStatus("添加网站后，再次访问就会自动跳转。");
    else if (!settings.enabled) setStatus("自动跳转已关闭。");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    save.disabled = false;
    enabled.disabled = false;
  }
}

void initialize();
