import assert from "node:assert/strict";
import test from "node:test";
import {buildRules, convertUrl, parseDomains, validateSettings} from "../core.js";

const settings = {enabled: true, sourcePort: 443, targetPort: 8443, domains: ["example.com"]};

test("default and explicit HTTPS ports preserve the complete URL", () => {
  for (const url of [
    "https://example.com/path%2Fpart?a=1&a=2#section",
    "https://example.com:443/path%2Fpart?a=1&a=2#section"
  ]) {
    assert.equal(convertUrl(url, settings), "https://example.com:8443/path%2Fpart?a=1&a=2#section");
  }
});

test("scope excludes other hosts, subdomains, HTTP and non-source ports", () => {
  const regex = new RegExp(buildRules(settings)[0].condition.regexFilter, "i");
  for (const url of [
    "http://example.com/", "https://other.com/", "https://app.example.com/",
    "https://example.com.evil.test/", "https://example.com:444/",
    "https://example.com:8443/", "https://example.com@evil.test/"
  ]) {
    assert.equal(convertUrl(url, settings), null, url);
    assert.equal(regex.test(url), false, url);
  }
});

test("redirect rules apply to page navigation and modify only the port", () => {
  const [rule] = buildRules(settings);
  assert.deepEqual(rule.condition.resourceTypes, ["main_frame"]);
  assert.deepEqual(rule.action, {type: "redirect", redirect: {transform: {port: "8443"}}});
  const regex = new RegExp(rule.condition.regexFilter, "i");
  for (const url of ["https://example.com", "https://EXAMPLE.com:443/x", "https://example.com/?x=1#s"]) {
    assert.ok(regex.test(url), url);
  }
  assert.deepEqual(buildRules({...settings, enabled: false}), []);
  assert.deepEqual(buildRules({...settings, domains: []}), []);
});

test("custom ports and conversion back to default 443 do not re-match", () => {
  const custom = {...settings, sourcePort: 8443, targetPort: 443};
  const regex = new RegExp(buildRules(custom)[0].condition.regexFilter);
  const converted = convertUrl("https://example.com:8443/a?q=1#x", custom);
  assert.equal(converted, "https://example.com/a?q=1#x");
  assert.ok(regex.test("https://example.com:8443/a?q=1#x"));
  assert.equal(regex.test(converted), false);
  assert.equal(convertUrl(converted, custom), null);
});

test("domain parsing handles pasted links, IDN, IPv4 and IPv6", () => {
  assert.deepEqual(parseDomains("https://EXAMPLE.com/path\nexample.com,例子.测试；127.0.0.1 [::1]"),
    ["example.com", "xn--fsqu00a.xn--0zwm56d", "127.0.0.1", "[::1]"]);
  for (const domain of ["xn--fsqu00a.xn--0zwm56d", "127.0.0.1", "[::1]", "localhost"]) {
    const specific = {...settings, domains: [domain]};
    const source = `https://${domain}/p?q=a#x`;
    assert.ok(new RegExp(buildRules(specific)[0].condition.regexFilter).test(source));
    assert.equal(convertUrl(source, specific), `https://${domain}:8443/p?q=a#x`);
  }
});

test("invalid input and same source/target are rejected", () => {
  for (const port of [0, 65536, "1.5", "44e3", "", -1]) {
    assert.throws(() => validateSettings({...settings, targetPort: port}));
  }
  assert.throws(() => validateSettings({...settings, targetPort: 443}));
  for (const domain of ["*", "https://user:pass@example.com", "file:///tmp/x", "exa mple.com"]) {
    assert.throws(() => validateSettings({...settings, domains: [domain]}));
  }
});
