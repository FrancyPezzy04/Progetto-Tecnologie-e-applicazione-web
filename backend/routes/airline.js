const express = require("express");
const Route = require("../models/Route");
const Aircraft = require("../models/Aircraft");
const Flight = require("../models/Flight");
const Airport = require("../models/Airport");
const Ticket = require("../models/Ticket");
const { authenticateToken, requireAirline } = require("../middleware/auth");

const router = express.Router();

// ==================== GESTIONE ROTTE ====================

// GET - Lista tutte le rotte della compagnia
router.get("/routes", authenticateToken, requireAirline, async (req, res) => {
  try {
    const routes = await Route.find({ airline: req.user._id })
      .populate("departureAirport", "code name city country")
      .populate("arrivalAirport", "code name city country")
      .sort({ createdAt: -1 });

    res.json({ routes });
  } catch (err) {
    console.error("Error fetching airline routes:", err);
    res.status(500).json({ error: "Errore nel recupero delle rotte" });
  }
});

// POST - Crea nuova rotta
router.post("/routes", authenticateToken, requireAirline, async (req, res) => {
  try {
    const {
      routeNumber,
      departureAirport,
      arrivalAirport,
      estimatedDuration,
      basePrices,
    } = req.body;

    // Validazione input
    if (
      !routeNumber ||
      !departureAirport ||
      !arrivalAirport ||
      !estimatedDuration ||
      !basePrices
    ) {
      return res.status(400).json({ error: "Tutti i campi sono obbligatori" });
    }

    if (departureAirport === arrivalAirport) {
      return res
        .status(400)
        .json({
          error: "Aeroporto di partenza e arrivo non possono essere uguali",
        });
    }

    if (estimatedDuration < 30) {
      return res
        .status(400)
        .json({ error: "La durata deve essere almeno 30 minuti" });
    }

    if (
      basePrices.economy <= 0 ||
      basePrices.business <= 0 ||
      basePrices.firstClass <= 0
    ) {
      return res
        .status(400)
        .json({ error: "Tutti i prezzi devono essere maggiori di 0" });
    }

    // Verifica che gli aeroporti esistano
    const depAirport = await Airport.findById(departureAirport);
    const arrAirport = await Airport.findById(arrivalAirport);

    if (!depAirport || !arrAirport) {
      return res
        .status(400)
        .json({ error: "Uno o entrambi gli aeroporti non esistono" });
    }

    // Verifica che il numero rotta non esista già per questa compagnia
    const existingRoute = await Route.findOne({
      routeNumber,
      airline: req.user._id,
    });

    if (existingRoute) {
      return res
        .status(400)
        .json({ error: "Numero rotta già esistente per la tua compagnia" });
    }

    // Crea la rotta
    const route = new Route({
      routeNumber,
      departureAirport,
      arrivalAirport,
      airline: req.user._id,
      estimatedDuration,
      basePrices,
    });

    await route.save();

    // Popola i dati per la risposta
    await route.populate("departureAirport", "code name city country");
    await route.populate("arrivalAirport", "code name city country");

    res.status(201).json({
      message: "Rotta creata con successo",
      route,
    });
  } catch (err) {
    console.error("Error creating route:", err);
    res.status(500).json({ error: "Errore nella creazione della rotta" });
  }
});

// ==================== GESTIONE AEREI ====================

// GET - Lista tutti gli aerei della compagnia
router.get("/aircraft", authenticateToken, requireAirline, async (req, res) => {
  try {
    const aircraft = await Aircraft.find({ airline: req.user._id }).sort({
      createdAt: -1,
    });

    res.json({ aircraft });
  } catch (err) {
    console.error("Error fetching airline aircraft:", err);
    res.status(500).json({ error: "Errore nel recupero degli aerei" });
  }
});

