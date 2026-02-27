const express = require("express");
const router = express.Router();
const Ticket = require("../models/Ticket");
const Flight = require("../models/Flight");
const Seat = require("../models/Seat");
const FlightSeat = require("../models/FlightSeat");
const User = require("../models/User");
const { authenticateToken } = require("../middleware/auth");

// POST - Crea un nuovo biglietto
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      flightId,
      seatId,
      passengerInfo,
      extras = {},
      class: ticketClass = "economy",
    } = req.body;

    // Validazione input
    if (!flightId || !seatId || !passengerInfo) {
      return res.status(400).json({
        error: "Flight ID, Seat ID e dati passeggero sono obbligatori",
      });
    }

    // Trova il volo
    const flight = await Flight.findById(flightId)
      .populate("aircraft", "capacity")
      .populate("route", "basePrices");

    if (!flight) {
      return res.status(404).json({ error: "Volo non trovato" });
    }

    // Trova il posto
    const seat = await Seat.findById(seatId);
    if (!seat) {
      return res.status(404).json({ error: "Posto non trovato" });
    }

    // Verifica che il posto appartenga all'aereo del volo
    if (seat.aircraft.toString() !== flight.aircraft._id.toString()) {
      return res
        .status(400)
        .json({ error: "Il posto non appartiene all'aereo del volo" });
    }

    // Verifica che la classe del posto corrisponda alla classe del biglietto
    if (seat.class !== ticketClass) {
      return res
        .status(400)
        .json({
          error:
            "La classe del posto non corrisponde alla classe del biglietto",
        });
    }

    // Verifica se il posto è già occupato per questo volo
    let flightSeat = await FlightSeat.findOne({
      flight: flightId,
      seat: seatId,
    });

    if (!flightSeat) {
      // Crea un nuovo record FlightSeat se non esiste
      flightSeat = new FlightSeat({
        flight: flightId,
        seat: seatId,
        isOccupied: false,
      });
    } else if (flightSeat.isOccupied) {
      return res
        .status(409)
        .json({ error: "Il posto è già occupato per questo volo" });
    }

    // Calcola il prezzo base
    const basePrice =
      flight.prices[ticketClass] || flight.route.basePrices[ticketClass];

    // Calcola costi extra
    const extraCosts = {
      additionalBaggage: extras.additionalBaggage
        ? extras.additionalBaggage * 10
        : 0, // €10 per kg
      extraLegroom: extras.extraLegroom ? 25 : 0,
      priorityBoarding: extras.priorityBoarding ? 15 : 0,
      mealService: extras.mealService ? 20 : 0,
    };

    const totalExtraCosts = Object.values(extraCosts).reduce(
      (sum, cost) => sum + cost,
      0
    );
    const totalPrice = basePrice + totalExtraCosts;

    // Crea il biglietto

    // Genera numero biglietto univoco
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substr(2, 5).toUpperCase();
    const ticketNumber = `TK${timestamp}${random}`;

    const ticket = new Ticket({
      ticketNumber,
      passenger: req.user._id, // Assumiamo che l'utente sia autenticato
      flight: flightId,
      seat: seatId,
      class: ticketClass,
      price: basePrice,
      passengerInfo: {
        ...passengerInfo,
        dateOfBirth: new Date(passengerInfo.dateOfBirth), // Assicuriamoci che sia una Date
      },
      extras,
      extraCosts,
      totalPrice,
    });

    await ticket.save();

    // Occupa il posto per questo volo
    flightSeat.occupy(ticket._id);
    await flightSeat.save();

    // Aggiorna i contatori del volo
    flight.occupiedSeats[ticketClass]++;
    flight.availableSeats[ticketClass]--;
    await flight.save();

    // Popola i riferimenti per la risposta
    await ticket.populate([
      {
        path: "flight",
        populate: {
          path: "route",
          populate: ["departureAirport", "arrivalAirport"],
        },
      },
      { path: "seat" },
    ]);

    res.status(201).json({
      message: "Biglietto creato con successo",
      ticket,
    });
  } catch (err) {
    console.error("Error creating ticket:", err);
    res.status(500).json({ error: "Errore nella creazione del biglietto" });
  }
});

// GET - Lista biglietti dell'utente
router.get("/my-tickets", authenticateToken, async (req, res) => {
  try {
    const tickets = await Ticket.find({ passenger: req.user._id })
      .populate([
        {
          path: "flight",
          populate: {
            path: "route",
            populate: ["departureAirport", "arrivalAirport"],
          },
        },
        { path: "seat" },
      ])
      .sort({ purchaseDate: -1 });

    res.json({ tickets });
  } catch (err) {
    console.error("Error fetching tickets:", err);
    res.status(500).json({ error: "Errore nel recupero dei biglietti" });
  }
});

// GET - Dettagli biglietto specifico
router.get("/:ticketId", authenticateToken, async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.ticketId).populate([
      {
        path: "flight",
        populate: {
          path: "route",
          populate: ["departureAirport", "arrivalAirport"],
        },
      },
      { path: "seat" },
    ]);

    if (!ticket) {
      return res.status(404).json({ error: "Biglietto non trovato" });
    }

    // Verifica che l'utente sia il proprietario del biglietto
    if (ticket.passenger.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ error: "Non autorizzato a visualizzare questo biglietto" });
    }

    res.json({ ticket });
  } catch (err) {
    console.error("Error fetching ticket:", err);
    res.status(500).json({ error: "Errore nel recupero del biglietto" });
  }
});

// PUT - Cancella biglietto
router.put("/:ticketId/cancel", authenticateToken, async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.ticketId);

    if (!ticket) {
      return res.status(404).json({ error: "Biglietto non trovato" });
    }

    // Verifica che l'utente sia il proprietario del biglietto
    if (ticket.passenger.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ error: "Non autorizzato a cancellare questo biglietto" });
    }

    // Verifica che il biglietto non sia già stato usato
    if (ticket.status === "used") {
      return res
        .status(400)
        .json({
          error: "Non è possibile cancellare un biglietto già utilizzato",
        });
    }

    // Aggiorna lo stato del biglietto
    ticket.status = "cancelled";
    await ticket.save();

    // Libera il posto
    const flightSeat = await FlightSeat.findOne({
      flight: ticket.flight,
      seat: ticket.seat,
    });

    if (flightSeat) {
      flightSeat.release();
      await flightSeat.save();
    }

    // Aggiorna i contatori del volo
    const flight = await Flight.findById(ticket.flight);
    if (flight) {
      flight.occupiedSeats[ticket.class]--;
      flight.availableSeats[ticket.class]++;
      await flight.save();
    }

    res.json({
      message: "Biglietto cancellato con successo",
      ticket,
    });
  } catch (err) {
    console.error("Error cancelling ticket:", err);
    res.status(500).json({ error: "Errore nella cancellazione del biglietto" });
  }
});

module.exports = router;
