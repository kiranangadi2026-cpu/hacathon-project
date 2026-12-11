import { createServer } from "node:http";
import app from "./app/app.js";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { startOrderDeliveryScheduler } from "./services/orderDelivery.service.js";
import { initializeRealtime } from "./services/realtime.service.js";


dotenv.config();

await connectDB()
startOrderDeliveryScheduler()

const server = createServer(app);
initializeRealtime(server);

server.listen(process.env.PORT, ()=>{
    console.log("Server is running successfully")
})

