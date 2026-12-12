---
description: 檢查並引導所有前置作業（GitHub CLI、GitHub 登入、建立 Repo），把專案推上 GitHub，並將前端部署到 GitHub Pages
argument-hint: "[repo 名稱]（選填，預設為目前資料夾名稱）"
allowed-tools: Bash, PowerShell, Read, Write, Edit, Glob, Grep, AskUserQuestion
---

# /deploy_github_page

使用者提供的參數：`$ARGUMENTS`（可能是空的；若有值，視為想要的 GitHub repo 名稱）

## 目標

在**任何人下載這個專案後的電腦上**，一步步檢查並補齊前置條件，最後完成：

1. 專案原始碼出現在 `https://github.com/<GitHub 帳號>/<REPO>`
2. 前端靜態網站部署到 GitHub Pages：`https://<GitHub 帳號>.github.io/<REPO>/`

### 架構（先讀懂再部署）

- **GitHub Pages 只放前端**（靜態檔案），不能跑 Node 伺服器。
- **後端 API 在 Vercel**：`api/index.ts` 把 `server/app.ts` 的 Express app 當成 Vercel Function，資料存在 Turso（透過 Vercel Marketplace 開通，連線資訊是 Vercel 專案的環境變數 `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`）。Vercel 專案已連到 GitHub repo，**push 到 `main` 就會在雲端自動部署後端**，不需要在本機部署。
- **前端怎麼找到後端**：建置時讀取 commit 進 repo 的 `.env.production` 裡的 `VITE_API_BASE`（Vercel 正式網址，不是秘密），寫進 JS。登入用 `Authorization: Bearer` token（存在 localStorage），因為跨網域的 cookie 會被瀏覽器擋掉。
- **後端只接受白名單來源**：`server/app.ts` 的 `ALLOWED_ORIGINS`（預設 `http://localhost:3000,https://yenchuntung.github.io`，可用 Vercel 環境變數覆蓋）。部署到別的 GitHub 帳號時，`https://<帳號>.github.io` 必須在白名單裡，否則註冊會被 CORS 擋掉（見第 10 步）。

使用者可能是第一次用 GitHub、還沒安裝 `gh`、還沒登入、還沒有 repo，甚至專案還不是 git repo。每一關都要先**檢查**，缺什麼就**引導補上**，補完再**重新檢查**，確認通過才進下一關。不要跳關，也不要假設任何東西已經就緒。

## 通用規則（每一步都適用）

- **用使用者的語言回覆**（使用者用中文就用中文）。每完成一關，用一句話回報結果，例如「✅ 已登入 GitHub，帳號：xxx」。
- **不要寫死帳號**：GitHub 帳號一律從 `gh api user --jq .login` 取得，因為執行這個指令的人不一定是原作者。
- **Shell**：以下指令以 Bash（Windows 上是 Git Bash）撰寫。每次 Bash 呼叫都是新的 shell，變數不會保留，所以每次都要重新定義需要的變數（例如 `GH`、`OWNER`、`REPO`）。
- **Windows Git Bash 路徑陷阱（一定要遵守）**：Git Bash 會把 `--base=/repo/` 這類參數自動改寫成 `--base=C:/Program Files/Git/repo/`，導致網站資源路徑全壞。所以：
  - 執行 `npm` / `npx` / `gh api` 時，在指令前加上 `MSYS_NO_PATHCONV=1`（在 macOS / Linux 上無害）。
  - 加了 `MSYS_NO_PATHCONV=1` 之後，傳給 Node 的暫存資料夾路徑要先轉成 Windows 格式：`SITE_ARG=$(cygpath -m "$SITE" 2>/dev/null || echo "$SITE")`。
- **互動式指令**：不要直接在前景執行會等待鍵盤輸入的指令（會卡住）。登入流程請照第 3 步的做法。
- **安全**：絕對不要 `git push --force` 到原始碼分支（main 等）；只有 `gh-pages` 這個部署用分支可以強制覆蓋。不要顯示或記錄任何 token。
- **任何一步失敗**：說清楚失敗在哪一步、錯誤訊息重點、使用者下一步要做什麼，然後停下來，不要硬做。