// POST - Registra nuovo aereo
router.post(
  "/aircraft",
  authenticateToken,
  requireAirline,
  async (req, res) => {
    try {
      const { registration, model, manufacturer, capacity } = req.body;

      // Validazione input
      if (!registration || !model || !manufacturer || !capacity) {
        return res
          .status(400)
          .json({ error: "Tutti i campi sono obbligatori" });
      }

      if (
        capacity.economy < 15 ||
        capacity.economy > 40 ||
        capacity.business < 15 ||
        capacity.business > 40 ||
        capacity.firstClass < 15 ||
        capacity.firstClass > 40
      ) {
        return res
          .status(400)
          .json({
            error: "La capacità di ogni classe deve essere tra 15 e 40 posti",
          });
      }

      // Verifica che la registrazione non esista già
      const existingAircraft = await Aircraft.findOne({
        registration: registration.toUpperCase(),
      });
      if (existingAircraft) {
        return res
          .status(400)
          .json({ error: "Un aereo con questa registrazione esiste già" });
      }

      // Crea l'aereo
      const aircraft = new Aircraft({
        registration: registration.toUpperCase(),
        model,
        manufacturer,
        capacity,
        airline: req.user._id,
      });

      await aircraft.save();

      res.status(201).json({
        message: "Aereo registrato con successo",
        aircraft,
      });
    } catch (err) {
      console.error("Error registering aircraft:", err);
      res.status(500).json({ error: "Errore nella registrazione dell'aereo" });
    }
  }
);

// ==================== GESTIONE VOLI ====================

// GET - Lista tutti i voli della compagnia
router.get("/flights", authenticateToken, requireAirline, async (req, res) => {
  try {
    // Trova tutte le rotte della compagnia
    const companyRoutes = await Route.find({ airline: req.user._id });
    const routeIds = companyRoutes.map((route) => route._id);

    const flights = await Flight.find({ route: { $in: routeIds } })
      .populate({
        path: "route",
        populate: [
          { path: "departureAirport", select: "code name city country" },
          { path: "arrivalAirport", select: "code name city country" },
        ],
      })
      .populate("aircraft", "registration model manufacturer capacity")
      .sort({ departureTime: -1 });

    res.json({ flights });
  } catch (err) {
    console.error("Error fetching airline flights:", err);
    res.status(500).json({ error: "Errore nel recupero dei voli" });
  }
});

// POST - Crea nuovo volo
router.post("/flights", authenticateToken, requireAirline, async (req, res) => {
  try {
    const {
      flightNumber,
      route,
      aircraft,
      departureTime,
      arrivalTime,
      priceMultipliers,
    } = req.body;

    // Validazione input
    if (
      !flightNumber ||
      !route ||
      !aircraft ||
      !departureTime ||
      !arrivalTime
    ) {
      return res.status(400).json({ error: "Tutti i campi sono obbligatori" });
    }

    const departure = new Date(departureTime);
    const arrival = new Date(arrivalTime);

    if (arrival <= departure) {
      return res
        .status(400)
        .json({
          error:
            "L'orario di arrivo deve essere successivo a quello di partenza",
        });
    }

    if (departure < new Date()) {
      return res
        .status(400)
        .json({ error: "L'orario di partenza non può essere nel passato" });
    }

    // Verifica che la rotta appartenga alla compagnia
    const routeDoc = await Route.findOne({ _id: route, airline: req.user._id });
    if (!routeDoc) {
      return res
        .status(400)
        .json({ error: "Rotta non trovata o non autorizzata" });
    }

    // Verifica che l'aereo appartenga alla compagnia
    const aircraftDoc = await Aircraft.findOne({
      _id: aircraft,
      airline: req.user._id,
    });
    if (!aircraftDoc) {
      return res
        .status(400)
        .json({ error: "Aereo non trovato o non autorizzato" });
    }

    // Verifica che l'aereo non sia già in uso in quel momento
    const conflictingFlight = await Flight.findOne({
      aircraft: aircraft,
      $or: [
        {
          departureTime: { $lte: departure },
          arrivalTime: { $gte: departure },
        },
        {
          departureTime: { $lte: arrival },
          arrivalTime: { $gte: arrival },
        },
        {
          departureTime: { $gte: departure },
          arrivalTime: { $lte: arrival },
        },
      ],
    });

    if (conflictingFlight) {
      return res
        .status(400)
        .json({ error: "L'aereo è già impegnato in quel periodo" });
    }

    // Calcola i prezzi basati sui moltiplicatori
    const multipliers = priceMultipliers || {
      economy: 1.0,
      business: 1.0,
      firstClass: 1.0,
    };
    const prices = {
      economy:
        Math.round(routeDoc.basePrices.economy * multipliers.economy * 100) /
        100,
      business:
        Math.round(routeDoc.basePrices.business * multipliers.business * 100) /
        100,
      firstClass:
        Math.round(
          routeDoc.basePrices.firstClass * multipliers.firstClass * 100
        ) / 100,
    };

    // Crea il volo
    const flight = new Flight({
      flightNumber,
      route,
      aircraft,
      departureTime: departure,
      arrivalTime: arrival,
      availableSeats: {
        economy: aircraftDoc.capacity.economy,
        business: aircraftDoc.capacity.business,
        firstClass: aircraftDoc.capacity.firstClass,
      },
      prices,
      occupiedSeats: {
        economy: 0,
        business: 0,
        firstClass: 0,
      },
    });

    await flight.save();

    // Popola i dati per la risposta
    await flight.populate({
      path: "route",
      populate: [
        { path: "departureAirport", select: "code name city country" },
        { path: "arrivalAirport", select: "code name city country" },
      ],
    });
    await flight.populate(
      "aircraft",
      "registration model manufacturer capacity"
    );

    res.status(201).json({
      message: "Volo creato con successo",
      flight,
    });
  } catch (err) {
    console.error("Error creating flight:", err);
    res.status(500).json({ error: "Errore nella creazione del volo" });
  }
});

