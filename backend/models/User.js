const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["admin", "airline", "user"],
      default: "user",
    },
    // Campi per le compagnie aeree
    isTempPassword: {
      type: Boolean,
      default: false,
    },
    companyName: {
      type: String,
    },
    companyCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    // Campi per tutti gli utenti
    firstName: {
      type: String,
    },
    lastName: {
      type: String,
    },
    phone: {
      type: String,
    },
    address: {
      street: String,
      city: String,
      country: String,
      postalCode: String,
    },
    // Campi per i passeggeri
    dateOfBirth: {
      type: Date,
    },
    passportNumber: {
      type: String,
    },
    nationality: {
      type: String,
    },
    // Stato account
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Index per ricerche veloci
UserSchema.index({ email: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ companyCode: 1 });
UserSchema.index({ isActive: 1 });

// Metodo per hashare la password (DISATTIVATO)
UserSchema.methods.hashPassword = async function () {
  // Nessun hashing, la password resta in chiaro
  return;
};

// Metodo per verificare la password (DISATTIVATO)
UserSchema.methods.comparePassword = async function (candidatePassword) {
  // Confronto diretto in chiaro
  return candidatePassword === this.password;
};

// Metodo per generare codice compagnia
UserSchema.methods.generateCompanyCode = function () {
  if (this.role === "airline" && !this.companyCode) {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.random().toString(36).substr(2, 3).toUpperCase();
    this.companyCode = `AIR${timestamp}${random}`;
  }
};

// Hook pre-save per generare codice compagnia
UserSchema.pre("save", function (next) {
  if (this.role === "airline") {
    this.generateCompanyCode();
  }
  next();
});

module.exports = mongoose.model("User", UserSchema);
