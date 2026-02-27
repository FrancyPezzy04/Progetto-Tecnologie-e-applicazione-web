const mongoose = require("mongoose");

const FlightSchema = new mongoose.Schema(
  {
    flightNumber: {
      type: String,
      required: true,
    },
    route: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Route",
      required: true,
    },
    aircraft: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Aircraft",
      required: true,
    },
    departureTime: {
      type: Date,
      required: true,
    },
    arrivalTime: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: [
        "scheduled",
        "boarding",
        "departed",
        "arrived",
        "cancelled",
        "delayed",
      ],
      default: "scheduled",
    },
    // Posti disponibili per tipo di classe
    availableSeats: {
      economy: { type: Number, required: true, min: 0 },
      business: { type: Number, required: true, min: 0 },
      firstClass: { type: Number, required: true, min: 0 },
    },
    // Prezzi dinamici (possono variare rispetto ai prezzi base della rotta)
    prices: {
      economy: { type: Number, required: true, min: 0 },
      business: { type: Number, required: true, min: 0 },
      firstClass: { type: Number, required: true, min: 0 },
    },
    // Posti occupati per tipo di classe
    occupiedSeats: {
      economy: { type: Number, default: 0, min: 0 },
      business: { type: Number, default: 0, min: 0 },
      firstClass: { type: Number, default: 0, min: 0 },
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
FlightSchema.index({ flightNumber: 1 });
FlightSchema.index({ route: 1 });
FlightSchema.index({ departureTime: 1 });
FlightSchema.index({ arrivalTime: 1 });
FlightSchema.index({ status: 1 });
FlightSchema.index({
  "route.departureAirport": 1,
  "route.arrivalAirport": 1,
  departureTime: 1,
});

// Validazione: orario di arrivo deve essere dopo quello di partenza
FlightSchema.pre("save", function (next) {
  if (this.arrivalTime <= this.departureTime) {
    return next(new Error("Arrival time must be after departure time"));
  }
  next();
});

// Metodo per aggiornare i posti disponibili
FlightSchema.methods.updateAvailableSeats = function () {
  const aircraft = this.aircraft;
  this.availableSeats.economy =
    aircraft.capacity.economy - this.occupiedSeats.economy;
  this.availableSeats.business =
    aircraft.capacity.business - this.occupiedSeats.business;
  this.availableSeats.firstClass =
    aircraft.capacity.firstClass - this.occupiedSeats.firstClass;
};

module.exports = mongoose.model("Flight", FlightSchema);
