const mongoose = require("mongoose");

const AirportSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 3,
    },
    name: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      required: true,
    },
    timezone: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
AirportSchema.index({ code: 1 });
AirportSchema.index({ city: 1 });
AirportSchema.index({ country: 1 });

module.exports = mongoose.model("Airport", AirportSchema);
