import fs from "node:fs";
const notices = fs
  .readFileSync("public/notices.txt", "utf8")
  .replaceAll("--", "- -");
const html = fs.readFileSync("demo/index.html", "utf8");
const css = fs.readFileSync(
  "demo/" + html.match(/href="(.+?\.css)"/)[1],
  "utf8",
);
const js = fs.readFileSync("demo/" + html.match(/src="(.+?\.js)"/)[1], "utf8");
fs.writeFileSync(
  "demo/register.html",
  html
    .replace("</head>", () => "<" + "!-- " + notices + " --></head>")
    .replace(/<script .*?<\/script>/, "")
    .replace(/<link .*?>/, () => "<style>" + css + "</style>")
    .replace(
      "</body>",
      () =>
        '<script type="module">' +
        js.replace(/<\/script/gi, "<\\/script") +
        "</script></body>",
    ),
);
