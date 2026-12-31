# QRをPCに表示

スマホで読んだQRコードのサイトを、PCのブラウザですぐ開く。

- PC（待ち受け）: https://ykdtmnhnddsbba-jj.github.io/qr-to-pc/
- スマホ: PCに出るペアリング用QRを読むと開く

## 構成
- `docs/` … 画面（GitHub Pages）。`index.html` がPC、`scan.html` がスマホ
- `worker/` … 中継（Cloudflare Worker + Durable Object）。何も保存しない

URLは端末側でAES-GCMで暗号化してから送るので、中継では中身を読めない。鍵はPCのブラウザで作り、URLの `#` 以降とブラウザの中にだけある。

## 確認と反映
```
cd worker
npm install
npm run dev     # 別の画面で
npm test
npx wrangler deploy
```
`docs/` は push すれば反映される。

使用ライブラリ: jsQR 1.4.0（Apache-2.0）、qrcode-generator 1.4.4（MIT）
