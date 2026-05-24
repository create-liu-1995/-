# Python 版轉網頁版對照說明

## 已轉換功能

| Python Tkinter 版 | 網頁版實作 |
|---|---|
| Tkinter 視窗介面 | HTML + CSS 響應式介面 |
| JSON 檔案 `pomodoro_data.json` | 瀏覽器 `localStorage` |
| 倒數計時 | JavaScript 計時器，使用目標時間校正誤差 |
| 指定時間鬧鐘 | 每秒檢查目前組別內的 alarm 項目 |
| 自動接續下一個項目 | 保留，並自動跳過指定時間鬧鐘 |
| 範本庫新增 / 修改 / 刪除 | 保留 |
| 組別新增 / 改名 / 刪除 | 保留 |
| 流程上移 / 下移 / 移除 | 保留 |
| winsound / afplay / aplay | 改為 Web Audio API 與 HTML Audio |
| messagebox | 改為頁面 Toast + 瀏覽器通知 |

## 無法完全相同的地方

1. 瀏覽器不能像桌面 App 一樣自由存取電腦上的任意檔案路徑，所以自訂鈴聲改成上傳音效後儲存在瀏覽器中。
2. GitHub Pages 是靜態網站，不能直接執行 Python，也不能寫入伺服器端檔案。
3. 若瀏覽器分頁長時間休眠，背景鬧鐘可能受瀏覽器節能策略影響。
