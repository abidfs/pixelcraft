import assert from "node:assert/strict";
import test from "node:test";
import { validateWebpageUrl } from "../features/html-to-image/url-validation.ts";

test("webpage URL validation accepts complete public HTTP and HTTPS URLs", () => {
  assert.deepEqual(validateWebpageUrl(" https://example.com/design?q=1 "), {
    ok: true,
    url: "https://example.com/design?q=1"
  });
  assert.deepEqual(validateWebpageUrl("http://8.8.8.8/"), {
    ok: true,
    url: "http://8.8.8.8/"
  });
});

test("webpage URL validation requires a URL and permits only HTTP(S)", () => {
  assert.match(validateWebpageUrl("").error, /Enter a webpage URL/);
  assert.match(validateWebpageUrl("example.com").error, /complete URL/);
  assert.match(validateWebpageUrl("file:///etc/passwd").error, /Only HTTP and HTTPS/);
});

test("webpage URL validation rejects credentials and local network hosts", () => {
  for (const url of [
    "https://user:password@example.com/",
    "http://localhost/",
    "http://printer.local/",
    "http://service.internal/",
    "http://127.0.0.1/",
    "http://2130706433/",
    "http://192.168.1.1/",
    "http://[::1]/"
  ]) {
    assert.equal(typeof validateWebpageUrl(url).error, "string", `${url} should be rejected`);
  }
});
