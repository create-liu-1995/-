# 自定義番茄鐘｜網頁版

這是由原本的 Python Tkinter 桌面版番茄鐘，重製成可直接部署到 GitHub Pages 的靜態網頁版本。

## 功能

- 倒數計時項目管理
- 指定時間鬧鐘管理
- 組別流程管理
- 自動接續下一個倒數項目
- 自訂鈴聲
- 瀏覽器提醒
- 本機資料儲存（localStorage）
- 資料匯入 / 匯出
- 可離線快取使用（Service Worker）

## 如何部署到 GitHub Pages

1. 建立新的 GitHub repository。
2. 把本資料夾內所有檔案上傳到 repository 根目錄。
3. 到 repository 的 `Settings` → `Pages`。
4. Source 選擇 `Deploy from a branch`。
5. Branch 選擇 `main`，資料夾選擇 `/root`。
6. 儲存後等待 GitHub Pages 產生網址。

## 注意事項

- GitHub Pages 只能直接執行 HTML、CSS、JavaScript 等靜態檔案，不能直接執行 Python Tkinter。
- 自訂鈴聲會以 Data URL 儲存在瀏覽器 localStorage，建議使用較短、較小的音效檔。
- 每位朋友打開網頁後，資料會存在自己的瀏覽器，不會同步到其他人。
- 若要多人共享同一份設定，需要額外接後端資料庫，例如 Firebase、Supabase 或自架 API。
