# Optio 日本語版の開発手順

日本語版の変更は個人フォーク内でレビューする。本家の変更は一度別ブランチで検証し、利用中の版への反映は独立した判断にする。

## 変更に着手する前に

1. このフォークの `AGENTS.md` と、手元にある場合は非公開の引き継ぎ資料を確認する。
2. 下記の読み取りと fetch を行う。フォーク側の `main` と `custom` の差分、未マージの PR、既存 worktree を確認する。取得先は `upstream`、変更の送信先は `origin`。
3. 依頼の基準となる画面・API の変更を含むコミットを選ぶ。現行機能が未マージのときは該当 PR の head を基準にし、そのブランチを今回の PR の base にする。統合後は `origin/custom` を使う。基準にしたコミットの SHA を記録する。

```bash
git status --short --branch
git worktree list
git remote -v
git fetch origin
git fetch upstream main
git log --oneline origin/main..origin/custom
git rev-list --left-right --count origin/main...upstream/main
```

### 依頼別の作業場所

起点は必ず確認してから実行する。以下は必要な変更が `custom` に統合済みの例。ブランチ名と保存先は依頼ごとに変える。Codex では作成した worktree を依頼元チャットに紐付ける。

```bash
base=origin/custom
topic=work-list-refresh
dest="$HOME/.codex/worktrees/$topic/optio"
git worktree add --no-track -b "fix/$topic" "$dest" "$base"
cd "$dest"
pnpm install --frozen-lockfile
```

## 検証とレビュー

- Node と pnpm は `.node-version` と `package.json` の `packageManager` に合わせる。新しい worktree は依存関係と出力を別にする。
- ローカル優先の日本語画面では Web ビルド時に `NEXT_PUBLIC_OPTIO_JA_PREVIEW=1` と `NEXT_PUBLIC_OPTIO_LOCAL_FIRST=1` を指定する。後者は初期設定への自動遷移とサンプル置換を抑える。認証や実機接続の代わりにはならない。
- Web は作業一覧、新規作成、会話、マシン一覧のうち変更に関係する画面を確認する。編集前後で同じデータ、幅、操作を使う。疑似データと実機の結果を区別し、画面の用語を変えたときは日本語の訳語と利用手順も照合する。
- API は専用の DB・Redis と模擬ランタイムで検証する。実機のペアリング、外部へのコメント投稿、実行中のセッションを伴うテストは対象と許可を確認する。実行中の処理をテスト用に止めない。
- `pnpm check:changed` と対象テストを実行する。変更したファイルだけを指定してコミットし、`pnpm check:push` 後に作業ブランチを `origin` に push する。フックは維持する。PR は `--repo` と `--base` を明示し、変更の理由・確認手順・未確認範囲を日本語で書く。CI の対象 SHA と実施状況を確認する。CI 未実行は合格に含めない。

## 本家の更新を取り込むとき

1. 最新の `origin` と `upstream/main` を取得する。更新を検討する対象を決め、リリースノートと下記の差分を確認する。
2. `git merge-tree` で競合を確認する。終了コード 1 は競合を示す。通常の作業ブランチには取り込まない。
3. 取り込み作業の依頼があった場合に、対象の統合先から専用の `sync/...` worktree を作る。候補ブランチ内で本家の確定 SHA と統合する。両側の変更を読み、日本語表示、ローカル優先の開始条件、既存 API との互換性を保つ。
4. DB マイグレーション、依存関係、認証、CLI と WebSocket の変更を調べる。開発環境でテストし、更新前と同じ操作を確認する。データ移行を伴う場合はバックアップの復元可否と戻し方を確認する。
5. 個人フォーク内でドラフト PR を作る。統合先の更新後は最新の差分を再確認する。フォークの `main` の同期、独自版へのマージ、利用版の差し替えは別々に扱う。

```bash
git log --oneline origin/main..upstream/main
git diff --stat origin/main...upstream/main
git merge-tree --write-tree --name-only "$base" upstream/main
```

本家の履歴を取り込む PR を squash したときは、本家側のコミットが親として残らない。前回採用した本家 SHA を記録し、次回はその SHA 以降の変更と既に採用済みの差分を照合する。共有ブランチへの強制 push は行わない。