---

## 第 0 步：確認在專案根目錄、而且是 Vite 前端

- 確認目前目錄有 `package.json`。
- 讀 `package.json` 的 `scripts.build`，確認是用 `vite build` 建置（本專案是）。如果不是 Vite 專案，告訴使用者這個指令目前只支援 Vite 前端，然後停止。
- 如果沒有 `node_modules`，執行 `npm install`。

## 第 1 步：檢查 Git

```bash
git --version
```

- 找不到 git：引導安裝後再重新檢查。
  - Windows：`winget install --id Git.Git -e --source winget`
  - macOS：`xcode-select --install` 或 `brew install git`
  - Linux：用發行版套件管理員（例如 `sudo apt install git`）
- Git 的提交者身分（`user.name` / `user.email`）等登入 GitHub 後在第 4 步處理。

## 第 2 步：檢查 GitHub CLI（gh）

每次 Bash 呼叫開頭都用這段找出 `gh`（剛用 winget 安裝完，目前的 shell 還找不到 `gh`，必須退回完整路徑）：

```bash
GH="$(command -v gh 2>/dev/null)"
[ -z "$GH" ] && [ -x "/c/Program Files/GitHub CLI/gh.exe" ] && GH="/c/Program Files/GitHub CLI/gh.exe"
[ -z "$GH" ] && echo "GH_NOT_FOUND" || "$GH" --version
```

- 如果輸出 `GH_NOT_FOUND`：先告訴使用者「需要安裝 GitHub CLI 才能建立 repo 和部署」，然後安裝：
  - Windows：`winget install --id GitHub.cli -e --source winget --accept-package-agreements --accept-source-agreements --disable-interactivity`
  - macOS：`brew install gh`
  - Linux：依照 https://github.com/cli/cli/blob/trunk/docs/install_linux.md
  - 無法自動安裝時（沒有 winget/brew、權限不足），請使用者手動安裝後回來告訴你。
- 安裝後重跑上面那段，確認拿得到 `gh --version` 才往下。

## 第 3 步：檢查 GitHub 登入（未登入時引導登入）

```bash
"$GH" auth status
```

- 結束碼 0 → 已登入，跳到「登入後設定」。
- 結束碼非 0（例如 `You are not logged into any GitHub hosts`）→ 告訴使用者「你還沒登入 GitHub，我現在幫你開始登入流程」，然後：

1. **在背景啟動網頁登入**（用 Bash 工具的 `run_in_background: true`；`< /dev/null` 讓 gh 不等鍵盤，直接印出一次性驗證碼並開始等待授權）：

   ```bash
   GH="..."   # 同第 2 步
   "$GH" auth login --hostname github.com --git-protocol https --web --skip-ssh-key < /dev/null > "${TMPDIR:-/tmp}/deploy_github_page_login.txt" 2>&1
   ```

2. **讀出驗證碼**（最多等約 20 秒）：

   ```bash
   F="${TMPDIR:-/tmp}/deploy_github_page_login.txt"
   for i in $(seq 1 20); do grep -q "login/device" "$F" 2>/dev/null && break; sleep 1; done; cat "$F"
   ```

   輸出會像：`! One-time code (ABCD-1234) copied to clipboard` 和 `Open this URL to continue in your web browser: https://github.com/login/device`。

3. **清楚告訴使用者怎麼做**（驗證碼要醒目）：
   - 用瀏覽器打開 https://github.com/login/device
   - 還沒有 GitHub 帳號的話，先到 https://github.com/signup 註冊，再回到上面的網址
   - 輸入驗證碼 **ABCD-1234**（已複製到剪貼簿），按 **Authorize GitHub CLI** 授權
   - 授權完成後我會自動繼續（驗證碼約 15 分鐘內有效）