// ==================== STATISTICHE ====================

// GET - Statistiche della compagnia aerea
router.get(
  "/statistics",
  authenticateToken,
  requireAirline,
  async (req, res) => {
    try {
      // Trova tutte le rotte della compagnia
      const companyRoutes = await Route.find({ airline: req.user._id });
      const routeIds = companyRoutes.map((route) => route._id);

      if (routeIds.length === 0) {
        return res.json({
          totalPassengers: 0,
          totalRevenue: 0,
          totalFlights: 0,
          topRoutes: [],
          monthlyStats: [],
          flightStatusBreakdown: {
            active: 0,
            completed: 0,
            cancelled: 0,
          },
        });
      }

      // Trova tutti i voli per queste rotte
      const flights = await Flight.find({ route: { $in: routeIds } });
      const flightIds = flights.map((flight) => flight._id);

      // Aggregazione per statistiche dei biglietti
      const ticketStats = await Ticket.aggregate([
        {
          $match: {
            flight: { $in: flightIds },
            status: { $in: ["confirmed", "used"] }, // Solo biglietti validi
          },
        },
        {
          $lookup: {
            from: "flights",
            localField: "flight",
            foreignField: "_id",
            as: "flightInfo",
          },
        },
        {
          $unwind: "$flightInfo",
        },
        {
          $lookup: {
            from: "routes",
            localField: "flightInfo.route",
            foreignField: "_id",
            as: "routeInfo",
          },
        },
        {
          $unwind: "$routeInfo",
        },
        {
          $lookup: {
            from: "airports",
            localField: "routeInfo.departureAirport",
            foreignField: "_id",
            as: "depAirport",
          },
        },
        {
          $lookup: {
            from: "airports",
            localField: "routeInfo.arrivalAirport",
            foreignField: "_id",
            as: "arrAirport",
          },
        },
        {
          $unwind: "$depAirport",
        },
        {
          $unwind: "$arrAirport",
        },
        {
          $group: {
            _id: null,
            totalPassengers: { $sum: 1 },
            totalRevenue: { $sum: "$totalPrice" },
            routeStats: {
              $push: {
                routeId: "$routeInfo._id",
                routeNumber: "$routeInfo.routeNumber",
                departure: "$depAirport.code",
                arrival: "$arrAirport.code",
                depCity: "$depAirport.city",
                arrCity: "$arrAirport.city",
                revenue: "$totalPrice",
              },
            },
          },
        },
      ]);

      // Aggregazione per rotte più richieste
      const topRoutesStats = await Ticket.aggregate([
        {
          $match: {
            flight: { $in: flightIds },
            status: { $in: ["confirmed", "used"] },
          },
        },
        {
          $lookup: {
            from: "flights",
            localField: "flight",
            foreignField: "_id",
            as: "flightInfo",
          },
        },
        {
          $unwind: "$flightInfo",
        },
        {
          $lookup: {
            from: "routes",
            localField: "flightInfo.route",
            foreignField: "_id",
            as: "routeInfo",
          },
        },
        {
          $unwind: "$routeInfo",
        },
        {
          $lookup: {
            from: "airports",
            localField: "routeInfo.departureAirport",
            foreignField: "_id",
            as: "depAirport",
          },
        },
        {
          $lookup: {
            from: "airports",
            localField: "routeInfo.arrivalAirport",
            foreignField: "_id",
            as: "arrAirport",
          },
        },
        {
          $unwind: "$depAirport",
        },
        {
          $unwind: "$arrAirport",
        },
        {
          $group: {
            _id: "$routeInfo._id",
            routeNumber: { $first: "$routeInfo.routeNumber" },
            departure: { $first: "$depAirport.code" },
            arrival: { $first: "$arrAirport.code" },
            depCity: { $first: "$depAirport.city" },
            arrCity: { $first: "$arrAirport.city" },
            passengerCount: { $sum: 1 },
            totalRevenue: { $sum: "$totalPrice" },
          },
        },
        {
          $sort: { passengerCount: -1 },
        },
        {
          $limit: 5,
        },
      ]);

      // Statistiche mensili (ultimi 6 mesi)
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const monthlyStats = await Ticket.aggregate([
        {
          $match: {
            flight: { $in: flightIds },
            status: { $in: ["confirmed", "used"] },
            purchaseDate: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$purchaseDate" },
              month: { $month: "$purchaseDate" },
            },
            passengers: { $sum: 1 },
            revenue: { $sum: "$totalPrice" },
          },
        },
        {
          $sort: { "_id.year": 1, "_id.month": 1 },
        },
      ]);

      // Statistiche stato voli
      const now = new Date();
      const flightStatusBreakdown = {
        active: 0,
        completed: 0,
        cancelled: 0,
      };

      flights.forEach((flight) => {
        if (flight.status === "cancelled") {
          flightStatusBreakdown.cancelled++;
        } else if (new Date(flight.arrivalTime) < now) {
          flightStatusBreakdown.completed++;
        } else {
          flightStatusBreakdown.active++;
        }
      });

      // Prepara la risposta
      const stats = ticketStats[0] || { totalPassengers: 0, totalRevenue: 0 };

      const response = {
        totalPassengers: stats.totalPassengers || 0,
        totalRevenue: Math.round((stats.totalRevenue || 0) * 100) / 100,
        totalFlights: flights.length,
        topRoutes: topRoutesStats,
        monthlyStats: monthlyStats.map((stat) => ({
          month: `${stat._id.year}-${String(stat._id.month).padStart(2, "0")}`,
          passengers: stat.passengers,
          revenue: Math.round(stat.revenue * 100) / 100,
        })),
        flightStatusBreakdown,
      };

      res.json(response);
    } catch (err) {
      console.error("Error fetching airline statistics:", err);
      res.status(500).json({ error: "Errore nel recupero delle statistiche" });
    }
  }
);

