import { readFileSync, writeFileSync } from "node:fs";

const read = file => readFileSync("dist/portable/" + file, "utf8");
let html = read("index.html");
const js = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+)"><\/script>/);
const css = html.match(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+)">/);
if (!js || !css) throw Error("Unexpected Vite HTML");
const source = read(js[1]);
if (/<\/script/i.test(source)) throw Error("Inline module contains raw closing tag");
html = html.replace(js[0], () => "<script type=\"module\">" + source + "</script>")
  .replace(css[0], () => "<style>" + read(css[1]) + "</style>")
  .replaceAll("./favicon.svg", "data:image/svg+xml;charset=utf-8," + encodeURIComponent(read("favicon.svg")))
  .replace("</head>", () => "<!--\n" + read("three-license.txt") + "\n-->\n</head>");
writeFileSync("dist/portable/萌宠消消乐.html", html);
