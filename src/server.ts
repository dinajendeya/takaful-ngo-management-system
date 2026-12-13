import "dotenv/config";
import { connectRedis } from "../src/config/redis.js";
import app from "./app.js";

const PORT = 3000;

const startServer = async () => {
  try { await connectRedis() } 
  catch (error) { console.error("Redis unavailable:", error) }

  app.listen(PORT, () => {
    console.log("Server running on port 3000");
  });
};

startServer();