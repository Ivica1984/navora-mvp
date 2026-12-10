// RN-1b (founder FE-155, FE-159; po 2026-12-09 15:39, question 2): the product name for the places that show the name
// alone (browser title, sidebar, sign-in heading and similar). Full sentences keep the literal word, so `uxa` reviews
// and tests assert the whole sentence and a search finds it. `public/sw.js` is a static file and keeps the literal.
// Technical identifiers (repository, hosts, `navora-staging`, `…@navora.test`, env names, lock keys) are not the product
// name and stay unchanged (FE-155 (4)).
export const PRODUCT_NAME = "Yunelora";
