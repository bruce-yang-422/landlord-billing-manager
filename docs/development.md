# 開發與發布

## 技術組成

本專案是純前端 PWA，使用 HTML、CSS 與原生 JavaScript，沒有建置步驟或套件相依。

```text
landlord-billing-manager/
├── css/                    # 版面、元件與主題
├── docs/                   # 使用與開發文件
├── icons/                  # 分頁與 PWA 圖示
├── js/                     # 計算、儲存、介面及 PWA 模組
├── tests/                  # Node.js 測試
├── index.html
├── manifest.webmanifest
└── service-worker.js
```

## 本機執行

Service Worker 只能在 HTTPS 或 `localhost` 使用，不應直接雙擊 `index.html`：

```sh
git clone https://github.com/bruce-yang-422/landlord-billing-manager.git
cd landlord-billing-manager
python -m http.server 8080 --bind 127.0.0.1
```

開啟 <http://localhost:8080>。測試離線時，先等待「已可離線使用」，再於開發者工具切換離線並重新整理。

## 測試

使用 Node.js 22 的內建測試執行器：

```sh
node --test tests/*.test.cjs
```

測試涵蓋費用計算、抄表配對、CSV 相容性、備註、導覽與 PWA 快取。

## 發布

每次修改預先快取資源時：

1. 執行完整測試。
2. 遞增 [`service-worker.js`](../service-worker.js) 的 `CACHE_NAME` 版本。
3. 確認預先快取清單包含所有必要資源。
4. 部署完整專案。
5. 以全新瀏覽器環境確認線上與離線啟動。

新版 Service Worker 會等待舊版視窗全部關閉後啟用。快取名稱包含部署路徑，避免同網域其他部署互相刪除快取。

## 開發注意事項

- 帳務 schema 或 CSV 欄位改動時，必須保留舊版匯入相容性並補測試。
- 不要把真實帳務或備份加入儲存庫；`data/` 與常見備份檔已忽略。
- 修改計算方式時，同步更新[計算方式](./calculations.md)與測試。
- 發布前檢查桌面、手機、亮色、暗色與離線模式。
