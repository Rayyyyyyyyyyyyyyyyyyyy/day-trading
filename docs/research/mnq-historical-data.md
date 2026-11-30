# MNQ 歷史資料來源與隨機路徑生成方法研究

- 存取日期：2026-11-30（所有定價頁與文件頁皆於當日存取）
- 標記說明：`未查證` = 無法從一手來源確認（頁面被擋、JS 動態渲染、未公開、或僅有搜尋摘要而未能開啟原頁）。`[摘要]` = 只看到搜尋結果摘要，未能直接開啟原頁核對，數字請當作待確認。
- 「推論」= 我的判斷，非來源所述。

---

## Part 1：歷史資料來源

### 1.1 Databento（最完整的一手資料）

**覆蓋範圍**
- GLBX.MDP3 資料集：「full coverage of all futures and options on futures beginning in June 2010」；MBO 自 MDP 3.0（2017-05-21）起。來源：https://databento.com/docs/venues-and-datasets/glbx-mdp3
- NQ 因此可回溯至 2010-06（資料集層級）。MNQ 於 2019-05 上市，Databento 是否有 MNQ 的明確首日：`未查證`（文件未列出個別商品起始日；推論為自上市日起）。

**粒度 / schema**
- `ohlcv-1s`、`ohlcv-1m`、`ohlcv-1h`、`ohlcv-1d`；其他週期須自 trades 或較細的 OHLCV 自行聚合。來源：https://databento.com/docs/schemas-and-data-formats/ohlcv
- GLBX.MDP3 另有 trades、mbp-1、mbp-10、mbo、definition、statistics 等。來源：https://databento.com/docs/venues-and-datasets/glbx-mdp3
- 價格為 int64，單位 1e-9（`pretty_px` 可轉 float）。`ts_event` = bar 區間的「inclusive start time」。區間內無成交則**不輸出該根 bar**（需自行補空 bar）。來源：同 OHLCV 頁。
- `ohlcv-1d` 以 UTC 日期、僅電子盤；若要交易所 session 日線須自行以細 bar 聚合。來源：同上。

**連續合約指定**
- 格式 `[ROOT].[ROLL_RULE].[RANK]`：`c` = calendar（距最近到期）、`n` = 前一日 open interest 排名、`v` = 前一日 volume 排名；rank 從 0 起算。例：`MNQ.c.0`、`MNQ.v.0`。需設 `stype_in="continuous"`；網頁入口不支援連續合約。來源：https://databento.com/docs/standards-and-conventions/symbology
- **不做 back-adjust**：「We don't create a synthetic time series by back-adjusting the prices to remove jumps during rollovers.」換月處會有價差跳空。來源：同上。
- 該頁沒有 MNQ/NQ 的範例，只有 `ES.c.0`；MNQ 的連續符號可用性依格式推定，建議用 `get_cost` / 小範圍請求實測（推論）。

**定價**
- 歷史資料採 usage-based，按「未壓縮 binary encoding 大小」計價，每 GB 計費；無月費。CSV/JSON 不加價（仍以 binary 大小計）。來源：https://databento.com/docs/faqs/usage-pricing-and-data-credits 、https://databento.com/docs/api-historical/basics/metered-pricing
- 新帳號 $125 免費額度；團隊共用、一組一次、6 個月到期、先於任何扣款自動抵用；可抵歷史資料或首月訂閱。來源：https://databento.com/docs/faqs/usage-pricing-and-data-credits
- Batch 下載按請求計費一次，之後 30 天內可無限次重下；串流重複請求會重複計費。來源：https://databento.com/docs/api-historical/basics/metered-pricing
- 只有 time series 資料計費；metadata、symbology、帳務管理免費。來源：同上。
- CME 訂閱方案：Standard $179/月（2025-04-16 公告，僅涉及即時資料）；usage-based CME 即時資料已停止，「Usage-based historical data is not being removed」。來源：https://databento.com/blog/introducing-new-cme-pricing-plans
- **GLBX.MDP3 各 schema 的 $/GB 單價：`未查證`**。原因：https://databento.com/pricing 為 JS 動態渲染（WebFetch 與 curl 都只取得 meta 資訊）；`list_unit_prices` 文件頁的範例只示範 OPRA.PILLAR（ohlcv-1m 為 $280/GB，與 CME 無關，請勿套用）。來源：https://databento.com/docs/api-reference-historical/metadata/metadata-list-unit-prices 。需用 API key 呼叫 `list_unit_prices(dataset="GLBX.MDP3")` 才能得到實際價格（免費）。

