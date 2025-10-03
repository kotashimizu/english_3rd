# 1. 要件定義書（Requirements）

## 1.1 背景・目的
- 小学3年生が「発音して覚える」体験を通じて、200〜400語を家庭学習で定着。
- 誤答（発音不十分を含む）を蓄積し、**間隔反復（Leitner）**で復習を最適化。
- 音声対話AI（OpenAI Realtime）により、模範発音・短評を即時に返す。

## 1.2 対象ユーザー
- 主対象：小学3年生（保護者が隣で見守る想定）。
- 副対象：指導者・保護者（ダッシュボードで進捗を把握）。

## 1.3 スコープ
- Web（PWA想定）/ Next.js + Vercel デプロイ。
- 認証なし（当面）／学習ログは **Googleスプレッドシート** を“軽DB”として利用。
- 音声のリアルタイム対話：お手本→発音→フィードバック。
- **追加機能**：
  1) **最小ペア（minimal pairs）練習**（聞き分け & 発話）
  2) **短い文脈**（5–7語の超短文で発話）
  3) **粗め採点 + 1行アドバイス**（0=もう一回/1=惜しい/2=OK）
- 復習最適化：Leitner 1〜5段 + 間隔（1,2,4,7,14日）

## 1.4 非スコープ
- CEFR基準の公式発音スコア算出、個人情報の本格管理、SNS連携、決済。

## 1.5 成果目標（KPI）
- 4週間で**マスター語**（box5 or 連続正解3回）100語到達率 ≥ 70%。
- 週3回以上の学習継続率 ≥ 60%。
- 1セッションあたり平均練習語数 10語前後。

## 1.6 用語
- **マスター語**：連続正解3回 or box5 到達の語。
- **最小ペア**：/l/-/r/, /b/-/v/, 短母音/長母音 等、識別が難しい音の対。

---

# 2. 機能仕様書（Functional Specs）

## 2.1 画面・フロー概要
1) ホーム：今日の復習キュー（15語）を提示。
2) 単語練習：
   - お手本（ゆっくり→通常）再生→学習者が発音→**Listen & Feedback**。
   - 採点：0/1/2 + 1行アドバイス（例："/æ/ を少し大きく"）。
   - 同語で×が続く場合、**最小ペア練習**へ自動分岐。
3) 文脈練習：その語を使った5–7語の短文を発話（例："I like apples."）。
4) クリア時：スター/称賛アニメ、次語へ。
5) 進捗：今日の達成、苦手音タグ、次回復習予定（保護者向け軽ダッシュボード）。

## 2.2 データ構造（Googleスプレッドシート）
### シート: `words`（マスタ）
| col | 名称 | 型 | 説明 |
|---|---|---|---|
| A | word | string | 英単語（小文字推奨） |
| B | box | int(1-5) | Leitner段 |
| C | total_attempts | int | 試行回数累計 |
| D | correct_streak | int | 連続正解数 |
| E | last_seen | ISO | 最終練習日時 |
| F | next_review | YYYY-MM-DD | 次回復習日 |
| G | tags | string | カンマ区切り（例: animals, /r/ ）|

### シート: `attempts`（履歴）
| col | 名称 | 型 | 説明 |
|---|---|---|---|
| A | timestamp | ISO | 記録時刻 |
| B | word | string | 対象語 |
| C | score | int(0/1/2) | 粗め採点 |
| D | heard_text | string | 音声→テキスト結果（任意） |
| E | note | string | 1行アドバイス |

### シート: `pairs`（最小ペア）
| col | 名称 | 型 | 説明 |
|---|---|---|---|
| A | key | string | ペアID（例: l_r_01） |
| B | word_a | string | 例: light |
| C | word_b | string | 例: right |
| D | focus | string | 注目音（/l/ vs /r/） |
| E | sentence_a | string | 短文（"The light is on."） |
| F | sentence_b | string | 短文（"Turn right."） |

### シート: `sentences`（文脈）
| col | 名称 | 型 | 説明 |
|---|---|---|---|
| A | word | string | 紐づく語 |
| B | sentence | string | 5–7語の短文 |

## 2.3 復習アルゴリズム（Leitner simplified）
- 採点 2（OK）: box +1（最大5）、streak +1。
- 採点 0/1（再/惜）: box=1、streak=0。
- `next_review` = 今日 + {1,2,4,7,14}[box]。
- 優先度：**box昇順 → last_seen昇順**。

## 2.4 音声対話仕様（Realtime API方針）
- 入出力：**WebRTC**。
- 音声出力：模範発音（ゆっくり→通常）、短評（日本語でやさしく）。
- データチャネル：`response.create`イベントで「お手本」「聴取して評価」「最小ペア分岐」「文脈練習」を指示。
- 採点ロジック：
  - ASRテキスト一致の閾値（完全一致=2、部分一致=1、その他=0）
  - 併せてモデルに**1行アドバイス**生成を依頼し、`note`に保存。

