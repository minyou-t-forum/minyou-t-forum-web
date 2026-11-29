# 中文

## 老爺華廈論壇 — 前端

小社區住戶論壇的前端網站：登入、註冊、四個頁籤（社區公告、社區論壇、社區文檔，以及一個預留的），加上新增公告、上傳文檔、管理成員的後台。這份文件分成兩個獨立的部分，請依需求閱讀：

- **[專案報告](#專案報告)**：這個網站是什麼、怎麼串起來的、為什麼這樣設計。
- **[架設 SOP](#架設-sop)**：從零在本機跑起來、部署到 GitHub Pages 的步驟。

這兩部分刻意分開，不要交叉閱讀；報告是背景知識，SOP 是操作手冊。

---

## 專案報告

### 這是什麼

給一個社區的住戶用的小論壇的網頁。住戶用 Google 帳號登入，註冊後要經過審核才能使用。

這支 repo 是前端，只有 HTML、CSS、JavaScript，沒有框架，也沒有 build 流程。資料全部來自後端 [`minyou-t-forum-backend`](https://github.com/beethoreven/minyou-t-forum-backend) 的 API。

### 系統架構

```
minyou-t-forum/                 總覽用的 repo，把下面兩支掛在一起，本身不部署
├── minyou-t-forum-backend/     後端：Flask API，部署在 Render
└── minyou-t-forum-web/         ← 這支 repo：靜態網頁，部署在 GitHub Pages
```

打開網頁時，`js/main.js` 先確認登入狀態，再決定顯示哪個畫面：

| 狀態 | 看到的畫面 |
|---|---|
| 沒登入 | 登入頁 |
| 登入了、還沒註冊 | 註冊表單 |
| 審核中 | 等待審核 |
| 已停用 | 帳號無法使用 |
| 已審核 | 論壇本身：四個頁籤，版主與管理員多一個後台 |

已審核的成員，畫面由網址 `#` 後面的部分決定（見下面的「畫面與網址」），重新整理會停在原本的畫面。還不能使用論壇的人與剛登出的人，`#` 後面的部分會被清掉，網址不會還留著上一位使用者停的位置（例如後台）。

### 為什麼不用框架，也沒有 build

整個網站是瀏覽器可以直接執行的檔案：`index.html` 用 `<script type="module">` 載入 `js/main.js`，其他檔案用 `import` 互相引用。不用安裝任何東西，改完重新整理就看得到。畫面不多，一個建立元素的小函式（`js/ui.js` 的 `el`）就夠了，讀懂它只需要會 HTML、CSS、JavaScript。

### 登入狀態為什麼存在瀏覽器裡

登入之後，關掉分頁、重新整理、關掉瀏覽器再打開，都還是登入狀態；只有按登出、太久沒用，或帳號被停用才會登出。

Google 只負責證明「這個人是誰」：登入那一刻，把 Google 給的憑證交給後端，換成後端自己發的登入憑證，存在 localStorage（`js/session.js`）。之後打開網頁，直接拿存著的憑證去問後端。不靠 Google 的自動登入決定有沒有登入：它會因為我們控制不了的原因拒絕。

啟動時連不上後端不會把人登出：連不上不代表憑證失效，畫面會顯示「暫時連不上伺服器」和再試一次的按鈕。

### 用到一半憑證失效、或帳號狀態變了

所有對後端的請求都走 `js/api.js`：

- **401（憑證失效）**：在目前的畫面上蓋一層重新登入的視窗，登入成功後把剛才的請求再送一次，正在寫的文章不會不見。只有登入回來的是同一個人（email 一樣）才重送；換了另一個人時，剛才畫面上的內容是前一個人的，那些請求直接放棄，整個畫面照新的帳號重畫並說明原因。
- **403 `unregistered`、`pending`、`disabled`（帳號狀態變了，例如剛被停用）**：重新確認一次狀態，換到對應的畫面。

### 分頁之間怎麼同步登入狀態

同一個網站的分頁共用 localStorage，但各自記著自己讀到的憑證與帳號。在一個分頁登出或換了帳號，其他分頁不跟著更新的話，會繼續用前一個人的身分顯示畫面、送出還沒送的內容。

所以每個分頁都聽 `storage` 事件（別的分頁改了 localStorage 時瀏覽器會發出）：

- 別的分頁登出：這個分頁回到登入頁，並說明是在另一個分頁登出的。
- 別的分頁換了帳號：這個分頁照新的帳號重畫，前一個帳號還沒送出的內容不送，開著的重新登入視窗也收掉。
- 同一個人只是重新登入（憑證換了）：只換憑證，畫面不動。

### 畫面上的鎖只是顯示效果

一般使用者看不到「新增公告」的按鈕，也看不到別人文章上的「刪除」，這只是不顯示按了也沒用的按鈕（`js/boards.js`）。真正的把關在後端：就算有人用開發者工具把按鈕弄出來，或直接呼叫 API，後端一樣會拒絕。

### 版主與管理員的名字旁邊為什麼有標籤

作者是版主或管理員時，名字後面會多一個角色標籤（`js/format.js` 的 `authorName`）。標籤是另外畫出來的元素，不是名字的一部分：住戶把顯示名稱取成「某某（管理員）」也做不出這個標籤。

### 兩個人同時改同一筆資料時

- **編輯公告或文章**：送出時帶著打開編輯頁時的版本號；這段期間被別人改過，後端回 409，畫面說明原因，剛才打的字留著。
- **後台改成員**：送出時帶著這一列載入時的樣子；被別人改過時整份清單重新載入，最上面說明是哪一位剛被改過，不會用舊的值蓋掉別人的修改。

### 換畫面時為什麼換一個新的容器

每次換畫面都建立一個新的容器交給那個畫面。使用者在資料回來之前就切到別的頁籤時，舊畫面晚到的回應只會寫進已經被換掉的容器，不會蓋掉現在的畫面。

### 內文為什麼不當成 HTML

內文是純文字，一律用文字的方式放進頁面，使用者打的 `<script>` 只會原樣顯示。內文裡的網址會變成連結（`js/format.js` 的 `textToNodes`），也是一個一個建立元素，不是拼 HTML 字串。字數用 `[...text].length` 算：`text.length` 會把一個表情符號算成 2，跟後端的算法對不起來。

### 只准載入用得到的東西

`index.html` 用 Content-Security-Policy 限制這一頁能載入什麼：自己的檔案、Google 登入的元件、後端的網址。就算有人想辦法在頁面裡塞進別的程式，它也連不到其他網站。附圖是先下載再用 `blob:` 網址顯示的，Google 登入元件會用 `data:` 的圖畫標誌，所以 `img-src` 有這兩種。

### 文件與附圖為什麼不直接用連結

下載文件與看附圖都要帶登入憑證，一般的連結帶不了。所以是用程式把檔案抓回來，再交給瀏覽器存檔或交給 `<img>` 顯示（`js/documents.js`、`js/pictures.js`）。代價是檔案會先整個放在瀏覽器的記憶體裡。

### 附圖為什麼先在瀏覽器裡縮小

公告與文章最多各附五張圖。圖片先在瀏覽器裡縮成 480P（短的那一邊最多 480 像素）的 JPEG 才上傳（`js/pictures.js`）。手機拍的照片一張好幾 MB，縮完只有幾十 KB，用手機網路也傳得快。

### 後台

- **文檔上傳只有一顆按鈕**：按下去就是選檔案，選好就開始上傳，可以一次選好幾個，畫面上看不到檔案實際放在哪裡：操作的人只需要知道「丟上去，住戶就下載得到」。太大或類型不對的檔案在瀏覽器就先擋下來，上限與類型是後端告訴前端的，不是兩邊各寫一份。好幾個檔案一個一個傳，哪一個沒傳上去會個別說明。上傳用 `FormData`，`Content-Type` 要讓瀏覽器自己產生，裡面有一段分隔字串。
- **成員管理**：版主只能改一般使用者的帳號，角色只有管理員能改，畫面上會把不能改的鎖起來。每一列有「登出他所有的裝置」（自己那一列沒有）。
- **操作紀錄**：只有管理員看得到，列出版主與管理員做過的事與被拒絕的操作，新的在前面，只能看不能改。

### 字為什麼這麼大

住戶裡長輩多，整個網站的字級是瀏覽器預設大小的 1.4 倍，設定只有 `css/style.css` 裡的 `html { font-size: 140%; }` 一行，其他尺寸都用 rem。用百分比而不是固定像素：使用者自己把瀏覽器的字調大時會跟著再放大。字一大東西就可能一排放不下，所以頁籤放不下會變成二乘二，後台的欄位一排放得下幾個就放幾個。

### 定時碰一下後端，以及它做不到的事

後端放在免費方案的主機，一陣子沒有請求就會休息，下一個請求可能要等一分鐘。所以只要有人開著頁面，就每 10 分鐘向後端的 `/health` 送一個請求。這救不了「很久沒人來之後的第一位訪客」；等待期間畫面會說明伺服器回應比較慢，不會看起來像壞掉。

### 畫面與網址

| 網址 `#` 後面的部分 | 畫面 | 誰看得到 |
|---|---|---|
| `/announcements` | 社區公告的列表 | 已審核 |
| `/announcements/new`、`/announcements/<id>/edit` | 新增、編輯公告（新增的入口在後台） | 版主、管理員 |
| `/announcements/<id>` | 一則公告 | 已審核 |
| `/forum` | 社區論壇的列表 | 已審核 |
| `/forum/new` | 新增文章 | 已審核 |
| `/forum/<id>` | 一篇文章與它的回覆 | 已審核 |
| `/forum/<id>/edit` | 編輯文章 | 作者本人、版主、管理員 |
| `/documents` | 社區文檔 | 已審核 |
| `/reserved` | 預留的頁籤 | 已審核 |
| `/admin` | 後台 | 版主、管理員 |

### 檔案結構

| 位置 | 負責 |
|---|---|
| `index.html` | 頁面的骨架與 Content-Security-Policy |
| `css/style.css` | 樣式。以手機為主排版；主色定義在最上面 |
| `js/config.js` | 後端的網址與 Google 用戶端 ID |
| `js/main.js` | 進入點：確認登入狀態、看網址決定畫面、跟著別的分頁登出或換帳號 |
| `js/session.js` | 存在瀏覽器裡的登入憑證，以及現在登入的是誰 |
| `js/api.js` | 對後端的所有請求 |
| `js/google.js` | Google 登入按鈕 |
| `js/screens.js` | 登入、註冊、審核中、已停用、連不上伺服器 |
| `js/boards.js` | 公告與論壇的差別 |
| `js/entries.js` | 公告與文章共用的列表、內容頁、編輯頁 |
| `js/replies.js` | 文章底下的回覆 |
| `js/pictures.js` | 附圖：選圖、縮小、顯示 |
| `js/documents.js` | 社區文檔 |
| `js/admin.js` | 後台：新增公告、文檔、成員管理、操作紀錄 |
| `js/form.js`、`js/format.js`、`js/ui.js` | 表單檢查、顯示格式、畫面的小工具 |

### 已知限制

- 內文只有純文字，沒有粗體、清單這類格式。
- 附圖只能在新增時選，之後不能更換。
- 後台上傳的文檔一個最多 10 MB（上限由後端決定），沒有進度條，只顯示傳到第幾個。
- 沒有即時更新：進入頁面或重新整理時才抓資料。
- 沒有搜尋、通知、個人資料頁。要改顯示名稱，請版主或管理員在後台改。
- 文件下載會先把整個檔案放進瀏覽器的記憶體，不適合很大的檔案。
- 第四個頁籤是預留的，目前沒有功能。

---

# 架設 SOP / Setup Guide

## Part A. 本機執行

### 1. 先把後端跑起來

照 [`minyou-t-forum-backend`](https://github.com/beethoreven/minyou-t-forum-backend) 的說明，讓後端在 `http://localhost:5180` 跑起來。

### 2. 填設定

打開 `js/config.js`，把 `GOOGLE_CLIENT_ID` 換成你自己的 Google OAuth 用戶端 ID，要跟後端的設定 `GOOGLE_CLIENT_ID` 一樣。這個用戶端 ID 的「已授權的 JavaScript 來源」要包含 `http://localhost:8180`（只有網域與 port，結尾沒有斜線）。

### 3. 啟動

JavaScript 模組一定要透過 HTTP 伺服器載入，不能直接點開 `index.html`。用 Python 內建的就可以：

```bash
python3 -m http.server 8180 --bind 127.0.0.1
```

用瀏覽器打開 `http://localhost:8180`。port 要固定是 8180：後端的 `ALLOWED_ORIGINS` 與 Google 的授權來源都是照這個網址設定的。

### 4. 登入

按「使用 Google 帳戶登入」。用後端設定 `FIRST_ADMIN_EMAIL` 的那個帳號登入就是管理員；用別的帳號登入會看到註冊表單。

## Part B. 部署到 GitHub Pages

1. 打開 `js/config.js`，把正式環境的後端網址換成你的後端實際的網址；`index.html` 的 Content-Security-Policy 裡 `connect-src` 的後端網址也要換成同一個，不然瀏覽器會擋下對後端的請求。
2. 把這支 repo 推上 GitHub。免費方案的 GitHub Pages 要求 repo 是公開的。
3. repo 的 Settings → Pages → Source 選「Deploy from a branch」，Branch 選 `main`、資料夾選 `/ (root)`，按 Save。
4. 一兩分鐘後，網站會出現在 `https://<帳號>.github.io/<repo 名稱>/`。
5. 這個網站的來源是 `https://<帳號>.github.io`（不含後面的路徑）。把它填進兩個地方，少一個登入就會失敗：
   - 後端的環境變數 `ALLOWED_ORIGINS`
   - Google OAuth 用戶端 ID 的「已授權的 JavaScript 來源」
6. 打開網站，看得到「使用 Google 帳戶登入」的按鈕、開發者工具的主控台沒有錯誤，就是部署好了。

## Part C. 設定總覽

設定都在 `js/config.js`，兩個都不是秘密。

| 名稱 | 說明 |
|---|---|
| `API_BASE_URL` | 後端的網址。在 `localhost` 開網頁時連本機的後端，其他情況連正式環境的 |
| `GOOGLE_CLIENT_ID` | Google 登入用的 OAuth 用戶端 ID，要跟後端的設定一樣 |

---

# English

## 老爺華廈論壇 — Frontend

The frontend website of a small residents' forum: sign-in, registration, four tabs (Community Announcements, Community Forum, Community Documents, and one reserved), plus an admin page for adding announcements, uploading documents and managing members. This document has two independent parts; read whichever you need:

- **[Project Report](#project-report)**: what this website is, how it fits together, and why it is designed this way.
- **[Setup Guide](#setup-guide)**: the steps to run it locally from scratch and deploy it to GitHub Pages.

The two parts are deliberately separate; don't cross-read them. The report is background, the guide is an operating manual.

---

## Project Report

### What This Is

The web pages of a small forum for the residents of one community. Residents sign in with a Google account and must be reviewed after registering.

This repo is the frontend: plain HTML, CSS and JavaScript, no framework and no build step. All data comes from the API of the backend, [`minyou-t-forum-backend`](https://github.com/beethoreven/minyou-t-forum-backend).

### System Architecture

```
minyou-t-forum/                 Overview repo that mounts the two below; never deployed itself
├── minyou-t-forum-backend/     Backend: Flask API, deployed on Render
└── minyou-t-forum-web/         ← this repo: static pages, deployed on GitHub Pages
```

When the page opens, `js/main.js` checks the sign-in state and then decides which screen to show:

| State | Screen |
|---|---|
| Not signed in | Sign-in page |
| Signed in, not registered | Registration form |
| Under review | Waiting for review |
| Disabled | Account unavailable |
| Approved | The forum itself: four tabs, plus an admin page for moderators and administrators |

For approved members, the screen is chosen by the part of the URL after `#` (see "Screens and URLs" below), so reloading stays on the same screen. For people who can't use the forum yet and for people who just signed out, that part is cleared, so the URL doesn't keep the previous user's place (such as the admin page).

### Why No Framework and No Build

The whole site is files a browser runs directly: `index.html` loads `js/main.js` with `<script type="module">`, and the other files `import` each other. Nothing to install; edit and reload. There are few screens, so a small element-building function (`el` in `js/ui.js`) is enough, and reading it needs only HTML, CSS and JavaScript.

### Why the Sign-in State Is Kept in the Browser

After signing in, closing the tab, reloading, or quitting and reopening the browser all keep you signed in; only signing out, a long period of no use, or a disabled account signs you out.

Google only proves who the person is: at sign-in, Google's token is handed to the backend and exchanged for the backend's own session token, kept in localStorage (`js/session.js`). Later visits ask the backend with the stored token directly. Google's automatic sign-in doesn't decide whether you are signed in: it can refuse for reasons outside our control.

If the backend can't be reached at start-up, nobody is signed out: unreachable doesn't mean the token is invalid. The screen shows "can't reach the server" with a retry button.

### When the Token Expires or the Account Changes Mid-use

Every request to the backend goes through `js/api.js`:

- **401 (the token is no longer valid)**: a sign-in dialog appears over the current screen, and after signing in the request is sent again, so a post being written isn't lost. It is resent only if the same person (same email) signed back in; if someone else signed in, what was on screen belongs to the previous person, so those requests are dropped and the screen is redrawn for the new account with an explanation.
- **403 `unregistered`, `pending` or `disabled` (the account's state changed, e.g. just disabled)**: the state is checked again and the matching screen is shown.

### How Tabs Keep the Sign-in State in Step

Tabs of the same site share localStorage, but each keeps its own copy of the token and account. If one tab signs out or switches account and the others don't follow, they keep showing the previous person's screens and may send their unsent content.

So every tab listens for the `storage` event (fired when another tab changes localStorage):

- Another tab signed out: this tab returns to the sign-in page and says the sign-out happened in another tab.
- Another tab switched account: this tab redraws for the new account, the previous account's unsent content isn't sent, and an open sign-in dialog is dismissed.
- The same person just signed in again (a new token): only the token is replaced; the screen stays.

### Locks on Screen Are Only Cosmetic

Regular users don't see the "New announcement" button or "Delete" on other people's posts; this only hides buttons that wouldn't work (`js/boards.js`). The real gatekeeping is in the backend: even if someone brings the button back with developer tools, or calls the API directly, the backend refuses.

### Why Moderators and Administrators Have a Badge

When the author is a moderator or administrator, a role badge follows their name (`authorName` in `js/format.js`). The badge is a separate element, not part of the name: a resident who names themselves "So-and-so (Administrator)" can't produce it.

### When Two People Change the Same Record

- **Editing an announcement or post**: the version seen when opening the edit page is sent along; if someone else changed it meanwhile, the backend answers 409, the screen explains, and the typed text stays.
- **Changing a member on the admin page**: the row as it loaded is sent along; if someone else changed it, the whole list reloads with a note saying who was just changed, so stale values never overwrite someone else's change.

### Why Each Screen Gets a New Container

Every screen change creates a new container for that screen. If the user switches tabs before the data arrives, the old screen's late response only lands in the replaced container and never overwrites the current screen.

### Why Bodies Aren't Treated as HTML

Bodies are plain text and always inserted as text, so a typed `<script>` is simply displayed. URLs in the text become links (`textToNodes` in `js/format.js`), built element by element rather than by assembling HTML strings. Lengths are counted with `[...text].length`: `text.length` counts one emoji as 2, which wouldn't match the backend.

### Only What Is Needed May Load

`index.html` uses a Content-Security-Policy to limit what the page may load: its own files, Google's sign-in component and the backend's URL. Even if someone managed to slip other code into the page, it couldn't reach other sites. Pictures are downloaded and shown from `blob:` URLs, and Google's sign-in component draws its logo from `data:` images, so `img-src` allows both.

### Why Documents and Pictures Aren't Plain Links

Downloading a document and viewing a picture both need the session token, which a plain link can't carry. So the file is fetched in code and then handed to the browser to save, or to an `<img>` to show (`js/documents.js`, `js/pictures.js`). The cost is that the whole file sits in the browser's memory first.

### Why Pictures Are Shrunk in the Browser

Announcements and posts carry up to five pictures each. Each is shrunk in the browser to a 480p JPEG (at most 480 pixels on the short side) before upload (`js/pictures.js`). A phone photo of several MB becomes a few dozen KB, quick to send even on mobile data.

### The Admin Page

- **Uploading documents is one button**: pressing it opens the file picker, and uploading starts as soon as files are chosen, several at a time; where files are stored never appears: the operator only needs to know "drop it in and residents can download it". Files that are too large or of the wrong type are stopped in the browser, using the limit and types the backend reports rather than a second copy. Several files go one at a time, and each failure is reported separately. Uploads use `FormData`, and the browser must generate `Content-Type` itself because it contains a boundary string.
- **Member management**: moderators can change regular users only, and only administrators can change roles; the page locks what can't be changed. Each row has "Sign out of all devices" (except your own).
- **Action log**: administrators only. It lists what moderators and administrators did and the refused operations, newest first, read-only.

### Why the Text Is So Large

Many residents are elderly, so the whole site's text is 1.4 times the browser's default size, set by one line in `css/style.css`: `html { font-size: 140%; }`; every other size is in rem. A percentage rather than fixed pixels means that when users enlarge their browser's text, it grows further. Larger text may not fit on one row, so the tabs fall back to two by two, and admin fields fit as many per row as there is room for.

### A Periodic Ping to the Backend, and What It Can't Do

The backend runs on a free-tier host that sleeps after a while without requests, and the next request may wait a minute. So while anyone has the page open, a request goes to the backend's `/health` every 10 minutes. This can't help the first visitor after a long quiet spell; while they wait, the screen says the server is slow to respond rather than looking broken.

### Screens and URLs

| Part of the URL after `#` | Screen | Who can see it |
|---|---|---|
| `/announcements` | The announcement list | Approved |
| `/announcements/new`, `/announcements/<id>/edit` | Create, edit an announcement (creating starts from the admin page) | Moderator, administrator |
| `/announcements/<id>` | One announcement | Approved |
| `/forum` | The forum list | Approved |
| `/forum/new` | Create a post | Approved |
| `/forum/<id>` | One post with its replies | Approved |
| `/forum/<id>/edit` | Edit a post | The author, moderator, administrator |
| `/documents` | Community documents | Approved |
| `/reserved` | The reserved tab | Approved |
| `/admin` | Admin page | Moderator, administrator |

### File Structure

| Location | Responsibility |
|---|---|
| `index.html` | The page skeleton and the Content-Security-Policy |
| `css/style.css` | Styles, laid out mobile-first; the main colours are defined at the top |
| `js/config.js` | The backend's URL and the Google client ID |
| `js/main.js` | Entry point: checks the sign-in state, picks the screen from the URL, follows sign-outs and account switches in other tabs |
| `js/session.js` | The session token kept in the browser, and who is signed in |
| `js/api.js` | Every request to the backend |
| `js/google.js` | The Google sign-in button |
| `js/screens.js` | Sign-in, registration, under review, disabled, can't reach the server |
| `js/boards.js` | How announcements and the forum differ |
| `js/entries.js` | The list, detail and edit pages shared by announcements and posts |
| `js/replies.js` | Replies under a post |
| `js/pictures.js` | Pictures: choosing, shrinking, showing |
| `js/documents.js` | Community documents |
| `js/admin.js` | Admin page: new announcements, documents, member management, action log |
| `js/form.js`, `js/format.js`, `js/ui.js` | Form checks, display formatting, small screen helpers |

### Known Limitations

- Bodies are plain text only, with no bold, lists or other formatting.
- Pictures can only be chosen when an announcement or post is created.
- A document uploaded from the admin page may be at most 10 MB (the backend decides), and there is no progress bar, only which file is being sent.
- No live updates: data is fetched on entering a page or reloading.
- No search, notifications or profile page. To change a display name, ask a moderator or administrator to change it on the admin page.
- Downloading a document puts the whole file in the browser's memory first, so it isn't suited to very large files.
- The fourth tab is reserved and has no function yet.

---

# Setup Guide

## Part A. Running Locally

### 1. Get the Backend Running First

Follow [`minyou-t-forum-backend`](https://github.com/beethoreven/minyou-t-forum-backend) to get the backend running at `http://localhost:5180`.

### 2. Fill In the Settings

Open `js/config.js` and replace `GOOGLE_CLIENT_ID` with your own Google OAuth client ID, the same as the backend's `GOOGLE_CLIENT_ID` setting. That client ID's "Authorized JavaScript origins" must include `http://localhost:8180` (domain and port only, no trailing slash).

### 3. Start It

JavaScript modules must be loaded through an HTTP server, so `index.html` can't just be opened from a file browser. Python's built-in server is enough:

```bash
python3 -m http.server 8180 --bind 127.0.0.1
```

Open `http://localhost:8180` in a browser. The port must be 8180: the backend's `ALLOWED_ORIGINS` and Google's authorized origins are set for this address.

### 4. Sign In

Press "Sign in with Google". Signing in with the account in the backend's `FIRST_ADMIN_EMAIL` setting makes you the administrator; any other account sees the registration form.

## Part B. Deploying to GitHub Pages

1. Open `js/config.js` and replace the production backend URL with your backend's actual URL; replace the backend URL in `connect-src` of the Content-Security-Policy in `index.html` with the same one, or the browser will block requests to the backend.
2. Push this repo to GitHub. GitHub Pages on the free plan requires the repo to be public.
3. In the repo's Settings → Pages → Source, choose "Deploy from a branch", Branch `main`, folder `/ (root)`, and press Save.
4. After a minute or two, the site appears at `https://<account>.github.io/<repo name>/`.
5. The site's origin is `https://<account>.github.io` (without the path). Put it in two places; missing either breaks sign-in:
   - The backend's `ALLOWED_ORIGINS` environment variable
   - The Google OAuth client ID's "Authorized JavaScript origins"
6. Open the site: if the "Sign in with Google" button appears and the developer tools console shows no errors, it is deployed.

## Part C. Settings Overview

All settings are in `js/config.js`, and neither is a secret.

| Name | Description |
|---|---|
| `API_BASE_URL` | The backend's URL. When the page is opened on `localhost` it uses the local backend, otherwise the production one |
| `GOOGLE_CLIENT_ID` | The OAuth client ID used for Google sign-in; must match the backend's setting |