**API 形式**
- Python SDK `databento`：`Historical.timeseries.get_range(...)`（同步串流，可用 `path=` 存成 `.dbn.zst`），大請求建議改用 `Historical.batch.submit_job(...)`（`encoding` = dbn/csv/json，`split_duration` = day/week/month/year/none，`delivery` 目前僅 download）。來源：https://databento.com/docs/api-reference-historical/timeseries/timeseries-get-range 、https://databento.com/docs/api-reference-historical/batch/batch-submit-job

**成本預估端點**
```python
import databento as db
client = db.Historical("$YOUR_API_KEY")
cost = client.metadata.get_cost(
    dataset="GLBX.MDP3",
    symbols=["MNQ.v.0"],
    stype_in="continuous",
    schema="ohlcv-1m",
    start="2025-01-01", end="2026-01-01",
)  # 回傳 float（USD）
```
- 簽章與參數（dataset、start、end、symbols、schema、stype_in、limit）見 https://databento.com/docs/api-reference-historical/metadata/metadata-get-cost ；文件註明 start/end 未對齊 10 分鐘邊界時，成本可能被高估。上列 symbols 與 stype_in 組合為套用文件參數的範例，未實際執行（我沒有 API key）。
- 另有 `get_billable_size`、`get_record_count`：僅在導覽列出現，參數 `未查證`（該頁面未載明）。來源：https://databento.com/docs/api-historical/basics/metered-pricing

**授權（個人 / 本機儲存）**
- 搜尋結果摘要 [摘要]：Databento 表示歷史資料（定義為 24 小時以前）不需要交易所授權；非專業個人使用、不轉散布者，Databento 以 vendor of record 報告 entitlement，無需自己與交易所簽約。CME 費率表另規定以 Data Feed 形式「散布」歷史資料需付授權費。來源：https://databento.com/blog/introduction-market-data-licensing 、https://api.databento.com/static/licensing/cme/cme-market-data-fee-list.pdf 。我沒有直接開啟這兩頁核對，且 Databento 對「禁止存本機檔案」的明文條款 `未查證`（官方 ToS 頁未能取得；`/docs/faqs/licensing` 回 404）。
- 推論：本專案是本機、單人、非散布，且 API key 僅存在 Python 腳本端，與上述「個人、不轉散布」情境相符；但下載後的檔案不應提交到公開 repo 或轉給他人。

**資料特性**
- 所有時間戳預設 UTC，奈秒 Unix epoch。來源：https://databento.com/docs/standards-and-conventions/common-fields-enums-types
- Session：CME Globex 週日 6:00 p.m. 至週五 5:00 p.m. ET，每日 5:00–6:00 p.m. ET 維護休市（MNQ 以 CT 表示為 5:00 p.m.–4:00 p.m.）。來源：https://www.cmegroup.com/markets/equities/nasdaq/e-mini-nasdaq-100.contractSpecs.html 與 https://www.cmegroup.com/trading/equity-index/files/cme-micro-e-mini-futures-fact-card.pdf（皆經搜尋摘要 [摘要]，直接開頁逾時）。
- 假日 / 提早收盤處理：Databento 如何呈現、CME 假日日曆細節 `未查證`（CME 交易時間頁與 contract specs 頁 WebFetch 逾時，未取得）。
- 本地腳本需自行將 UTC 轉 `America/New_York`（含夏令時間），並以 18:00 ET 切 trading day（推論）。

