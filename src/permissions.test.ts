import { describe, expect, it } from "vitest";
import manifest from "../public/manifest.json";
import { ASSISTANTS } from "./assistants";
import { assistantOrigins, COMPLETIONS_ORIGINS } from "./permissions";

describe("assistantOrigins", () => {
  it("should need no site access for assistants that read the question from the URL", () => {
    for (const assistant of ASSISTANTS.filter((p) => p.delivery.kind === "url")) {
      expect(assistantOrigins(assistant)).toEqual([]);
    }
  });

  it.each(ASSISTANTS.filter((p) => p.delivery.kind === "inject").map((p) => [p.id, p]))(
    "should list %s's site in the manifest's optional_host_permissions",
    (_, assistant) => {
      const origins = assistantOrigins(assistant);

      expect(origins).toHaveLength(1);
      expect(manifest.optional_host_permissions).toEqual(expect.arrayContaining(origins));
    },
  );
});

describe("manifest", () => {
  it("should list the completions endpoint as optional", () => {
    expect(manifest.optional_host_permissions).toEqual(expect.arrayContaining(COMPLETIONS_ORIGINS));
  });

  it("should not require any site access at install", () => {
    expect(manifest).not.toHaveProperty("host_permissions");
  });
});
