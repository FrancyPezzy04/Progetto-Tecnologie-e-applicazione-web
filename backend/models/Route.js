const mongoose = require("mongoose");

const RouteSchema = new mongoose.Schema(
  {
    routeNumber: {
      type: String,
      required: true,
    },
    departureAirport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Airport",
      required: true,
    },
    arrivalAirport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Airport",
      required: true,
    },
    airline: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    estimatedDuration: {
      type: Number,
      required: true,
      min: 1, // durata in minuti
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Prezzi base per tipo di biglietto
    basePrices: {
      economy: { type: Number, required: true, min: 0 },
      business: { type: Number, required: true, min: 0 },
      firstClass: { type: Number, required: true, min: 0 },
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
RouteSchema.index({ routeNumber: 1 });
RouteSchema.index({ departureAirport: 1, arrivalAirport: 1 });
RouteSchema.index({ airline: 1 });
RouteSchema.index({ isActive: 1 });

// Validazione: partenza e arrivo non possono essere uguali
RouteSchema.pre("save", function (next) {
  if (this.departureAirport.toString() === this.arrivalAirport.toString()) {
    return next(new Error("Departure and arrival airports cannot be the same"));
  }
  next();
});

module.exports = mongoose.model("Route", RouteSchema);