#### 成本估算（標示：估算，非報價）
- 前提：單一連續符號（如 `MNQ.v.0`）、`ohlcv-1m`。每根 bar 大小：Databento 文件頁**未載明** byte 數；以欄位型別加總得 55 byte（我的計算，ohlcv 頁欄位：8+1+2+4+4×8+8），若含 padding 可能為 56。來源：https://databento.com/docs/schemas-and-data-formats/ohlcv 。以 56 B 取上限；record 長度本身 `未查證`。
- 每年 bar 數上限：Globex 一日約 23 小時 = 1,380 分鐘；每年約 255 個交易日 → 約 352,000 根（上限，實際 MNQ 流動性高，空分鐘極少；假日縮短 session 會更少）。此交易日數為我的假設。
- 容量：352,000 × 56 B ≈ 19.7 MB ≈ 0.0197 GB／年；5 年 ≈ 0.099 GB。
- 費用 = GB × 單價 R（R = GLBX.MDP3 ohlcv-1m 的 $/GB，`未查證`）：
  - 1 年 ≈ 0.0197 × R
  - 5 年 ≈ 0.099 × R
  - 僅為說明量級：若 R 與上列 OPRA 範例相同（$280/GB，僅為假設、非 CME 價格），1 年 ≈ $5.5、5 年 ≈ $27.7；兩者皆低於 $125 免費額度。實際金額請以 `get_cost` 為準。
- 結論（推論）：ohlcv-1m 資料量極小，成本主要取決於 R；單價不到幾百 $/GB 時，5 年資料落在免費額度內。

---

### 1.2 Massive（原 Polygon.io）Futures

- 交易所：CME、CBOT、COMEX、NYMEX。時間戳 UTC（Unix 奈秒），交易時間以 CT 表示。來源：https://massive.com/docs/rest/futures/overview
- 方案（月費、個人用）：Basic $0（歷史 2 年、僅分鐘 aggregates、5 calls/min）、Starter $29（2 年、分鐘+秒）、Developer $79（5 年）、Advanced $199（7+ 年、即時）；全部標示「Individual use」「Non-pros only」，企業另有方案。來源：https://massive.com/futures （2026-11-30 存取）
- 搜尋摘要提到 Business CME 方案 $999/月 [摘要]，與合約文件另稱「records date back to April 3, 2017」[摘要]：此處年限與定價頁不一致，MNQ 實際可回溯年限 `未查證`。
- **無連續合約**：「Massive does not offer continuous futures contracts」，需自行以 `/futures/v1/contracts` + 各合約 `/futures/v1/aggs/{ticker}` 拼接；用 `NQ` 之類的 product code 請求會回 HTTP 200 與空 `results`；價格為未調整。來源：https://massive.com/knowledge-base/article/does-massive-have-continuous-futures-contracts
- 結構：有 Flat Files（Starter 起）。細節 `未查證`。
- 逐 tick trades 僅 Developer 以上（來源：定價頁）。
- 授權中「禁止存本機檔案」條款 `未查證`（未取得 ToS）。
- 推論：Developer（$79/月，5 年）可涵蓋 MNQ 5 年，但需自行處理 roll 與逐合約拼接，工程成本高於 Databento。

### 1.3 FirstRate Data

