# favbeauty · Christmas PR Package 3D

**Live:** https://favbeauty-christmas-pr-3d.vercel.app

Situs statis (HTML + three.js dari CDN), siap deploy ke Vercel tanpa build.

## Deploy ke Vercel
**Lewat website (paling mudah)**
1. Ekstrak zip ini.
2. Buka vercel.com/new, pilih "Deploy" lalu seret folder `favbeauty-christmas-pr-3d` (atau upload lewat GitHub repo).
3. Framework Preset: **Other**. Build Command & Output Directory dikosongkan. Klik Deploy.

**Lewat Vercel CLI**
```
npm i -g vercel
cd favbeauty-christmas-pr-3d
vercel        # preview
vercel --prod # production
```

## Coba di komputer sendiri
```
npx serve .
```
Lalu buka http://localhost:3000. Jangan buka index.html dengan dobel klik (file://), karena tekstur dan modul tidak akan termuat.

## Isi folder
- `index.html`, `app.js` — viewer 3D (three.js 0.170 dari jsDelivr, perlu internet)
- `tex/` — tekstur 4 varian (white, red, pink, green) + produk
- `renders/` — foto render tertutup / terbuka / bedah
- `ref/` — konsep visual asli
- `vercel.json` — cache untuk gambar

Ukuran total box: 352 × 398 × 82 mm (L × T × D).
