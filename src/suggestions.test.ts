import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeXml, mentionSuggestions, questionCompletions } from "./suggestions";

describe("mentionSuggestions", () => {
  it("should suggest Claude when inserting @cl", () => {
    expect(mentionSuggestions("@cl")).toEqual([
      { content: "@claude ", description: "<match>@claude</match> <dim>— ask Claude</dim>" },
    ]);
  });

  it("should suggest every assistant when inserting a bare @", () => {
    const contents = mentionSuggestions("@").map((s) => s.content);

    expect(contents).toContain("@gpt ");
    expect(contents).toContain("@claude ");
    expect(contents).toContain("@lumo ");
  });

  it("should suggest the first matching alias of each assistant", () => {
    expect(mentionSuggestions("@p").map((s) => s.content)).toEqual(["@pplx ", "@proton "]);
  });

  it("should match partial aliases case-insensitively", () => {
    expect(mentionSuggestions("@CL").map((s) => s.content)).toEqual(["@claude "]);
  });

  it("should not suggest anything once the question has started", () => {
    expect(mentionSuggestions("@claude how")).toEqual([]);
  });

  it("should not suggest anything without a leading mention", () => {
    expect(mentionSuggestions("claude")).toEqual([]);
    expect(mentionSuggestions("")).toEqual([]);
  });

  it("should not suggest anything for an unknown alias", () => {
    expect(mentionSuggestions("@xyz")).toEqual([]);
  });
});

describe("escapeXml", () => {
  it("should escape all XML special characters", () => {
    expect(escapeXml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;",
    );
  });

  it("should leave plain text untouched", () => {
    expect(escapeXml("how to center a div")).toBe("how to center a div");
  });
});

describe("questionCompletions", () => {
  function mockSuggestResponse(completions: string[]) {
    const fetchMock = vi.fn().mockResolvedValue({ json: async () => ["", completions] });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function requestedQuery(fetchMock: ReturnType<typeof vi.fn>) {
    return new URL(fetchMock.mock.calls[0][0] as string).searchParams.get("q");
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should highlight the typed prefix of each completion", async () => {
    mockSuggestResponse(["center a div", "center a div vertically"]);

    expect(await questionCompletions("center a")).toEqual([
      { content: "center a div", description: "<match>center a</match> div" },
      {
        content: "center a div vertically",
        description: "<match>center a</match> div vertically",
      },
    ]);
  });

  it("should strip the mention before querying Google", async () => {
    const fetchMock = mockSuggestResponse([]);

    await questionCompletions("@claude center a div");

    expect(requestedQuery(fetchMock)).toBe("center a div");
  });

  it("should keep the typed mention in the suggested content", async () => {
    mockSuggestResponse(["center a div"]);

    const [suggestion] = (await questionCompletions("@Claude center"))!;

    expect(suggestion.content).toBe("@Claude center a div");
  });

  it("should lowercase the question before querying", async () => {
    const fetchMock = mockSuggestResponse([]);

    await questionCompletions("Center A Div");

    expect(requestedQuery(fetchMock)).toBe("center a div");
  });

  it("should return at most 5 completions", async () => {
    mockSuggestResponse(["a1", "a2", "a3", "a4", "a5", "a6", "a7"]);

    expect(await questionCompletions("a")).toHaveLength(5);
  });

  it("should escape completions that don't start with the question", async () => {
    mockSuggestResponse(["<b>bold</b> & more"]);

    const [suggestion] = (await questionCompletions("html"))!;

    expect(suggestion.description).toBe("&lt;b&gt;bold&lt;/b&gt; &amp; more");
  });

  it("should not query Google when the question is empty", async () => {
    const fetchMock = mockSuggestResponse([]);

    expect(await questionCompletions("   ")).toEqual([]);
    expect(await questionCompletions("@claude ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should return null when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    expect(await questionCompletions("center")).toBeNull();
  });

  it("should abort the previous request when a new one starts", async () => {
    const fetchMock = mockSuggestResponse(["center a div"]);

    const first = questionCompletions("cen");
    const second = questionCompletions("center");

    const firstSignal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    expect(firstSignal.aborted).toBe(true);
    await Promise.all([first, second]);
  });
});