- 期貨清單含 NQ 與 MNQ。來源：https://firstratedata.com/it/futures
- 起始日（連續）：MNQ 2019-05-05（首個合約 MNQZ19）、NQ 2008-01-02。來源：https://firstratedata.com/i/futures/MNQ 、https://firstratedata.com/b/29/futures-25
- 粒度：1 分、5 分、30 分、1 小時、日；期貨不提供 tick（頁面未提）。來源：https://firstratedata.com/it/futures
- 連續合約：unadjusted / absolute-adjusted / ratio-adjusted 三種；back-adjust 以「當前合約不調整、往前平移」，使用每日結算價推算 factor，OHLC 被調整、volume/OI 不調整；roll 觸發條件頁面未載明。來源：https://firstratedata.com/about/price_adjustment
- 價格：一次性購買價頁面上**未顯示**（只有 Buy Now）→ `未查證`；更新費 MNQ 頁寫 $99.95/年（首月免費）、Most Active 頁寫 $59.95/月（兩頁不一致，`未查證` 哪個為準）。
- 形式：zip CSV 批次下載（非 REST）。時區：頁面未載明 → `未查證`。
- 授權：「the Data is for the private use of the Subscriber only」；永久授權；可存本機/資料庫；禁止轉售或再散布原始資料；無明示 non-display 限制。來源：https://firstratedata.com/about/license

### 1.4 Kibot

- 頁面：83 個期貨（CME/CBOT/NYMEX/COMEX/CFE），連續合約「built without back-adjustment」，統一 CSV，有文件化 API。來源：https://www.kibot.com/Historical_Data/Futures_Historical_Data.aspx
- MNQ/NQ 是否在清單、起始年、價格、時區、授權：`未查證`（頁面未列商品名與價格；Futures Specifications 頁未取得）。

### 1.5 Barchart（OnDemand getHistory / cmdty）

- 搜尋摘要：getHistory 支援 `type=minutes`、`interval`、`maxRecords`，期貨相關選項如 `nearby`、`contractRoll` [摘要]。來源：https://www.barchart.com/ondemand/api/getHistory
- 官方文件頁 WebFetch 回傳空內容，因此 MNQ 分鐘史深度、連續符號寫法（如 `NQ*0`）、定價、授權、時區皆 `未查證`。

### 1.6 Interactive Brokers TWS API

- 官方限制（頁面已標示 deprecated，現行資料在 IBKR Campus）：30 秒以下 bar 超過 6 個月不可得；已到期期貨資料超過到期日後 2 年不可得；識別重複請求 15 秒內算違規、10 分鐘內超過 60 個請求算違規；1 分鐘以上 bar 無硬限制但有 soft throttling。來源：https://interactivebrokers.github.io/tws-api/historical_limitations.html
- 逐步長度：1 分鐘 bar 的單次請求以 1 day（1 min–1 day bars）步進為準。來源：同上。
- 時區：回傳 bar 使用 TWS 登入畫面選定的時區；`useRTH=0` 取含夜盤；`formatDate` 選格式。來源：https://interactivebrokers.github.io/tws-api/historical_bars.html
- 連續合約（CONTFUT）與 `includeExpired` 該頁**未涵蓋** → `未查證`。
- 推論：需執行 TWS/IB Gateway 並登入帳戶，且過期合約 2 年限制使「拼接 5 年 MNQ」不可行；僅適合補近期資料。
- 定價 / 市場資料訂閱費用：`未查證`。

### 1.7 Tradovate API

- 官方文件：`md/getChart`，`underlyingType` 含 Tick/DailyBar/MinuteBar，參數 `asMuchAsElements`、`closestTimestamp`、`asFarAsTimestamp`；WebSocket 端點 `wss://md.tradovateapi.com/`（live）、`wss://md-demo.tradovateapi.com/`。歷史深度上限、訂閱需求頁面均未載明。來源：https://docs.ninjatrader.com/market-data/web-socket-api/charts/charts.md
- 存取條件 [摘要]：需 live 帳戶且餘額 $1,000 以上、並訂閱 API Access add-on（$25/月）；歷史 / 即時市場資料需簽 CME ILA（sub-vendor）。官方頁面（support.tradovate.com）WebFetch 失敗，數字僅來自搜尋摘要。來源：https://support.tradovate.com/s/article/Tradovate-API-Access?language=en_US
- 論壇有人回報分鐘 bar 只能取約 2 個月、也有人說可回溯 2017（互相矛盾）→ `未查證`。
- 推論：需實盤資金與簽署 CME 授權，不適合單純取歷史資料。