4. **等待登入完成**（單一 Bash 呼叫，timeout 設 600000）：

   ```bash
   GH="..."   # 同第 2 步
   for i in $(seq 1 115); do "$GH" auth status >/dev/null 2>&1 && { echo LOGGED_IN; break; }; sleep 5; done
   "$GH" auth status
   ```

   - 看到 `LOGGED_IN` → 繼續。
   - 逾時還沒登入 → 問使用者是否已完成授權；需要的話重新產生驗證碼（回到 3-1）。
   - 備案：如果背景登入一直不成功，請使用者自己在提示列輸入 `! gh auth login --web`（或在另一個終端機執行 `gh auth login`），完成後告訴你，你再重新檢查 `gh auth status`。

### 登入後設定（每次都做，重複執行無害）

```bash
GH="..."   # 同第 2 步
"$GH" auth setup-git                 # 讓 git push 使用 gh 的登入憑證
OWNER=$("$GH" api user --jq .login)  # 目前登入的 GitHub 帳號
echo "OWNER=$OWNER"
```

回報：「✅ 已登入 GitHub，帳號：`OWNER`」。

## 第 4 步：準備本機 git repo

1. 若不是 git repo（`git rev-parse --is-inside-work-tree` 失敗）→ `git init -b main`。
2. **提交者身分**：若 `git config user.email` 是空的，用 GitHub 帳號設定在**這個 repo**（不改全域設定，並使用 GitHub 的 noreply 信箱保護隱私）：

   ```bash
   GH="..."   # 同第 2 步
   git config user.name  "$("$GH" api user --jq '.name // .login')"
   git config user.email "$("$GH" api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
   ```

3. **`.gitignore` 檢查**：確保至少忽略以下項目（缺的就補上，不要刪掉原有內容）：
   `node_modules/`、`build/`、`dist/`、`.env`、`.env.*`、`.vercel`、`*.sqlite`、`*.sqlite-*`、`cookies.txt`、`.claude/settings.local.json`、`.claude/worktrees/`
   另外要有一行 `!.env.production`，而且要放在所有 `.env*` 規則**之後**（Vercel CLI 的 `env pull` 會在檔尾追加 `.env*`，會蓋掉前面的例外）。用 `git check-ignore -v .env.production` 確認它沒有被忽略（沒有輸出，或輸出的規則以 `!` 開頭都代表 OK）。
4. **未提交的變更**：執行 `git status --short`。
   - 有變更時，列出檔案並用 AskUserQuestion 問：「全部提交後部署（建議）」/「只部署已提交的內容」/「取消」。
5. **安全檢查**（提交前）：
   - 已追蹤或將提交的檔案中，不可以有：`.env*`（`.env.example` 和 `.env.production` 除外；`.env.production` 只能放 `VITE_` 開頭的公開設定，裡面出現 token、密碼、`TURSO_` 等秘密就停下來）、`*.pem`、`*.key`、`id_rsa*`、`cookies.txt`、`*.sqlite*`。發現就停下來問使用者，並建議加入 `.gitignore`。
   - 先 `git add -A`，再掃描疑似寫死的金鑰：
     ```bash
     git grep --cached -nIiE "(api[_-]?key|secret|token|password)\s*[:=]\s*['\"][^'\"]{8,}" -- . ':!package-lock.json'
     ```
     有結果就把可疑的行給使用者確認，不要自動提交。
   - 單檔超過 50 MB 要警告（GitHub 上限 100 MB）。
6. 提交：`git commit -m "Prepare deploy to GitHub"`（沒有變更就略過）。確認至少有一個 commit（`git log --oneline -1`）。

## 第 5 步：檢查 / 建立 GitHub repo

