# Celular 3D do site

`site/js/phone3d.js` é gerado a partir de `phone3d.js` (three.js incluído e reduzido ao que é usado).
Depois de editar, gere de novo a partir da raiz do repositório:

```bash
cd tools/phone3d && npm install --no-save three@0.187.0 esbuild && \
npx esbuild phone3d.js --bundle --minify --format=esm --legal-comments=inline --outfile=../../site/js/phone3d.js
```
