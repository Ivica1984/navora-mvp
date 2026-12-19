// SIGNED-OUT-SAID, staging line (brief docs/agents/briefs/SIGNED-OUT-SAID.md «Staging», proposal (2) of #2806):
// path 27 logs which key signed her access token, `alg` and `kid` only, never the cookie, token, payload or signature.
// Synthetic tokens only; the signature is a fixed word, nothing is signed or verified here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { tokenHeaderLine } from "../staging-smoke/target";

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const PAYLOAD = { sub: "00000000-0000-4000-8000-000000000027", email: "pflege.test@navora.test", role: "authenticated" };
const SIGNATURE = "c3ludGhldGlzY2hlLXNpZ25hdHVy";
const token = (header: unknown) => `${b64(header)}.${b64(PAYLOAD)}.${SIGNATURE}`;
const session = (accessToken: string) => ({ access_token: accessToken, refresh_token: "synthetic-refresh-27", token_type: "bearer", user: PAYLOAD });
const cookieValue = (value: unknown) => `base64-${Buffer.from(JSON.stringify(value)).toString("base64url")}`;
const NAME = "sb-stagingref-auth-token";

describe("tokenHeaderLine", () => {
  it("names alg and kid of an ES256 token in one whole cookie, and nothing else of it", () => {
    const access = token({ alg: "ES256", kid: "5f0c1e2a-key", typ: "JWT" });
    const value = cookieValue(session(access));
    const line = tokenHeaderLine([{ name: NAME, value }, { name: "other", value: "x" }], "path 27");
    expect(line).toBe("[smoke-action] path 27: access token header: alg=ES256 kid=5f0c1e2a-key");
    for (const secret of [access, value, b64(PAYLOAD), SIGNATURE, "synthetic-refresh-27", PAYLOAD.email, PAYLOAD.sub]) {
      expect(line).not.toContain(secret);
    }
  });

  it("joins chunks in number order (.10 after .2), not in name order", () => {
    const value = cookieValue(session(token({ alg: "ES256", kid: "k1" })));
    const size = Math.ceil(value.length / 11);
    const chunks = Array.from({ length: 11 }, (_, i) => ({ name: `${NAME}.${i}`, value: value.slice(i * size, (i + 1) * size) }));
    const shuffled = [...chunks].sort((a, b) => (a.name < b.name ? -1 : 1)); // .0 .1 .10 .2 …
    expect(tokenHeaderLine(shuffled, "path 27")).toBe("[smoke-action] path 27: access token header: alg=ES256 kid=k1");
  });

  it("says kid=none for a symmetric key without kid (the AUT-409 case)", () => {
    const value = cookieValue(session(token({ alg: "HS256", typ: "JWT" })));
    expect(tokenHeaderLine([{ name: NAME, value }], "path 27")).toBe("[smoke-action] path 27: access token header: alg=HS256 kid=none");
  });

  it("reads a plain JSON cookie as well (no base64- prefix)", () => {
    const value = JSON.stringify(session(token({ alg: "RS256", kid: "r" })));
    expect(tokenHeaderLine([{ name: NAME, value }], "p")).toBe("[smoke-action] p: access token header: alg=RS256 kid=r");
  });

  it("ignores the code verifier and never throws on what it cannot read; the reason carries no content", () => {
    const cases: Array<[Array<{ name: string; value: string }>, string]> = [
      [[], "no session cookie"],
      [[{ name: `${NAME}-code-verifier`, value: "verifier-secret" }], "no session cookie"],
      [[{ name: NAME, value: "base64-%%%not-json" }], "cookie is not a session"],
      [[{ name: NAME, value: cookieValue({ access_token: "only-one-part" }) }], "no access token"],
      [[{ name: NAME, value: cookieValue(session(`${Buffer.from("not json").toString("base64url")}.x.y`)) }], "cookie is not a session"],
      [[{ name: NAME, value: cookieValue(session(token({ kid: "k" }))) }], "alg missing or unexpected"],
      [[{ name: NAME, value: cookieValue(session(token({ alg: "ES256", kid: "<script>secret</script>" }))) }], "kid unexpected"],
      [[{ name: NAME, value: cookieValue(session(token({ alg: "ES256", kid: 7 }))) }], "kid unexpected"],
      [[{ name: NAME, value: "a" }, { name: `${NAME}.0`, value: "b" }], "whole and chunked cookie at once"],
      [[{ name: NAME, value: "a" }, { name: "sb-otherref-auth-token", value: "b" }], "session cookies of more than one project"],
    ];
    for (const [cookies, reason] of cases) {
      const line = tokenHeaderLine(cookies, "path 27");
      expect(line).toBe(`[smoke-action] path 27: access token header not readable (${reason})`);
      expect(line).not.toContain("secret");
    }
  });

  it("path 27 logs the line from her other device's cookies, before the sign-out", () => {
    const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");
    const start = spec.indexOf('test("path 27:');
    const body = spec.slice(start, spec.indexOf("\ntest(", start + 1));
    const logged = body.indexOf('console.log(tokenHeaderLine(await other.cookies(), "path 27"))');
    expect(logged).toBeGreaterThan(0);
    expect(logged).toBeLessThan(body.indexOf("await button.click()"));
    // Only this helper looks at session cookies in the smoke; no line prints a cookie value.
    expect(spec).not.toMatch(/console\.log\([^)]*\.value/);
  });
});