### 1.8 Rithmic

- 搜尋摘要 [摘要]：官方說 tick 歷史可回溯至 2011-12、歷史資料每用戶每週上限 40 GB（週日中午 ET 重置）。來源：https://www.rithmic.com/technology 、https://www.rithmic.com/platforms/exchanges 、https://www.rithmic.com/products/api-suite
- R | Protocol API 的歷史資料端點、授權、價格：`未查證`（無法取得開發文件，且 Rithmic API 需經 FCM / 經紀商開通）。

### 1.9 CME DataMine

- 搜尋摘要 [摘要]：Time & Sales 資料集（API 值 `TICK`）自 1982-01-01 或合約上市日起；Market Depth 最早自 2005，毫秒級時間戳，FIX/RLC 格式，單檔常 >1 GB；定價依資料類型與期間（月 / 12 個月訂閱），無公開費率表；有少量免費歷史資料（FTP）。來源：https://www.cmegroup.com/market-data/datamine-historical-data 、https://www.cmegroup.com/datamine.html
- 實際 MNQ 價格、個人使用條款：`未查證`（官方頁面逾時，未取得）。推論：偏機構取向，不適合此用途。

### 1.10 其他

| 供應商 | 已查到的事實 | 來源 |
|---|---|---|
| Norgate Data | NQ 歷史自 1999-07-12、MNQ 自 2019-05-06 [摘要]；連續合約有 unadjusted 與 back-adjusted（算術差）兩種；Futures Package 6 個月 USD 148.50 / 12 個月 USD 270；有 Python package。頁面只提到結算價與 roll 日，未提及盤中資料，盤中分鐘資料是否提供：`未查證`（推論：以日線為主，不適合 1m 回放） | https://norgatedata.com/futurespackage.php 、https://norgatedata.com/data-content-tables.php |
| Portara (CQG) | MNQ 自 2019-05-06；4 種資料（日線 419 KB / 1 分鐘 199.6 MB / tick trades-only 71.4 GB / tick L1 971.2 GB，未壓縮 CSV）；時間預設 Chicago 本地，可選 UTC；連續序列可選 back-adjusted 或 zero-adjusted 並附 roll log；價格需詢價（頁面未列）→ `未查證` | https://portaracqg.com/futures/tto/mnq |
| Tick Data LLC | NQ 自 1999-07、報價自 2010-01；MNQ 自 2019-05 [摘要]；商店頁顯示「每商品全歷史 $1,250、每商品每年 $180」[摘要]，是否適用 NQ/MNQ `未查證` | https://www.tickdata.com/historical-market-data-products/futures-data/available-futures-data/ 、https://store.tickdata.com/prices?productMarketId=PRODUCT_MARKET.FUTURES_INDICES |
| DTN IQFeed | 1 分鐘 bar 10 年以上；tick 僅 180 天（美股盤中時段 8 天）；歷史請求上限 50 次/秒 [摘要]；E-mini 自 2005-09 [摘要]（IQFeed.net 宣稱）；需常駐 IQFeed 用戶端，授權與期貨交易所費用 `未查證` | https://iqhelp.dtn.com/how-much-historical-data-is-available/ 、https://iqhelp.dtn.com/api/ |

### 1.11 Part 1 比較表

