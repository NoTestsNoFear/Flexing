import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { MarkdownContent } from "@/components/ui/MarkdownContent";

describe("MarkdownContent", () => {
  test("renders structured markdown for post detail views", () => {
    const html = renderToStaticMarkup(
      <MarkdownContent
        variant="detail"
        content={"## What\n\n- First result\n- Second result\n\nUse `pnpm build` to verify."}
      />
    );

    expect(html).toContain("markdown-detail");
    expect(html).toContain("<h2");
    expect(html).toContain("<ul");
    expect(html).toContain("<li");
    expect(html).toContain("<code");
    expect(html).not.toContain("## What");
  });

  test("keeps markdown parsing active in feed previews", () => {
    const html = renderToStaticMarkup(
      <MarkdownContent
        variant="preview"
        content={"### Result\n\nShipped **cleaner** onboarding copy."}
      />
    );

    expect(html).toContain("markdown-preview");
    expect(html).toContain("<h3");
    expect(html).toContain("<strong");
  });
});
