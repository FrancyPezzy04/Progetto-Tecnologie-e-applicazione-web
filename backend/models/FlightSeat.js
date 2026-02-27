const mongoose = require("mongoose");

const FlightSeatSchema = new mongoose.Schema(
  {
    flight: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Flight",
      required: true,
    },
    seat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seat",
      required: true,
    },
    isOccupied: {
      type: Boolean,
      default: false,
    },
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
    },
    occupiedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci e per evitare duplicati
FlightSeatSchema.index({ flight: 1, seat: 1 }, { unique: true });
FlightSeatSchema.index({ flight: 1, isOccupied: 1 });
FlightSeatSchema.index({ seat: 1, isOccupied: 1 });

// Metodo per occupare un posto
FlightSeatSchema.methods.occupy = function (ticketId) {
  this.isOccupied = true;
  this.ticket = ticketId;
  this.occupiedAt = new Date();
};

// Metodo per liberare un posto
FlightSeatSchema.methods.release = function () {
  this.isOccupied = false;
  this.ticket = null;
  this.occupiedAt = null;
};

module.exports = mongoose.model("FlightSeat", FlightSeatSchema);
