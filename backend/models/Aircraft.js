const mongoose = require("mongoose");

const AircraftSchema = new mongoose.Schema(
  {
    registration: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    model: {
      type: String,
      required: true,
    },
    manufacturer: {
      type: String,
      required: true,
    },
    capacity: {
      economy: { type: Number, required: true, min: 15, max: 40 },
      business: { type: Number, required: true, min: 15, max: 40 },
      firstClass: { type: Number, required: true, min: 15, max: 40 },
    },
    airline: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
AircraftSchema.index({ registration: 1 });
AircraftSchema.index({ airline: 1 });
AircraftSchema.index({ isActive: 1 });

// Validazione: almeno una classe deve avere posti
AircraftSchema.pre("save", function (next) {
  const { economy, business, firstClass } = this.capacity;

  if (economy === 0 && business === 0 && firstClass === 0) {
    return next(new Error("Almeno una classe deve avere posti (minimo 15)"));
  }

  next();
});

// Metodo per ottenere la capacità totale
AircraftSchema.methods.getTotalCapacity = function () {
  return (
    this.capacity.economy + this.capacity.business + this.capacity.firstClass
  );
};

// Metodo per ottenere le classi disponibili
AircraftSchema.methods.getAvailableClasses = function () {
  const classes = [];
  if (this.capacity.economy > 0) classes.push("economy");
  if (this.capacity.business > 0) classes.push("business");
  if (this.capacity.firstClass > 0) classes.push("firstClass");
  return classes;
};

module.exports = mongoose.model("Aircraft", AircraftSchema);
