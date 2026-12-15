import { afterEach, describe, expect, it } from "vitest";
import { installJapanesePreview } from "./display";
import { localize, sampleText } from "./translate";
import samples from "./samples.json";

describe("Japanese Optio preview", () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    document.body.replaceChildren();
  });
  it("renders the translated navigation, filters and elapsed time after updates", async () => {
    document.body.innerHTML = '<button title="Work">New work</button><main></main>';
    stop = installJapanesePreview();
    const button = document.querySelector("button")!;
    expect(button.title).toBe("作業");
    expect(button.textContent).toBe("新規作成");
    button.setAttribute("aria-label", "Refresh");
    const main = document.querySelector("main")!;
    main.innerHTML = "<span>12m ago</span>";
    await Promise.resolve();
    expect(button.getAttribute("aria-label")).toBe("更新");
    expect(main.textContent).toBe("12分前");
    main.firstChild!.firstChild!.nodeValue = "3h ago";
    await Promise.resolve();
    expect(main.textContent).toBe("3時間前");
  });
  it("does not edit form values, terminal logs, user content or executable code", () => {
    document.body.innerHTML =
      '<input placeholder="Search" value="Work"><textarea>Delete</textarea><code>Work</code><div class="xterm">Delete</div><div class="chat-md">Save</div><div contenteditable>Work</div><select><option>Work</option><option value="x">Save</option></select>';
    stop = installJapanesePreview();
    expect(document.querySelector("input")!.value).toBe("Work");
    expect(document.querySelector("input")!.placeholder).toBe("検索");
    expect(document.querySelector("textarea")!.value).toBe("Delete");
    expect(document.querySelector("code")!.textContent).toBe("Work");
    expect(document.querySelector(".xterm")!.textContent).toBe("Delete");
    expect(document.querySelector(".chat-md")!.textContent).toBe("Save");
    expect(document.querySelector("[contenteditable]")!.textContent).toBe("Work");
    expect(Array.from(document.querySelectorAll("option")).map((o) => o.value)).toEqual([
      "Work",
      "x",
    ]);
  });
  it("translates the sample chat and preserves the template variables", () => {
    expect(sampleText("Search feels faster")).toContain("検索");
    expect(localize("Example · Build a faster product search")).toContain("商品検索");
    expect(localize(" Unknown data ")).toBe(" Unknown data ");
    for (const [original, ja] of Object.entries(samples)) {
      expect(ja.match(/{{[^}]+}}/g)?.sort()).toEqual(original.match(/{{[^}]+}}/g)?.sort());
    }
  });
});