| 來源 | MNQ 起點 | NQ 起點 | 1m bar | tick | 連續合約 | back-adjust | 形式 | 價格（已確認部分） |
|---|---|---|---|---|---|---|---|---|
| Databento | `未查證`（推論自上市日） | 2010-06 | 有 | 有 | `MNQ.c/n/v.N` | 否 | Python SDK / REST、batch | 單價 `未查證`；$125 免費額度 |
| Massive | `未查證`（Developer 5 年） | 同 | 有 | 有（Developer+） | 無，需自拼 | 否 | REST / Flat Files | $0/29/79/199 月費，2/2/5/7+ 年 |
| FirstRate | 2019-05-05 | 2008-01-02 | 有 | 無 | 有 | unadj/abs/ratio | CSV 下載 | 購買價 `未查證`；更新 $59.95/月或 $99.95/年 |
| Kibot | `未查證` | `未查證` | `未查證` | 有（宣稱） | 有 | 否 | CSV / API | `未查證` |
| Barchart | `未查證` | `未查證` | 有（宣稱） | 有（宣稱） | `未查證` | `未查證` | REST | `未查證` |
| IBKR | 受 2 年到期限制 | 同 | 有 | 有（限期） | `未查證` | `未查證` | TWS socket | `未查證` |
| Tradovate | `未查證` | `未查證` | 有 | 有 | `未查證` | `未查證` | WebSocket | $25/月 + CME ILA [摘要] |
| Rithmic | `未查證` | `未查證` | `未查證` | 2011-12 起 [摘要] | `未查證` | `未查證` | 專有 API | `未查證` |
| CME DataMine | `未查證` | 1982 起（T&S）[摘要] | 無（需自聚合） | 有 | 無 | 否 | 下載/API | `未查證` |
| Norgate | 2019-05-06 [摘要] | 1999-07-12 [摘要] | `未查證` | 無 | 有 | 有（算術） | Python / 軟體 | 6 個月 $148.50 / 12 個月 $270 |
| Portara | 2019-05-06 | 1999-06-21 | 有 | 有 | 有 | back/zero-adj | CSV | 需詢價 |
| Tick Data | 2019-05 [摘要] | 1999-07 | 有 | 有 | `未查證` | `未查證` | 下載 | $1,250/全歷史或 $180/年 [摘要] |
| IQFeed | `未查證` | E-mini 2005-09 [摘要] | 10 年以上 | 180 天 | `未查證` | `未查證` | 本機 socket | `未查證` |

---

## Part 2：由歷史資料生成隨機但逼真的日內價格路徑

### 2.1 Block / Stationary bootstrap

**原理**
- Politis & Romano (1994) 提出 stationary bootstrap：對弱相依的平穩序列重抽「連續區塊」，並使區塊長度隨機（`arch` 文件稱 exponentially distributed block sizes），使重抽序列仍為平穩。來源：https://doi.org/10.1080/01621459.1994.10476870 （摘要經 Semantic Scholar 取得：https://api.semanticscholar.org/graph/v1/paper/DOI:10.1080/01621459.1994.10476870?fields=abstract ；出版社頁 403）
- 固定長度 block bootstrap 的前身：Künsch (1989)，以 l 長度區塊隨機放回抽樣，用於一般平穩序列。來源：https://doi.org/10.1214/aos/1176347265
- `arch.bootstrap`：`StationaryBootstrap(block_size, ...)`（區塊長度指數分布）、`CircularBlockBootstrap`（固定長度、首尾環繞）、`MovingBlockBootstrap`（不環繞，端點被低採樣）。`optimal_block_length(x)` 可估計最佳區塊長度。來源：https://bashtage.github.io/arch/bootstrap/timeseries-bootstraps.html 、https://arch.readthedocs.io/en/latest/bootstrap/generated/arch.bootstrap.optimal_block_length.html
- 注意：這些是為「估計量的標準誤」設計的重抽樣法，文獻目的並非產生供交易練習的價格路徑；用於路徑生成屬於我的延伸應用（推論）。

**保留 / 破壞（推論，依方法機制判斷）**
- 保留：區塊內的短期自相關、區塊內的 volatility clustering、fat tails（因為是重用真實報酬）。
- 破壞：區塊交界處的相依（接縫處會有人工跳變）、跨區塊的 volatility 持續性（若區塊短於 vol 持續期）、整天結構（開盤區間、趨勢日的完整形狀）、價位水準（只重抽報酬，起始價自訂）。
- 整日 / 整 session 重抽（resample whole days）：保留日內全部結構（開盤區間、U 形波動、趨勢日），但只是在重新排列已發生的日子，每日內容仍是真實歷史；日與日之間的 clustering 被破壞（可用「日」為單位再套 block bootstrap 緩解）。推論：這是最能保留「逼真感」的做法。
- 資料量：1 分鐘報酬約 255 日 × 1,380 根 ≈ 35 萬根／年（我的算術），區塊長度靠 `optimal_block_length` 估；整日重抽則至少需數百個交易日才有多樣性（推論，無一手來源給定門檻 → `未查證`）。

