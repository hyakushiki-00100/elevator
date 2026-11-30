import { defineConfig } from 'vite';

// 倉庫ゲーム(仮)の試作のビルド(npm run build:wh → dist-wh/)。Rule the Lift とは別の入口(warehouse.html)
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist-wh',
    rollupOptions: { input: 'warehouse.html' },
  },
});
