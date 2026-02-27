const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const morgan = require("morgan");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Routes
app.get("/", (req, res) => {
  res.send("Flight API is running!");
});

// API Routes
app.use("/api/auth", require("../routes/auth"));
app.use("/api/admin", require("../routes/admin"));
app.use("/api/airline", require("../routes/airline"));
app.use("/api/flights", require("../routes/flights"));
app.use("/api/tickets", require("../routes/tickets"));

// Database connection
const dbUrl =
  process.env.DB_URL ||
  "mongodb://root:example@mongodb:27017/flightDB?authSource=admin";

mongoose
  .connect(dbUrl)
  .then(() => {
    console.log("Connected to MongoDB");
    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
      console.log(`MongoDB connected at ${dbUrl}`);
    });

    // Inizializzazione database dopo aver avviato il server
    const initDB = require("../init");
    initDB()
      .then(() => {
        console.log("Database initialization completed");
      })
      .catch((err) => {
        console.error("Database initialization failed:", err);
      });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1); // Termina il processo se non si connette al DB
  });

// Gestione errori globale
process.on("unhandledRejection", (err) => {
  console.error("Unhandled Rejection:", err);
});
