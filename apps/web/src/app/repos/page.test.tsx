import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ReposPage from "./page";
import { readFolders } from "@/components/local/folder-settings";

vi.mock("@/lib/api-client", () => ({
  api: {
    listRepos: async () => ({ repos: [] }),
    listLocalHosts: async () => ({
      hosts: ["Studio", "Laptop"].map((name) => ({
        id: name,
        name,
        dirs: [{ path: "/src", repoUrl: "git@github.com:example/portal.git" }, { path: "/docs" }],
      })),
    }),
  },
}));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("manages existing machine folders independently of connected repos and other machines", async () => {
  localStorage.setItem(
    "optio.folder-settings.v1.Studio",
    JSON.stringify({ "/docs": { name: "資料", hidden: true } }),
  );
  render(<ReposPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Studio の名称・表示を管理" }));
  expect(screen.getByLabelText("/docs の名称")).toHaveValue("資料");
  expect(screen.getByLabelText("/docs を表示")).not.toBeChecked();
  fireEvent.change(screen.getByPlaceholderText("名称・リポジトリ・パスで検索"), {
    target: { value: "portal" },
  });
  expect(screen.queryByLabelText("/docs の名称")).toBeNull();
  fireEvent.change(screen.getByLabelText("/src の名称"), { target: { value: "サイト" } });
  fireEvent.click(screen.getByText("保存"));
  expect(readFolders("Studio")).toEqual({
    "/src": { name: "サイト", hidden: false },
    "/docs": { name: "資料", hidden: true },
  });
  expect(readFolders("Laptop")).toEqual({});
  expect(screen.getByText(/名称設定済み 2件/)).toBeInTheDocument();
});
