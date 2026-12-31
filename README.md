# HTTPS 端口自动跳转

适用于 Chrome / Microsoft Edge 的 Manifest V3 浏览器扩展。访问已添加的域名时，自动将 HTTPS 的默认端口 `443` 转为 `8443`，并在当前标签页打开新网址。无需再次点击按钮。

```text
https://example.com/path?a=1#section
→ https://example.com:8443/path?a=1#section
```

## 安装

1. 解压 `https-port-redirector.zip`，保留包含 `manifest.json` 的文件夹。
2. Chrome 打开 `chrome://extensions/`，Edge 打开 `edge://extensions/`。
3. 开启“开发者模式”，点击“加载已解压的扩展程序”，选择该文件夹。
4. 将“HTTPS 端口自动跳转”固定到浏览器工具栏。

## 使用

1. 打开需要转换的 HTTPS 网站，点击插件图标。
2. 点击“添加当前网站并跳转”，允许该网站的访问权限。
3. 当前标签页立即打开转换后的网址。以后访问这个域名的原端口时，插件会自动跳转。

也可以在面板中输入多个域名（每行一个）或粘贴完整网址，修改原端口、目标端口后点击“保存设置”。右上方开关可暂停自动跳转，域名列表和端口设置会保留。保存时，当前页面若符合规则，也会跳转。

## 范围与行为

- 初始域名列表为空，只转换你明确添加的域名；每个域名单独授权。
- 子域名单独添加。例如添加 `example.com` 不会转换 `app.example.com`。
- 只转换 HTTPS 页面导航，保留域名、路径、查询参数和锚点；HTTP 和页面中的图片、接口请求不在转换范围内。
- 未写端口的 HTTPS 网址按 `443` 处理；已使用目标端口的网址不会再次匹配同一规则。
- 支持自定义端口 `1–65535`，原端口与目标端口必须不同。所有已添加域名使用同一组端口。
- 目标服务器需要实际监听对应端口，并提供可用的 HTTPS 证书。插件只更改访问网址。
- 网站登录状态能否沿用取决于网站自身的 Cookie 和登录设计。
- 设置和规则保存在本机，无需后端，也不上传浏览记录。

## 本地验证

安装 Node.js 后，在此目录运行 `npm test`。不需要安装任何 npm 依赖。

实现使用浏览器的 `declarativeNetRequest` 动态规则，规则在页面请求发出前修改端口，保存后可在浏览器后台工作。

参考：[Chrome declarativeNetRequest 官方文档](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)。

## 在线测试网站推荐

- [ip.bieringer.net](https://ip.bieringer.net/)

- [Outgoing port tester](http://portquiz.net/)