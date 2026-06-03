require("dotenv").config();
const http = require("http");
const { connectPostgres } = require("./config/sequelize");
const app = require("./app");
const PORT = process.env.PORT || 7001;

connectPostgres();

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});