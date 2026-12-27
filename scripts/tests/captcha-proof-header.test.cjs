const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const source = fs.readFileSync(path.join(__dirname, "../../src/api/util/utility/captcha.ts"), "utf8");
const match = source.match(/export function captchaKeyFrom\(req: Request\): string \| null \| undefined \{([\s\S]*?)\n\}/);
assert.ok(match, "captchaKeyFrom implementation is present");
const functionBody = match[1].replace(/\(req\.body as \{ captcha_key\?: string \| null \} \| undefined\)/, "req.body");
const captchaKeyFrom = new Function("req", functionBody);
const request = (header, body) => ({ get: (name) => (name === "X-Captcha-Key" ? header : undefined), body });
test("header proof overrides rejected body, even on mobile retries", () => {
    assert.equal(captchaKeyFrom(request("verified", {captcha_key:"rejected"})), "verified");
    assert.equal(captchaKeyFrom(request("verified", {})), "verified");
    assert.equal(captchaKeyFrom(request(undefined, {captcha_key:"form"})), "form");
    assert.equal(captchaKeyFrom(request("", {captcha_key:"form"})), "form");
    assert.equal(captchaKeyFrom(request(undefined, undefined)), undefined);
});