### 2.2 時間-of-day 條件重抽樣（日內季節性）

- 日內波動呈 U 形 / 週期性是已知現象；Andersen & Bollerslev (1997) 討論 intraday periodicity 對 volatility persistence 估計的影響。來源：https://doi.org/10.1016/S0927-5398(97)00004-2 （出版社頁 403、摘要被 Semantic Scholar 隱藏，只確認題目與出處；論文具體結論 `未查證`）
- Cont (2001) 整理 asset returns 的 stylized facts（如 fat tails、volatility clustering、return 無自相關）。來源：https://doi.org/10.1080/713665670 （同樣只確認題目；具體內容 `未查證`）
- 做法（推論）：把一天切成時段（如每 5–30 分鐘一格），只從同時段的歷史報酬池抽樣（或把報酬除以該時段的 σ 做標準化後重抽，再乘回去）。
  - 保留：日內波動率形狀、開盤 / 收盤時段的大波動、fat tails（若 bin 內樣本夠多）。
  - 破壞：時段間的相依與趨勢日（每格獨立抽樣）、volatility clustering（除非再搭配日內 vol regime，例如先抽「高波動日 / 低波動日」標籤）。
  - 資料量：每個時間格需要幾百到數千個樣本才能穩定描繪尾部（推論，`未查證`）。

### 2.3 GARCH(1,1)（`arch` 套件）

- 規格：r_t = μ + ε_t，σ²_t = ω + α·ε²_{t-1} + β·σ²_{t-1}，ε_t = σ_t·e_t，e_t 預設標準常態；可選 `dist="StudentsT"`、`"skewt"`；S&P 500 範例 t 分布自由度約 8–10。來源：https://arch.readthedocs.io/en/latest/univariate/univariate_volatility_modeling.html
- 擬合：`arch_model(returns).fit()`；範例把報酬乘 100 以百分比計；文件未說明原因（`arch` 對尺度敏感為常見經驗，但此處不引用）。同上來源。
- 生成：`simulate(params, nobs)`，`arch_model(None, ...)` 可僅做模擬，輸出含 `data`、`volatility`、`errors` 欄位；可用種子化的 RandomState 重現。同上來源。
- `ARCHModelResult.forecast(method='simulation')` 只做預測不是生成價格路徑。來源：https://bashtage.github.io/arch/univariate/forecasting.html
- 保留（推論）：volatility clustering、（用 t / skewt 時）fat tails、報酬近乎無自相關。
- 破壞（推論）：日內季節性（單純 GARCH 無時間-of-day 項，須先去季節化再加回）、趨勢日 / 開盤區間行為、跳躍與新聞事件、報酬中的微結構（如 bid-ask bounce）、價位水準（需外部指定起始價）。
- 資料量：擬合 GARCH(1,1) 通常數千至數萬觀測即可穩定（推論，`未查證` 一手門檻）；1 分鐘資料單年已遠超此量。

### 2.4 彙整比較

