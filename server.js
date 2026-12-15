const http = require("http");

const server = http.createServer((request, response) => {
  response.writeHead(200, { "Content-Type": "text/plain" });
  response.end("Budgetmanager server is running!");
});

server.listen(3000, () => {
  console.log("Server is running at http://localhost:3000");
});
