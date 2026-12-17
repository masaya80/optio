import { normalizeRepoUrl } from "@optio/shared";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";

type Preference = { name: string; hidden: boolean };
type Preferences = Record<string, Preference>;
const key = (hostId: string) => "optio.folder-settings.v1." + hostId;

export function readFolders(hostId: string): Preferences {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key(hostId)) ?? "{}");
    if (!data || typeof data !== "object") return {};
    return Object.fromEntries(
      Object.entries(data).filter(
        ([, v]) => typeof v?.name === "string" && typeof v.hidden === "boolean",
      ),
    );
  } catch {
    return {};
  }
}

// Display only the repository path. Remotes may include credentials or query strings.
function repositoryPath(remote?: string) {
  if (!remote) return "";
  try {
    return new URL(normalizeRepoUrl(remote)).pathname.slice(1);
  } catch {
    return "";
  }
}

export function FolderSettings({
  machineName,
  hostId,
  dirs,
  initial,
  onClose,
  onSave,
}: {
  hostId: string;
  machineName?: string;
  dirs: { path: string; repoUrl?: string }[];
  initial: Preferences;
  onClose: () => void;
  onSave: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const names = dirs.map(
    ({ path }) => draft[path]?.name.trim().toLowerCase() || path.toLowerCase(),
  );
  const duplicate = new Set(names).size !== names.length;
  const visible = dirs
    .map((d) => ({ ...d, repository: repositoryPath(d.repoUrl) }))
    .filter(({ path, repository }) =>
      [path, repository, draft[path]?.name ?? ""].some((s) =>
        s.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    );
  function save() {
    const entries = dirs.flatMap(({ path }) => {
      const pref = draft[path];
      if (!pref || (!pref.hidden && !pref.name.trim())) return [];
      return [[path, { ...pref, name: pref.name.trim() }]];
    });
    try {
      localStorage.setItem(key(hostId), JSON.stringify(Object.fromEntries(entries)));
    } catch {
      setFailed(true);
      return;
    }
    onSave();
  }
  return (
    <Dialog
      wide
      title={machineName ? machineName + " のフォルダー設定" : "フォルダー設定"}
      description="このブラウザで使う名称と表示を設定します。名称が空欄の場合はパスを表示します。非表示にしてもマシンのアクセス許可は変わりません。"
      onClose={onClose}
      footer={
        <>
          {duplicate && (
            <span role="alert" className="text-sm text-error">
              名称が重複しています。別の名称を指定してください。
            </span>
          )}
          {failed && <span role="alert">ブラウザに保存できませんでした。</span>}
          <Button variant="secondary" onClick={onClose}>
            キャンセル
          </Button>
          <Button disabled={duplicate} onClick={save}>
            保存
          </Button>
        </>
      }
    >
      <input
        type="search"
        className={inputClass()}
        placeholder="名称・リポジトリ・パスで検索"
        aria-label="名称・リポジトリ・パスで検索"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="mt-3 divide-y divide-border">
        {visible.length === 0 && (
          <p className="text-sm text-text-muted">該当するフォルダーはありません。</p>
        )}
        {visible.map(({ path, repository }) => {
          const pref = draft[path] ?? { name: "", hidden: false };
          const update = (change: Partial<Preference>) =>
            setDraft({ ...draft, [path]: { ...pref, ...change } });
          return (
            <div key={path} className="py-3 space-y-2">
              {repository && (
                <div className="break-all text-sm font-medium text-text-heading">{repository}</div>
              )}
              <code className="block break-all text-xs text-text-muted">{path}</code>
              <div className="flex items-center gap-4">
                <input
                  className={inputClass({ size: "sm", className: "min-w-0" })}
                  aria-label={path + " の名称"}
                  placeholder="名称"
                  maxLength={80}
                  value={pref.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
                <label className="flex shrink-0 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    aria-label={path + " を表示"}
                    checked={!pref.hidden}
                    onChange={(e) => update({ hidden: !e.target.checked })}
                  />
                  表示
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}