| 方法 | 保留 | 破壞 | 資料需求（推論） | 實作難度 |
|---|---|---|---|---|
| 重播真實歷史日（不隨機） | 一切（含價位） | 無，但路徑只有一條 | 每天都是一個樣本 | 最低 |
| 整日 / session 重抽 | 日內形狀、開盤區間、趨勢日、fat tails | 日間 clustering、價位連續性 | 數百日以上 | 低 |
| Stationary / block bootstrap（分鐘報酬） | 區塊內相依、短期 clustering、fat tails | 區塊接縫、日內形狀、趨勢日 | 數萬根以上 | 低（`arch.bootstrap`） |
| 時段條件重抽 | U 形波動、fat tails | 時段間相依、趨勢日 | 每時段數百以上 | 中 |
| GARCH(1,1)（t 分布） | vol clustering、fat tails | 日內季節性、趨勢日、開盤區間 | 數千至數萬 | 中（`arch`） |

### 2.5 注意事項：合成路徑 vs 真實歷史回放（推論）

- 可學：部位管理、停損紀律、對波動率放大的承受度、下單操作流程、不被單一已知歷史事件「背答案」。
- 不可學 / 風險：
  - 不能驗證策略有無優勢：合成路徑由模型決定，策略若利用模型沒有的結構（例如開盤區間突破、整數關卡、事件驅動）會被抹除；反過來模型內建的結構可能被過度擬合。
  - 缺少真實微結構與流動性：滑價、成交優先順序、跳空、交易暫停等。
  - 不含總體事件（FOMC、CPI）造成的結構性跳動。
  - 價位水準與關卡（前高前低、VWAP、整數關）不具真實意義，影響支撐壓力類練習。
- 真實歷史回放的限制：樣本有限，容易記住特定日子的走勢（「已知答案」偏誤）。
- 建議把兩者視為互補：真實歷史回放用於學習價位結構與事件行為；隨機路徑用於練習紀律與風險控制。

---

## 建議（推論，非來源所述）

1. **資料來源**：優先用 **Databento**（`GLBX.MDP3`、`schema="ohlcv-1m"`、`stype_in="continuous"`、`MNQ.v.0` 或 `MNQ.c.0`）。理由：一手文件完整、有 `get_cost` 先估價、$125 免費額度、5 年 1 分鐘資料量僅約 0.1 GB（見上方估算）。
   - 下載前先用 `list_unit_prices(dataset="GLBX.MDP3")` 確認單價（免費、需 API key），再用 `get_cost` 確認金額。
   - 因為連續合約不 back-adjust，回放時在換月處需處理跳空（可用 `ratio`/`diff` 自行調整，或只回放單日內資料而無須調整）。
   - 備案：FirstRate（一次性購買、含 back-adjusted 連續合約、可儲存本機，但購買價 `未查證`）；NQ 補早期歷史可用 Databento（2010-06 起）。
2. **腳本設計**：Python 離線腳本以環境變數讀 API key，用 `batch.submit_job` 或 `timeseries.get_range(path=...)` 存成 `.dbn.zst`，再轉成前端可讀的 JSON/Parquet；時間戳 UTC 轉 `America/New_York`，以 18:00 ET 切 trading day；補空分鐘由腳本處理。
3. **隨機化**：預設做「整日 / session 重抽」（保留日內形狀，最像真實盤），再提供可選的「時段標準化 + 區塊重抽」，GARCH 僅作選項（它無日內季節性，須自行去季節化）。
4. **練習設計**：兩種模式並存，UI 上標示「真實歷史」與「合成」，避免把合成路徑上的績效當成策略驗證。

---

## 未查證彙總
- Databento：GLBX.MDP3 ohlcv-1m 每 GB 單價；MNQ 專屬起始日；OhlcvMsg 位元組數；`get_billable_size` / `get_record_count` 參數；ToS 對本機儲存的明文；假日 / 提早收盤呈現方式。
- Massive：MNQ 實際可回溯年限（定價頁與合約文件不一致）、授權細節。
- FirstRate：一次性購買價、更新費用兩頁不一致、時區。
- Kibot、Barchart、Rithmic（API 部分）、CME DataMine（價格）、IBKR（價格、CONTFUT）、Tradovate（官方頁面失敗）：多項。
- 論文：Andersen & Bollerslev (1997)、Cont (2001) 內容；各方法所需資料量之一手門檻。
