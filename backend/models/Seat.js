const mongoose = require("mongoose");

const SeatSchema = new mongoose.Schema(
  {
    seatNumber: {
      type: String,
      required: true,
    },
    row: {
      type: String,
      required: true,
    },
    column: {
      type: String,
      required: true,
    },
    class: {
      type: String,
      enum: ["economy", "business", "firstClass"],
      required: true,
    },
    aircraft: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Aircraft",
      required: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    // Caratteristiche del posto
    features: {
      window: { type: Boolean, default: false },
      aisle: { type: Boolean, default: false },
      exitRow: { type: Boolean, default: false },
      extraLegroom: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
SeatSchema.index({ seatNumber: 1, aircraft: 1 }, { unique: true });
SeatSchema.index({ aircraft: 1, class: 1 });
SeatSchema.index({ aircraft: 1, isAvailable: 1 });

module.exports = mongoose.model("Seat", SeatSchema);
