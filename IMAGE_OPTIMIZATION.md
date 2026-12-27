# 圖片交付與畫質

- 原始PNG／JPEG保留；頁面優先選擇AVIF，再回退WebP及原始格式，圖像完整構圖與概念標示不變。
- 衍生寬度480／768／960／1200／1600／2048px，受原圖寬度上限限制，不放大。照片AVIF quality60、4:4:4；含文字的結構圖quality72；WebP quality82。Logo另外用320／640px無損WebP。
- 圖集接近視窗320px時才開始附加下載網址，當前圖片及前後各一張可準備。翻頁／拖動不刪圖片；原有原生懶載入仍保留。沒有JavaScript時使用noscript的完整picture。
- 圖集及植物方案的lazy圖片使用sizes="auto, …"，支援的瀏覽器按實際渲染寬度選圖，舊瀏覽器沿明確備援尺寸。首屏圖保持eager/high；卡片、雙圖及通欄圖各用適當尺寸。
- 圖片URL含原檔與編碼profile的雜湊；既有資源不覆寫、不刪除，沿用長期immutable快取。換品質／演算法時必須改profile字串，避免相同URL改內容。發布直接使用已提交衍生檔，不需要在Vercel建置時重新編碼。

更新供圖後，以已安裝的Sharp執行`node scripts/optimize-images.mjs`；若Sharp不在專案依賴，可把`IMAGE_TOOLS_MODULES`設為本機既有node_modules的絕對目錄。不要把本機模組路徑或環境檔提交到Git。然後build、responsive-images測試及真實瀏覽器驗收。

畫質採實際尺寸比較葉片紋理、漸層、人物、細線與文字；不把有損壓縮宣稱為像素相同。檔案位元組節省不等於等比例載入時間改善。無真實用戶資料及正式trace時不報CWV或Lighthouse分數。

本輪本地生產預覽：手機首頁圖片668204→209852bytes、應用頁1130452→238956；桌面首頁1277354→311030、應用頁2848436→241126。條件是冷context、未捲動、reduced motion、390px DPR2／1440px DPR1；僅圖片傳輸體積，非載入秒數倍數。完整結果與正式發布記QA_REPORT／DEPLOYMENT_REPORT。

已發布至https://hkminijungle.com，正式程式737e3dd8e8956aa29e75577081d4ab6f1f830def。正式手機實測與本地一致，首頁減68.6%、應用頁減78.9%；桌面應用頁減91.5%。正式桌面首頁241068bytes，本地311030bytes多一張由原生lazy預取的Xponge圖，兩組保留，不冒稱可精確重現的載入時間。原圖、Leaf細節與圖中文字已驗收；詳細記錄在QA_REPORT與DEPLOYMENT_REPORT。