1. **已經有 `origin`**（`git remote get-url origin` 成功）：從網址解析出 `OWNER/REPO`，用 `"$GH" repo view OWNER/REPO` 確認存在且可存取。
   - 沒有給參數，或參數和 `REPO` 相同 → 直接用它，跳到第 6 步。
   - **參數和 `REPO` 不同**（使用者想用新名稱）→ 先查 `"$GH" repo view "$OWNER/<參數>"` 是否已存在，再用 AskUserQuestion 問：
     - **改名既有 repo（建議）**：`"$GH" repo rename <參數> -R "$OWNER/$REPO" --yes`，再 `git remote set-url origin "https://github.com/$OWNER/<參數>.git"`。歷史保留、Pages 設定會跟著帶過去，舊的 GitHub 網址會自動轉址，但**舊的 Pages 網址會變成 404**。新名稱已存在時不能選這個。
     - **另建一個新 repo**：照下面第 2 點建立 `<參數>`，再用 `git remote set-url origin ...` 改指向新 repo；舊 repo 和舊網站保留不動。
     - **維持部署到舊 repo**：忽略參數。
   - 之後的步驟一律用新的 `REPO`。第 7 步的 `--base` 會跟著變，所以一定要重新建置，不能沿用舊的建置產物。
2. **沒有 `origin`**：
   - 決定 repo 名稱：參數有給就用參數，否則用目前資料夾名稱。只保留 `A-Z a-z 0-9 . _ -`，其他字元換成 `-`。
   - 檢查是否已存在：`"$GH" repo view "$OWNER/$REPO" --json name,isEmpty,visibility`
     - **已存在**：問使用者要「使用這個既有 repo」還是「換一個名稱」。使用既有 repo 時執行 `git remote add origin https://github.com/$OWNER/$REPO.git`。
     - **不存在**：告訴使用者「你還沒有這個 repo，我會幫你建立」，用 AskUserQuestion 一次確認：
       - repo 名稱（顯示預設值，可改）
       - 公開程度：**Public（建議）**：免費帳號只有公開 repo 能使用 GitHub Pages；**Private**：需要 GitHub Pro/Team 才能開 Pages
     - 確認後建立：

       ```bash
       GH="..."   # 同第 2 步
       "$GH" repo create "$OWNER/$REPO" --public --source=. --remote=origin --description "Deployed with /deploy_github_page"
       ```
       （選 Private 就把 `--public` 換成 `--private`。）

       如果出現 `current directory is not a git repository`（例如在 git worktree 裡，`.git` 是檔案而不是資料夾），repo 並不會被建立；改用不帶 `--source` 的方式，再手動加 remote：

       ```bash
       "$GH" repo create "$OWNER/$REPO" --public --description "Deployed with /deploy_github_page"
       git remote add origin "https://github.com/$OWNER/$REPO.git"
       ```
   - 用 `"$GH" repo view "$OWNER/$REPO" --json url --jq .url` 確認建立成功。

## 第 6 步：推送原始碼

```bash
BRANCH=$(git branch --show-current)
git push -u origin "$BRANCH"
```

- 被拒絕（`rejected` / `non-fast-forward`，代表遠端已有別的 commit）：**不要 force push**。說明情況，建議先 `git pull --rebase origin <分支>`，或改用新的 repo 名稱，再讓使用者決定。
- 成功後確認遠端看得到：`"$GH" repo view "$OWNER/$REPO" --json defaultBranchRef --jq .defaultBranchRef.name`
- 回報：「✅ 原始碼已推上 https://github.com/OWNER/REPO」

## 第 7 步：建置 GitHub Pages 版本

GitHub Pages 的網址是 `https://OWNER.github.io/REPO/`，網站在子路徑下，所以 Vite 要用 `--base=/REPO/` 建置。例外：repo 名稱是 `OWNER.github.io`（使用者主頁）時，base 用 `/`。

`vite.config.ts` 在 build 時預設 `base` 就是 `/claude_code_treasure_game/`，但 repo 名稱可能不同，所以一律明確傳 `--base`（CLI 參數會蓋過設定檔）。

**建置前先確認後端網址**：