// ==================== ELIMINAZIONI A CASCATA ====================

// DELETE - Elimina rotta (e tutti i voli + biglietti associati)
router.delete(
  "/routes/:id",
  authenticateToken,
  requireAirline,
  async (req, res) => {
    try {
      const routeId = req.params.id;

      // Verifica che la rotta esista e appartenga alla compagnia
      const route = await Route.findOne({ _id: routeId, airline: req.user._id })
        .populate("departureAirport", "code name city")
        .populate("arrivalAirport", "code name city");

      if (!route) {
        return res
          .status(404)
          .json({
            error: "Rotta non trovata o non appartiene alla tua compagnia",
          });
      }

      // Trova tutti i voli associati a questa rotta
      const flights = await Flight.find({ route: routeId });
      const flightIds = flights.map((f) => f._id);

      // Trova tutti i biglietti associati ai voli di questa rotta
      const tickets = await Ticket.find({ flight: { $in: flightIds } });

      // Statistiche per la risposta
      const stats = {
        route: route.routeNumber,
        routePath: `${route.departureAirport.code} → ${route.arrivalAirport.code}`,
        flightsDeleted: flights.length,
        ticketsDeleted: tickets.length,
        affectedPassengers: tickets.length,
      };

      // Eliminazione a cascata
      // 1. Elimina tutti i biglietti
      await Ticket.deleteMany({ flight: { $in: flightIds } });

      // 2. Elimina tutti i voli
      await Flight.deleteMany({ route: routeId });

      // 3. Elimina la rotta
      await Route.findByIdAndDelete(routeId);

      res.json({
        message: "Rotta eliminata con successo",
        deletionStats: stats,
      });
    } catch (err) {
      console.error("Error deleting route:", err);
      res.status(500).json({ error: "Errore nell'eliminazione della rotta" });
    }
  }
);

