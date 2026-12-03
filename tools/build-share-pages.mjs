// Regenera las páginas de previa para WhatsApp (/private-beats/<slug>/) a partir de private.html.
// Uso:  node tools/build-share-pages.mjs      (luego hacer commit de la carpeta private-beats)
import {buildPrivateSharePages} from './build-private-share-pages.mjs';
buildPrivateSharePages(process.cwd(), {url:'https://ronallprod.github.io', brand:{name:'RONALL PROD'}});