## 2.5 API（Next.js /pages or /app）
- `POST /api/attempt`：試行記録 & `words`更新（box, streak, next_review）。
- `GET  /api/review?limit=15&includeNew=1`：復習キュー取得。
- `GET  /api/pairs?focus=r_l`：最小ペアの抽出（任意）。
- `GET  /api/sentences?word=apple`：短文取得。
- `POST /api/sync-words`：初回デッキ投入（任意・管理者用）。

## 2.6 UI要件（抜粋）
- ワンタップ操作（Connect／Model／Listen & Feedback）。
- 絵→音→文字の順で提示（文字はON/OFFトグル）。
- 採点は**3ボタン**（OK/惜しい/もう一回）で**保護者上書き**可。
- バッジ：連続日数、box5達成数、苦手音克服など。

## 2.7 非機能要件
- パフォーマンス：往復レイテンシ体感 < 500ms（回線依存）。
- 可用性：Vercel無料枠内→必要に応じ商用プランへ移行。
- セキュリティ：APIキーは**サーバールートのみ**に保持。録音の保存はデフォルトOFF。
- プライバシー：個人情報の入力欄を設けない。年齢等は保存しない。

## 2.8 受け入れ条件（Acceptance Criteria）
- 復習キューが **box/last_seen** に従い正しく並ぶ。
- 採点0/1で box=1 リセット、2でインクリメント。
- 1回の練習で：お手本→発話→1行アドバイス→記録 が3秒以内に完了（回線正常時）。
- 最小ペア分岐が **連続ミス2回** で自動発火。
- 文脈練習が**マスター直前（box4→5）**で自動提示。

---

# 3. 作業仕様書（Implementation & Ops）

## 3.1 技術スタック・環境変数
- Next.js（App Router）/ Vercel / TypeScript / WebRTC。
- OpenAI Realtime：`OPENAI_API_KEY`, `OPENAI_REALTIME_MODEL`。
- Google Sheets：`GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `SHEET_ID`。

## 3.2 ディレクトリ例
```
app/
  api/
    realtime/sdp/route.ts
    attempt/route.ts
    review/route.ts
    pairs/route.ts (任意)
    sentences/route.ts (任意)
  page.tsx
public/
  words.json
lib/
  sheets.ts (Google認証ヘルパ)
  leitner.ts (復習ロジック)
components/
  Card.tsx, Controls.tsx
```

## 3.3 セットアップ手順
1) Google Cloudでサービスアカウント作成→鍵JSON取得→対象スプレッドシートを共有（編集可）。
2) Vercelに環境変数を登録（キー内改行は `\n` → 実行時に `\n`→改行へ置換）。
3) `words`, `attempts`, `pairs`, `sentences` タブを作成（ヘッダ行は仕様表どおり）。
4) デプロイ（ブランチmainにpush）。

## 3.4 実装タスク（WBS 概略）
- 0. 企画・要件固め（本書 v1.0 確定）
- 1. Realtime接続（/api/realtime/sdp, フロントConnect）
- 2. 画面UI（単語選択/お手本/Listen&Feedback/採点ボタン）
- 3. Sheets連携（/api/attempt, /api/review）
- 4. 最小ペアモジュール（pairs 取得・出題・正誤）
- 5. 文脈練習モジュール（sentences 取得・発話）
- 6. バッジ & 進捗ビュー（任意）
- 7. QA（受け入れ条件テスト）→ 本番反映

## 3.5 テスト観点（要点）
- 復習並び順：box/last_seen の並替が仕様一致。
- 採点遷移：0/1→box=1, 2→box+1。streak の更新。
- next_review 算出：1/2/4/7/14日の境界（週末・月跨ぎ）。
- 最小ペア分岐：同語で連続ミス2回→pairs出題になる。
- 文脈提示：box=4到達語に対して自動提示される。
- ネットワーク遅延時：UIがタイムアウト/リトライ表示に切替。

## 3.6 運用・保守
- 単語デッキの更新：`words.json`→`sync-words`でSheetsへ反映（運用者）。
- バックアップ：対象スプレッドシートの週間コピー。
- 障害時：Realtime応答不可→一時的に**TTSお手本 + 手動採点**モードへフォールバック。

## 3.7 リリース計画（MVP→β）
- **MVP**：単語練習 + 採点 + 復習キュー + 最小ペア（固定セット）
- **β**：文脈練習自動提示、苦手音タグ、軽ダッシュボード、バッジ

---

# 4. 付録（初期デッキ・最小ペア例）

## 4.1 初期デッキ例（抜粋, 20語）
- animals: cat, dog, lion, bird, fish
- food: apple, banana, rice, milk, pizza
- school: book, desk, pen, teacher, school
- colors: red, blue, green, black, white

## 4.2 最小ペア例
- /l/ vs /r/: light–right, long–wrong, glass–grass
- /b/ vs /v/: berry–very, boat–vote
- 短母音/長母音: ship–sheep, bit–beat

## 4.3 短文テンプレ（5–7語）
- I like red apples.
- The dog is big.
- Please read this book.

---

**本書は v1.0（初版）です。要望に応じて v1.1 で画面モック・APIリクエスト例・コンポーネント分解を追補します。**