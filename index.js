const express = require("express");
const mongoose = require("mongoose");

const app = express();
app.use(express.json());

//sql connection
const mongoURI =
  "mongodb+srv://kaushal987456_db_user:1LFBbCWCs3dyUq0m@cluster0.tkf5x3i.mongodb.net/?appName=Cluster0";

//schema
const requestSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  ip: { type: String, required: true },
  timestamp: { type: Number, default: Date.now },
});

const Request = mongoose.model("Request", requestSchema);

//middleware
async function rateLimiter(req, res, next) {
  const userId = req.headers["userid"];
  const ip = req.headers["x-Forwarded-for"] || req.ip;

  if (!userId) {
    return res.status(400).json({
      message: "userId missing",
    });
  }

  const windowMs = 60 * 1000;
  const now = Date.now();

  await Request.deleteMany({ timestamp: { $lt: now - windowMs } });

  const user_limit = 5;
  const ip_limit = 20;

  await new Request({ userId, ip, timestamp: now }).save();

  const userCount = await Request.countDocuments({ userId });
  const ipCount = await Request.countDocuments({ ip });

  const userReqLeft = Math.max(user_limit - userCount, 0);
  const ipReqLeft = Math.max(ip_limit - ipCount, 0);

  if (userCount >= user_limit) {
    return res.status(429).json({
      message: "user limit exceeded",
      userReqLeft,
      ipReqLeft,
    });
  }

  if (ipCount >= ip_limit) {
    return res.status(429).json({
      message: "ip limit exceeded",
      userReqLeft,
      ipReqLeft,
    });
  }

  res.locals.reqLeft = {
    userReqLeft,
    ipReqLeft,
  };

  next();
}

async function startServer() {
  try {
    await mongoose.connect(mongoURI);
    console.log("mongo connected");

    app.use(rateLimiter);

    app.get("/", (req, res) => {
      res.json({
        message: "req sucessfull",
        remaining: res.locals.reqLeft,
      });
    });

    app.listen(3000, () => {
      console.log("server running on port 3000");
    });
  } catch (err) {
    console.log("connection err:", err);
  }
}

startServer();
