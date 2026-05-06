import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";

describe("admin credentials", () => {
  it("ADMIN_USER is set", () => {
    expect(ENV.adminUser).toBeTruthy();
    expect(typeof ENV.adminUser).toBe("string");
  });

  it("ADMIN_PASS is set", () => {
    expect(ENV.adminPass).toBeTruthy();
    expect(typeof ENV.adminPass).toBe("string");
    expect(ENV.adminPass.length).toBeGreaterThan(0);
  });
});