```bash
grep -E '^VITE_API_BASE=' .env.production 2>/dev/null || echo "NO_API_BASE"
API=$(sed -nE 's/^VITE_API_BASE=//p' .env.production 2>/dev/null | tr -d '\r')
[ -n "$API" ] && curl -s -w "  [HTTP %{http_code}]\n" "$API/api/health"
```

- 看到 `{"ok":true}  [HTTP 200]` → 後端正常，繼續。
- `NO_API_BASE`，或 health 不是 200 → 說明「網站可以部署，但註冊/登入/分數紀錄會失敗（訪客模式仍可玩）」，問使用者要「先部署（只有訪客模式）」還是「先處理後端」。後端要用 `/deploy_vercel`（或 Vercel 連 GitHub 自動部署）部署，並在 Vercel 專案開通 Turso；拿到正式網址後寫進 `.env.production` 並 commit。

建置到暫存資料夾，不動到專案本身的 `build/`：

```bash
OWNER="..."; REPO="..."
BASE="/$REPO/"; [ "$(echo "$REPO" | tr A-Z a-z)" = "$(echo "$OWNER" | tr A-Z a-z).github.io" ] && BASE="/"
SITE=$(mktemp -d); SITE_ARG=$(cygpath -m "$SITE" 2>/dev/null || echo "$SITE")
MSYS_NO_PATHCONV=1 npm run build -- --base="$BASE" --outDir "$SITE_ARG" --emptyOutDir
touch "$SITE/.nojekyll"                    # 讓 GitHub 不要用 Jekyll 處理
cp "$SITE/index.html" "$SITE/404.html"     # 找不到的路徑也回到 App
grep -oE '(src|href)="[^"]+"' "$SITE/index.html"
API=$(sed -nE 's/^VITE_API_BASE=//p' .env.production 2>/dev/null | tr -d '\r')
[ -n "$API" ] && grep -l "$API" "$SITE"/assets/*.js >/dev/null && echo "API_BASE_EMBEDDED"
echo "SITE=$SITE"
```

**驗證**：輸出的 `src`/`href` 必須以 `$BASE`（例如 `/REPO/assets/...`）開頭；有設定後端時要看到 `API_BASE_EMBEDDED`。如果看到 `Program Files/Git`，代表少了 `MSYS_NO_PATHCONV=1`，要修正後重建。建置失敗就先修好錯誤再繼續。

## 第 8 步：發佈到 `gh-pages` 分支

```bash
OWNER="..."; REPO="..."; SITE="..."   # 第 7 步的暫存資料夾
NAME=$(git config user.name); EMAIL=$(git config user.email)
cd "$SITE"
git init -q -b gh-pages
git config core.autocrlf false            # 建置產物原樣上傳，不做換行轉換
git add -A
git -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "Deploy to GitHub Pages"
git push -f "https://github.com/$OWNER/$REPO.git" gh-pages
cd - >/dev/null && rm -rf "$SITE"
```

`gh-pages` 只放建置產物，每次部署整個覆蓋，所以這裡用 `-f` 是安全的（原始碼分支絕對不要 force）。

## 第 9 步：啟用 GitHub Pages

```bash
GH="..."; OWNER="..."; REPO="..."
if MSYS_NO_PATHCONV=1 "$GH" api "repos/$OWNER/$REPO/pages" >/dev/null 2>&1; then
  MSYS_NO_PATHCONV=1 "$GH" api -X PUT  "repos/$OWNER/$REPO/pages" -f build_type=legacy -f "source[branch]=gh-pages" -f "source[path]=/"
else
  MSYS_NO_PATHCONV=1 "$GH" api -X POST "repos/$OWNER/$REPO/pages" -f build_type=legacy -f "source[branch]=gh-pages" -f "source[path]=/"
fi
MSYS_NO_PATHCONV=1 "$GH" api "repos/$OWNER/$REPO/pages" --jq '.html_url + "  (source: " + .source.branch + ")"'
```