// DELETE - Elimina aereo (e tutti i voli + biglietti che lo usano)
router.delete(
  "/aircraft/:id",
  authenticateToken,
  requireAirline,
  async (req, res) => {
    try {
      const aircraftId = req.params.id;

      // Verifica che l'aereo esista e appartenga alla compagnia
      const aircraft = await Aircraft.findOne({
        _id: aircraftId,
        airline: req.user._id,
      });

      if (!aircraft) {
        return res
          .status(404)
          .json({
            error: "Aereo non trovato o non appartiene alla tua compagnia",
          });
      }

      // Trova tutti i voli che usano questo aereo
      const flights = await Flight.find({ aircraft: aircraftId }).populate({
        path: "route",
        populate: [
          { path: "departureAirport", select: "code name" },
          { path: "arrivalAirport", select: "code name" },
        ],
      });

      const flightIds = flights.map((f) => f._id);

      // Trova tutti i biglietti associati ai voli di questo aereo
      const tickets = await Ticket.find({ flight: { $in: flightIds } });

      // Statistiche per la risposta
      const affectedRoutes = [
        ...new Set(
          flights.map(
            (f) =>
              f.route?.departureAirport?.code +
              " → " +
              f.route?.arrivalAirport?.code
          )
        ),
      ];

      const stats = {
        aircraft: `${aircraft.registration} (${aircraft.model})`,
        flightsDeleted: flights.length,
        ticketsDeleted: tickets.length,
        affectedPassengers: tickets.length,
        affectedRoutes: affectedRoutes,
      };

      // Eliminazione a cascata
      // 1. Elimina tutti i biglietti
      await Ticket.deleteMany({ flight: { $in: flightIds } });

      // 2. Elimina tutti i voli
      await Flight.deleteMany({ aircraft: aircraftId });

      // 3. Elimina l'aereo
      await Aircraft.findByIdAndDelete(aircraftId);

      res.json({
        message: "Aereo eliminato con successo",
        deletionStats: stats,
      });
    } catch (err) {
      console.error("Error deleting aircraft:", err);
      res.status(500).json({ error: "Errore nell'eliminazione dell'aereo" });
    }
  }
);

// DELETE - Elimina volo (e tutti i biglietti associati)
router.delete(
  "/flights/:id",
  authenticateToken,
  requireAirline,
  async (req, res) => {
    try {
      const flightId = req.params.id;

      // Trova il volo e verifica che appartenga alla compagnia
      const flight = await Flight.findById(flightId)
        .populate({
          path: "route",
          populate: [
            { path: "departureAirport", select: "code name" },
            { path: "arrivalAirport", select: "code name" },
          ],
        })
        .populate("aircraft", "registration model");

      if (!flight) {
        return res.status(404).json({ error: "Volo non trovato" });
      }

      // Verifica che la rotta del volo appartenga alla compagnia
      const route = await Route.findOne({
        _id: flight.route._id,
        airline: req.user._id,
      });
      if (!route) {
        return res
          .status(403)
          .json({ error: "Questo volo non appartiene alla tua compagnia" });
      }

      // Trova tutti i biglietti associati a questo volo
      const tickets = await Ticket.find({ flight: flightId });

      // Statistiche per la risposta
      const stats = {
        flight: flight.flightNumber,
        route: `${flight.route.departureAirport.code} → ${flight.route.arrivalAirport.code}`,
        aircraft: `${flight.aircraft.registration} (${flight.aircraft.model})`,
        departureTime: flight.departureTime,
        ticketsDeleted: tickets.length,
        affectedPassengers: tickets.length,
      };

      // Eliminazione
      // 1. Elimina tutti i biglietti
      await Ticket.deleteMany({ flight: flightId });

      // 2. Elimina il volo
      await Flight.findByIdAndDelete(flightId);

      res.json({
        message: "Volo eliminato con successo",
        deletionStats: stats,
      });
    } catch (err) {
      console.error("Error deleting flight:", err);
      res.status(500).json({ error: "Errore nell'eliminazione del volo" });
    }
  }
);

module.exports = router;
