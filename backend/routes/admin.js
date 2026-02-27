const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { authenticateToken, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// GET - Lista tutti gli utenti (solo admin)
router.get("/users", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await User.find({})
      .select("-password")
      .sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    console.error("Error fetching users:", err);
    res.status(500).json({ error: "Errore nel recupero degli utenti" });
  }
});

// DELETE - Elimina utente (solo admin)
router.delete(
  "/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const userId = req.params.id;

      // Trova l'utente da eliminare
      const userToDelete = await User.findById(userId);
      if (!userToDelete) {
        return res.status(404).json({ error: "Utente non trovato" });
      }

      // Proteggi l'admin principale (assumiamo che sia il primo admin creato)
      if (userToDelete.role === "admin") {
        const adminCount = await User.countDocuments({ role: "admin" });
        if (adminCount <= 1) {
          return res.status(400).json({
            error: "Non è possibile eliminare l'ultimo amministratore",
          });
        }
      }

      await User.findByIdAndDelete(userId);

      res.json({ message: "Utente eliminato con successo" });
    } catch (err) {
      console.error("Error deleting user:", err);
      res.status(500).json({ error: "Errore nell'eliminazione dell'utente" });
    }
  }
);

// POST - Invita nuova compagnia aerea (solo admin)
router.post(
  "/invite-airline",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { email, companyName, companyCode } = req.body;

      // Validazione input
      if (!email || !companyName || !companyCode) {
        return res.status(400).json({
          error: "Email, nome compagnia e codice sono obbligatori",
        });
      }

      // Verifica se l'email esiste già
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({
          error: "Un utente con questa email esiste già",
        });
      }

      // Verifica se il codice compagnia esiste già
      const existingCompany = await User.findOne({ companyCode });
      if (existingCompany) {
        return res.status(400).json({
          error: "Una compagnia con questo codice esiste già",
        });
      }

      // Genera password temporanea casuale
      const tempPassword =
        Math.random().toString(36).slice(-8) +
        Math.random().toString(36).slice(-4);

      // Crea nuovo utente compagnia aerea
      const newAirline = new User({
        firstName: "Admin",
        lastName: companyName,
        email,
        password: tempPassword,
        role: "airline",
        companyName,
        companyCode,
        isTempPassword: true,
      });

      await newAirline.hashPassword();
      await newAirline.save();

      res.json({
        message: "Compagnia aerea invitata con successo",
        tempPassword,
      });
    } catch (err) {
      console.error("Error inviting airline:", err);
      res
        .status(500)
        .json({ error: "Errore nell'invito della compagnia aerea" });
    }
  }
);

module.exports = router;