- 回應 422 且提到 plan 不支援：repo 是 Private 且帳號是免費方案。說明後問使用者要不要改成 Public（`"$GH" repo edit "$OWNER/$REPO" --visibility public --accept-visibility-change-consequences`），同意才改，改完重跑本步。

## 第 10 步：等待部署完成並驗證

```bash
GH="..."; OWNER="..."; REPO="..."
URL=$(MSYS_NO_PATHCONV=1 "$GH" api "repos/$OWNER/$REPO/pages" --jq .html_url)
for i in $(seq 1 40); do
  S=$(MSYS_NO_PATHCONV=1 "$GH" api "repos/$OWNER/$REPO/pages/builds/latest" --jq .status 2>/dev/null)
  echo "build: ${S:-pending}"; { [ "$S" = "built" ] || [ "$S" = "errored" ]; } && break; sleep 10
done
for i in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" "$URL"); echo "HTTP $CODE"; [ "$CODE" = "200" ] && break; sleep 10
done
ASSET=$(curl -s "$URL" | grep -oE 'src="[^"]+\.js"' | head -1 | sed -E 's/src="([^"]+)"/\1/')
echo "asset: $ASSET -> HTTP $(curl -s -o /dev/null -w "%{http_code}" "https://$(echo "$OWNER" | tr A-Z a-z).github.io$ASSET")"
# 後端是否允許這個 GitHub Pages 來源（CORS 預檢；不會寫入任何資料）
API=$(sed -nE 's/^VITE_API_BASE=//p' .env.production 2>/dev/null | tr -d '\r')
ORIGIN="https://$(echo "$OWNER" | tr A-Z a-z).github.io"
[ -n "$API" ] && curl -s -i -X OPTIONS "$API/api/signup" -H "Origin: $ORIGIN" -H "Access-Control-Request-Method: POST" | grep -i "access-control-allow-origin" || echo "CORS_NOT_ALLOWED"
```

（Bash timeout 設 600000。）

- build 狀態 `errored`：用 `"$GH" api "repos/$OWNER/$REPO/pages/builds/latest"` 看錯誤並回報。
- 首頁和 JS 都是 HTTP 200 才算部署成功。
- 驗證時**不要**真的呼叫 `/api/signup` 建立測試帳號（會寫進正式資料庫）；用上面的 CORS 預檢和 `/api/health` 就夠了，實際註冊請使用者自己試。
- `CORS_NOT_ALLOWED`：網站有上線，但這個 GitHub 帳號的來源不在後端白名單，註冊會失敗。告訴使用者要在 Vercel 專案加環境變數 `ALLOWED_ORIGINS`（逗號分隔，包含 `$ORIGIN`），再重新部署 Vercel；如果 `VITE_API_BASE` 指向的是別人的後端，要先用自己的 Vercel 專案部署後端並改 `.env.production`。第一次部署偶爾要多等幾分鐘才不再是 404；逾時就告訴使用者稍後再開網址看看，並附上 repo 的 **Settings → Pages** 連結（`https://github.com/OWNER/REPO/settings/pages`）。

## 第 11 步：最終報告

用清楚的格式告訴使用者：

- ✅ GitHub repo：`https://github.com/OWNER/REPO`（原始碼）
- ✅ 網站（GitHub Pages）：`https://owner.github.io/REPO/`
- 這次完成了哪些前置作業（例如：安裝了 gh、完成登入、建立了新 repo、設定了 git 身分、補了 .gitignore）
- ✅／⚠️ 後端：`VITE_API_BASE` 的網址、`/api/health` 結果、CORS 預檢結果。都通過就說明註冊/登入/分數紀錄會呼叫 Vercel 上的 API；沒通過就說清楚只有「Play as Guest」能用，以及要怎麼修（見第 7、10 步）。
- 之後更新：
  - **只改後端**（`server/`、`api/`）：commit 並 push 到 `main`，Vercel 會在雲端自動部署，不用跑這個指令。
  - **有改前端**：commit 後再執行一次 `/deploy_github_page`（會推送新的 commit 並重新發佈 Pages）。
