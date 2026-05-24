# GitHub Pages 上線教學

## 方式一：使用 GitHub 網頁介面上傳

### 1. 建立 Repository

到 GitHub 新增 repository，例如：

```txt
pomodoro-web
```

建議先選 Public，最適合新手部署 GitHub Pages。

### 2. 上傳檔案

請把以下檔案直接放在 repository 根目錄：

```txt
index.html
styles.css
app.js
service-worker.js
manifest.webmanifest
icon.svg
.nojekyll
README.md
DEPLOY_TO_GITHUB.md
```

不要再包一層資料夾，否則 GitHub Pages 可能找不到首頁。

### 3. 啟用 GitHub Pages

進入：

```txt
Settings → Pages
```

設定：

```txt
Source: Deploy from a branch
Branch: main
Folder: /root
```

按 Save 後等待部署完成。

### 4. 打開網站

GitHub 會提供類似這樣的網址：

```txt
https://你的帳號.github.io/pomodoro-web/
```

---

## 方式二：用 Git 指令上傳

```bash
git init
git add .
git commit -m "Deploy pomodoro web app"
git branch -M main
git remote add origin https://github.com/你的帳號/pomodoro-web.git
git push -u origin main
```

接著一樣到 GitHub repository 的 `Settings → Pages` 啟用部署。
