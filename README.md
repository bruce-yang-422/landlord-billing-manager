# 房東帳務管理工具

[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f)](https://bruce-yang-422.github.io/landlord-billing-manager/)
![PWA](https://img.shields.io/badge/PWA-offline%20ready-5A0FC8)
![Vanilla JS](https://img.shields.io/badge/JavaScript-no%20build%20step-F7DF1E)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

為台灣房東設計的輕量帳務 PWA。適合 A、B 兩戶共用一個台電電號的情境，可依累進費率分攤電費、依人數與入住天數分攤水費，並產生可傳給房客的 LINE 報表。

資料只保存在目前瀏覽器，不需註冊帳號，也沒有後端伺服器。

**[立即使用](https://bruce-yang-422.github.io/landlord-billing-manager/)**

## 功能特色

- 依台電夏月、非夏月與跨季累進費率分攤共用電號帳單
- 以實際抄表紀錄對齊台電計費區間，估算分表戶用電量
- 依居住人數、入住日期與水費期間分攤水費
- 分戶管理租金、雜費、備註與收款資訊
- 產生 LINE 文字報表與 A4 帳單 PNG
- 支援水電費儲值、逐項抵扣及儲值帳本
- 提供歷史帳單、CSV 備份還原與舊版格式相容
- 可安裝為 PWA，首次載入完成後可離線使用

## 快速開始

開啟[線上版本](https://bruce-yang-422.github.io/landlord-billing-manager/)，到「設定」填入兩戶的名稱、租金、人數及收款資料，再依序：

1. 在「資料輸入」登記分表讀數與本期費用。
2. 在「計算帳單」輸入台電帳單資料並確認各戶金額。
3. 儲存後到「歷史資料」複製 LINE 報表或產生帳單圖片。
4. 定期到「設定 → 備份與還原」匯出 CSV。

> [!IMPORTANT]
> 清除瀏覽器網站資料會一併刪除帳務資料。iPhone／iPad 加入主畫面後也可能使用不同的儲存空間，切換前請先匯出 CSV 備份。

完整操作方式請參閱[使用指南](./docs/user-guide.md)。

## 文件

- [使用指南](./docs/user-guide.md)：設定、抄表、帳單、報表與儲值
- [計算方式](./docs/calculations.md)：電費、水費與抄表區間估算公式
- [資料與備份](./docs/data-and-backup.md)：瀏覽器資料、CSV、相容性與安全提醒
- [開發與發布](./docs/development.md)：本機執行、測試、結構與 PWA 發布
- [架構方向](./docs/architecture-direction.md)：既有架構規劃紀錄

## 本機開發

專案使用 HTML、CSS 與原生 JavaScript，沒有建置步驟或套件相依。PWA 必須透過 HTTPS 或 `localhost` 執行：

```sh
git clone https://github.com/bruce-yang-422/landlord-billing-manager.git
cd landlord-billing-manager
python -m http.server 8080 --bind 127.0.0.1
```

開啟 <http://localhost:8080>。執行測試需要 Node.js 22：

```sh
node --test tests/*.test.cjs
```

更多資訊請參閱[開發與發布](./docs/development.md)。

## 使用限制

- 目前以 A、B 兩戶共用一個電號為前提。
- 不支援電表換表或讀數歸零。
- 資料不會自動跨裝置同步，需用 CSV 搬移。
- 分攤結果僅供帳務整理，使用者仍須自行核對帳單、讀數及適用法規。

## 問題與貢獻

問題或建議請透過 [GitHub Issues](https://github.com/bruce-yang-422/landlord-billing-manager/issues) 提出。請勿附上姓名、地址、銀行帳號或帳務備份等個人資料。

## 授權

本專案由 [Bruce Yang](https://github.com/bruce-yang-422) 維護，採用 [MIT License](./LICENSE) 授權。
