const http = require("node:http");

const PORT = 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end(
    `Hello from Node.js!\n` +
      `Method: ${req.method}\n` +
      `URL: ${req.url}\n` +
      `Host: ${req.headers.host}\n` +
      `X-Real-IP: ${req.headers["x-real-ip"] || "not set"}\n` +
      `X-Forwarded-For: ${req.headers["x-forwarded-for"] || "not set"}\n`
  );
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Node.js app running at http://127.0.0.1:${PORT}`);
});
