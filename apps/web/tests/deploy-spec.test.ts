import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const spec = readFileSync(new URL("../../../.do/app.yaml", import.meta.url), "utf8");

describe("the deployment spec of production", () => {
  it("the spec carries the access and no legacy flag", () => {
    const services = spec.slice(spec.indexOf("\nservices:"));
    expect(services).toMatch(/- key: APP_ACCESS\n {8}scope: RUN_TIME\n {8}value: closed\n/);
    expect(spec.match(/key: APP_ACCESS/g)).toHaveLength(1);
    expect(spec).not.toMatch(/AUTH_ENABLED|AUTH_SIGNUP/);
  });

  it("the architecture model says the site is the app, closed in production", () => {
    const model = readFileSync(new URL("../../../docs/architecture/kridoc.c4", import.meta.url), "utf8");
    expect(model).toContain("The app, one build everywhere");
    expect(model).toContain("Closed in production (APP_ACCESS)");
    expect(model).not.toContain("coming-soon page today");
  });
});
