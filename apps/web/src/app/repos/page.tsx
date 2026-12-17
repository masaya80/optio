"use client";

import { useEffect, useState } from "react";
import { ManagedChip } from "@/components/ui/managed-chip";
import { usePageTitle } from "@/hooks/use-page-title";
import { api } from "@/lib/api-client";
import Link from "next/link";
import { FolderGit2, Laptop, Lock, Globe, ChevronRight, GitBranch, Box, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { BrandIcon, type Brand } from "@/components/brand-icon";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Panel, PanelEmpty } from "@/components/ui/panel";
import { japanesePreview } from "@/ja/translate";
import { useLocalHosts } from "@/hooks/use-local-hosts";
import { FolderSettings, readFolders } from "@/components/local/folder-settings";
import { Button, ButtonLink } from "@/components/ui/button";

/** The git host's mark, from the repo URL (GitHub unless it says otherwise). */
function repoBrand(repo: { repoUrl?: string; gitPlatform?: string | null }): Brand | null {
  if (repo.gitPlatform === "gitlab") return "gitlab";
  if (repo.gitPlatform === "github") return "github";
  if (repo.gitPlatform === "codecommit") return null;
  const url = (repo.repoUrl ?? "").toLowerCase();
  if (url.includes("codecommit")) return null;
  if (url.includes("gitlab")) return "gitlab";
  if (url.includes("bitbucket")) return "bitbucket";
  return "github";
}

type FolderHost = { id: string; name: string; dirs: { path: string; repoUrl?: string }[] };

function MachineFolders() {
  const { hosts } = useLocalHosts();
  const [editing, setEditing] = useState<FolderHost | null>(null);
  const machines: FolderHost[] = hosts.filter((host) => host.dirs?.length);
  if (!machines.length && !editing) return null;
  return (
    <Panel title="手元のマシン" className="mb-6">
      <div className="divide-y divide-border/60">
        {machines.map((host) => {
          const preferences = readFolders(host.id);
          const named = host.dirs.filter((d) => preferences[d.path]?.name).length;
          const hidden = host.dirs.filter((d) => preferences[d.path]?.hidden).length;
          return (
            <div key={host.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="grid place-items-center w-9 h-9 rounded-xl border border-border/70 bg-bg/60 text-text-muted">
                <Laptop className="size-4" />
              </span>
              <div className="min-w-0 flex-auto">
                <h3 className="text-sm font-medium text-text-heading break-all">{host.name}</h3>
                <p className="mt-1 text-xs text-text-muted">
                  作業フォルダー {host.dirs.length}件 · 名称設定済み {named}件 · 非表示 {hidden}件
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                aria-label={host.name + " の名称・表示を管理"}
                onClick={() => setEditing(host)}
              >
                名称・表示を管理
              </Button>
            </div>
          );
        })}
      </div>
      {editing && (
        <FolderSettings
          hostId={editing.id}
          machineName={editing.name}
          dirs={editing.dirs}
          initial={readFolders(editing.id)}
          onClose={() => setEditing(null)}
          onSave={() => setEditing(null)}
        />
      )}
    </Panel>
  );
}

export default function ReposPage() {
  usePageTitle("Repositories");
  const [repos, setRepos] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listRepos()
      .then((res) => setRepos(res.repos))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  const filtered = repos.filter((repo) =>
    `${repo.fullName} ${repo.defaultBranch}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const privateCount = repos.filter((r) => r.isPrivate).length;

  return (
    <div className="page-column py-6">
      <PageHeader
        icon={FolderGit2}
        title="Repositories"
        description={
          japanesePreview
            ? "手元の作業フォルダーの表示名と、OptioがPRを作成・追跡するリポジトリを管理します。"
            : "Repos Optio can clone into a pod, open PRs against, and watch."
        }
        meta={
          repos.length > 0 ? (
            <span>
              {japanesePreview
                ? `接続済み ${repos.length}件 · 非公開 ${privateCount}件`
                : `${repos.length} repo${repos.length === 1 ? "" : "s"} · ${privateCount} private`}
            </span>
          ) : null
        }
        actions={
          <ButtonLink href="/repos/new">
            <Plus />
            Add Repository
          </ButtonLink>
        }
      />

      <MachineFolders />
      {repos.length > 0 && (
        <ListToolbar
          search={{ value: query, onChange: setQuery, label: "Search repositories" }}
          count={
            japanesePreview ? `接続済み ${filtered.length}件` : `${filtered.length} repositories`
          }
        />
      )}
      {loadError && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-error/20 bg-error/5 p-4 text-sm text-error"
        >
          Could not load repositories. Refresh the page to try again.
        </p>
      )}
      {loading ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-14 skeleton-shimmer rounded-lg" />
          ))}
        </div>
      ) : repos.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title={
            japanesePreview
              ? "Optioの実行環境に接続したリポジトリはありません"
              : "No repositories configured"
          }
          description="Add a GitHub, GitLab, or CodeCommit repo to run PR work against it."
          action={{ label: "Add Repository", href: "/repos/new" }}
        />
      ) : (
        <Panel title="Connected repositories">
          <div className="divide-y divide-border/60">
            {filtered.length === 0 && <PanelEmpty>No repositories match your search.</PanelEmpty>}
            {filtered.map((repo: any) => {
              const brand = repoBrand(repo);
              return (
                <Link
                  key={repo.id}
                  href={`/repos/${repo.id}`}
                  className="group flex items-center gap-3 px-4 py-4 bg-bg-card/40 hover:bg-bg-hover/60 transition-colors"
                >
                  <span className="grid place-items-center w-9 h-9 rounded-xl border border-border/70 bg-bg/60 text-text-muted shrink-0">
                    {brand ? (
                      <BrandIcon brand={brand} className="w-3.5 h-3.5" />
                    ) : (
                      <FolderGit2 className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text-heading truncate">
                        {repo.fullName}
                      </span>
                      {repo.isPrivate ? (
                        <Lock className="w-3 h-3 text-text-muted shrink-0" aria-label="Private" />
                      ) : (
                        <Globe className="w-3 h-3 text-text-muted shrink-0" aria-label="Public" />
                      )}
                      <ManagedChip managedBy={repo.managedBy} className="shrink-0" />
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-4 text-[11px] text-text-muted shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <GitBranch className="w-3 h-3" />
                      <span className="font-mono">{repo.defaultBranch}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Box className="w-3 h-3" />
                      {repo.imagePreset ?? "base"}
                    </span>
                    {repo.autoMerge && (
                      <span className="px-1.5 py-0.5 rounded bg-warning/10 text-warning">
                        auto-merge
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-text-muted/50 group-hover:text-text-muted shrink-0 transition-colors" />
                </Link>
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
}
