const express = require("express");
const router = express.Router();
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { authenticateToken, requireAirline } = require("../middleware/auth");

// Configurazione JWT
const JWT_SECRET =
  process.env.JWT_SECRET ||
  "your-super-secret-jwt-key-change-this-in-production";

// Registrazione utente completo
router.post("/register", async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      password,
      dateOfBirth,
      passportNumber,
      nationality,
    } = req.body;

    // Validazione input
    if (
      !firstName ||
      !lastName ||
      !email ||
      !password ||
      !dateOfBirth ||
      !passportNumber ||
      !nationality
    ) {
      return res.status(400).json({
        error: "Tutti i campi sono obbligatori",
      });
    }

    // Validazione formato email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: "Formato email non valido",
      });
    }

    // Validazione password
    if (password.length < 6) {
      return res.status(400).json({
        error: "La password deve essere di almeno 6 caratteri",
      });
    }

    // Validazione età (almeno 18 anni)
    const birthDate = new Date(dateOfBirth);
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (
      age < 18 ||
      (age === 18 && monthDiff < 0) ||
      (age === 18 && monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      return res.status(400).json({
        error: "Devi essere maggiorenne per registrarti",
      });
    }

    // Verifica se l'email esiste già
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        error: "Un utente con questa email esiste già",
      });
    }

    // Verifica se il passaporto esiste già
    const existingPassport = await User.findOne({ passportNumber });
    if (existingPassport) {
      return res.status(409).json({
        error: "Un utente con questo numero di passaporto esiste già",
      });
    }

    // Crea il nuovo utente
    const user = new User({
      firstName,
      lastName,
      email,
      password,
      role: "user",
      dateOfBirth,
      passportNumber,
      nationality,
    });

    // Hash della password
    await user.hashPassword();
    await user.save();

    res.status(201).json({
      message: "Utente registrato con successo",
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Errore durante la registrazione" });
  }
});

// Registrazione utente normale (per compatibilità)
router.post("/register/user", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = new User({ email, password, role: "user" });
    await user.hashPassword();
    await user.save();
    res.status(201).json({ message: "User registered" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Login per tutti i ruoli
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: "Email e password sono obbligatorie" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: "Utente non trovato" });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ error: "Password errata" });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, {
      expiresIn: "24h",
    });

    // Restituisce informazioni aggiuntive per password temporanee
    res.json({
      token,
      role: user.role,
      isTempPassword: user.isTempPassword || false,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        companyName: user.companyName,
        companyCode: user.companyCode,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Errore interno del server" });
  }
});

// POST - Cambio password per compagnie aeree con password temporanea
router.post(
  "/change-password",
  authenticateToken,
  requireAirline,
  async (req, res) => {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body;

      // L'utente è già verificato dal middleware
      const userId = req.user._id;

      // Validazione input
      if (!currentPassword || !newPassword || !confirmPassword) {
        return res.status(400).json({
          error: "Tutti i campi sono obbligatori",
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          error: "La nuova password deve essere di almeno 6 caratteri",
        });
      }

      if (newPassword !== confirmPassword) {
        return res.status(400).json({
          error: "Le password non coincidono",
        });
      }

      // Trova l'utente
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: "Utente non trovato" });
      }

      // Verifica che sia una compagnia aerea con password temporanea
      if (user.role !== "airline") {
        return res.status(403).json({
          error: "Solo le compagnie aeree possono cambiare la password",
        });
      }

      if (!user.isTempPassword) {
        return res.status(400).json({
          error: "La password non è temporanea",
        });
      }

      // Verifica la password corrente
      const isCurrentPasswordValid = await user.comparePassword(
        currentPassword
      );
      if (!isCurrentPasswordValid) {
        return res.status(400).json({
          error: "Password corrente non valida",
        });
      }

      // Aggiorna la password
      user.password = newPassword;
      user.isTempPassword = false; // Rimuove il flag password temporanea
      await user.hashPassword();
      await user.save();

      res.json({
        message: "Password cambiata con successo",
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
          companyName: user.companyName,
          companyCode: user.companyCode,
          isTempPassword: false,
        },
      });
    } catch (err) {
      console.error("Errore nel cambio password:", err);
      res.status(500).json({ error: "Errore nel cambio password" });
    }
  }
);

module.exports = router;
