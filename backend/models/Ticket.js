const mongoose = require("mongoose");

const TicketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
    },
    passenger: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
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
    class: {
      type: String,
      enum: ["economy", "business", "firstClass"],
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    // Dati del passeggero
    passengerInfo: {
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      dateOfBirth: { type: Date, required: true },
      passportNumber: { type: String, required: true },
      nationality: { type: String, required: true },
    },
    // Extra selezionati
    extras: {
      additionalBaggage: { type: Number, default: 0 }, // kg aggiuntivi
      extraLegroom: { type: Boolean, default: false },
      priorityBoarding: { type: Boolean, default: false },
      mealService: { type: Boolean, default: false },
    },
    // Costi extra
    extraCosts: {
      additionalBaggage: { type: Number, default: 0 },
      extraLegroom: { type: Number, default: 0 },
      priorityBoarding: { type: Number, default: 0 },
      mealService: { type: Number, default: 0 },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["confirmed", "cancelled", "used", "refunded"],
      default: "confirmed",
    },
    purchaseDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
TicketSchema.index({ ticketNumber: 1 });
TicketSchema.index({ passenger: 1 });
TicketSchema.index({ flight: 1 });
TicketSchema.index({ status: 1 });
TicketSchema.index({ purchaseDate: 1 });

// Genera numero biglietto univoco
TicketSchema.pre("save", function (next) {
  if (!this.ticketNumber) {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substr(2, 5).toUpperCase();
    this.ticketNumber = `TK${timestamp}${random}`;
  }
  next();
});

module.exports = mongoose.model("Ticket", TicketSchema);
