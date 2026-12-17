import { describe, expect, it } from "vitest";
import { getAssistant, parseMention, ASSISTANTS, type Delivery } from "./assistants";

describe("parseMention", () => {
  it("should match when inserting @claude", () => {
    const mention = parseMention("@claude how to center a div");

    expect(mention?.assistant.id).toBe("claude");
    expect(mention?.alias).toBe("claude");
    expect(mention?.question).toBe("how to center a div");
  });

  it("should match any alias of a assistant", () => {
    expect(parseMention("@pplx best ssd")?.assistant.id).toBe("perplexity");
    expect(parseMention("@perplexity best ssd")?.assistant.id).toBe("perplexity");
  });

  it("should match aliases case-insensitively and keep the typed casing", () => {
    const mention = parseMention("@Claude hi");

    expect(mention?.assistant.id).toBe("claude");
    expect(mention?.alias).toBe("Claude");
  });

  it("should return an empty question when only the mention is typed", () => {
    expect(parseMention("@claude")?.question).toBe("");
    expect(parseMention("@claude   ")?.question).toBe("");
  });

  it("should ignore surrounding whitespace", () => {
    expect(parseMention("   @gpt   explain monads  ")?.question).toBe("explain monads");
  });

  it("should keep line breaks inside the question", () => {
    expect(parseMention("@claude first line\nsecond line")?.question).toBe(
      "first line\nsecond line",
    );
  });

  it("should return null for an unknown alias", () => {
    expect(parseMention("@nobody hello")).toBeNull();
  });

  it("should return null when the text doesn't start with a mention", () => {
    expect(parseMention("hello @claude")).toBeNull();
    expect(parseMention("how to center a div")).toBeNull();
  });
});

describe("getAssistant", () => {
  it("should return the assistant with the given id", () => {
    expect(getAssistant("lumo").name).toBe("Lumo");
  });

  it("should fall back to the first assistant for an unknown id", () => {
    expect(getAssistant("nope")).toBe(ASSISTANTS[0]);
  });
});

describe("ASSISTANTS", () => {
  it("should have unique ids", () => {
    const ids = ASSISTANTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("should not share aliases between assistants", () => {
    const aliases = ASSISTANTS.flatMap((p) => p.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
  });

  it("should use lowercase aliases so mentions can match them", () => {
    for (const alias of ASSISTANTS.flatMap((p) => p.aliases)) {
      expect(alias).toBe(alias.toLowerCase());
    }
  });

  const byDelivery = <K extends Delivery["kind"]>(kind: K) =>
    ASSISTANTS.flatMap((p) =>
      p.delivery.kind === kind
        ? [[p.id, p.delivery as Extract<Delivery, { kind: K }>] as const]
        : [],
    );

  it.each(byDelivery("url"))("should encode the question into a valid %s URL", (_, delivery) => {
    const question = "c++ & rust? 100% #1 / a=b";
    const url = new URL(delivery.url(question));

    expect(url.protocol).toBe("https:");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("q")).toBe(question);
  });

  it.each(byDelivery("inject"))("should open a plain https page for %s", (_, delivery) => {
    const url = new URL(delivery.url);

    expect(url.protocol).toBe("https:");
    expect(url.search).toBe("");
    expect(delivery.composer).not.toBe("");
  });
});
