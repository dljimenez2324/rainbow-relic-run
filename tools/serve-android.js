const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = path.resolve(__dirname, "..");
const port = Number(process.env.PORT || 4173);

const types = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
]);

function resolveFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath === "/" ? "/android.html" : urlPath);
  const filePath = path.resolve(root, `.${cleanPath}`);
  if (!filePath.startsWith(root)) return null;
  return filePath;
}

const server = http.createServer((request, response) => {
  if (request.method !== "GET") {
    response.writeHead(405);
    response.end("Method not allowed");
    return;
  }

  const url = new URL(request.url, "http://127.0.0.1");
  const filePath = resolveFile(url.pathname);
  if (!filePath) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "cache-control": "no-store",
      "content-type": types.get(path.extname(filePath)) || "application/octet-stream",
    });
    response.end(data);
  });
});

server.listen(port, "0.0.0.0", () => {
  const addresses = Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === "IPv4" && !entry.internal)
    .map((entry) => `http://${entry.address}:${port}/android.html`);

  console.log("Rainbow Relic Run Android server");
  console.log(`Local:   http://127.0.0.1:${port}/android.html`);
  for (const address of addresses) console.log(`Phone:   ${address}`);
  console.log("Keep this window open while playing from your Android phone.");
});
