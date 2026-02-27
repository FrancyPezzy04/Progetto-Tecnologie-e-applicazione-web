const express = require("express");
const router = express.Router();
const Flight = require("../models/Flight");
const Route = require("../models/Route");
const Airport = require("../models/Airport");
const Aircraft = require("../models/Aircraft");
const Seat = require("../models/Seat");

// GET - Lista tutti gli aeroporti (per dropdown)
router.get("/airports", async (req, res) => {
  try {
    const airports = await Airport.find(
      {},
      { code: 1, name: 1, city: 1, country: 1 }
    ).sort({ city: 1, code: 1 });

    res.json(airports);
  } catch (err) {
    console.error("Error fetching airports:", err);
    res.status(500).json({ error: "Errore nel recupero degli aeroporti" });
  }
});

// GET - Ricerca voli (diretto e con scalo)
router.get("/search", async (req, res) => {
  try {
    const {
      departureAirport,
      arrivalAirport,
      departureDate,
      passengers = 1,
      class: ticketClass = "economy",
      sortBy = "duration", // duration, price, stops
    } = req.query;

    // Validazione input
    if (!departureAirport || !arrivalAirport || !departureDate) {
      return res.status(400).json({
        error: "Aeroporto di partenza, arrivo e data sono obbligatori",
      });
    }

    // Trova gli aeroporti
    const depAirport = await Airport.findOne({ code: departureAirport });
    const arrAirport = await Airport.findOne({ code: arrivalAirport });

    if (!depAirport || !arrAirport) {
      return res.status(404).json({ error: "Aeroporto non trovato" });
    }

    // Crea la data di inizio e fine per la ricerca
    const searchDate = new Date(departureDate);
    const startOfDay = new Date(searchDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(searchDate);
    endOfDay.setHours(23, 59, 59, 999);

    let allFlightOptions = [];

    // 1. VOLI DIRETTI
    const directFlights = await findDirectFlights(
      depAirport._id,
      arrAirport._id,
      startOfDay,
      endOfDay,
      parseInt(passengers),
      ticketClass
    );
    allFlightOptions.push(...directFlights);

    // 2. VOLI CON SCALO (massimo 1 scalo)
    const connectingFlights = await findConnectingFlights(
      depAirport._id,
      arrAirport._id,
      startOfDay,
      endOfDay,
      parseInt(passengers),
      ticketClass
    );
    allFlightOptions.push(...connectingFlights);

    // 3. ORDINAMENTO
    allFlightOptions = sortFlightOptions(allFlightOptions, sortBy);

    res.json({
      flights: allFlightOptions,
      searchCriteria: {
        departureAirport: depAirport.code,
        arrivalAirport: arrAirport.code,
        departureDate: departureDate,
        passengers: parseInt(passengers),
        class: ticketClass,
        sortBy: sortBy,
      },
    });
  } catch (err) {
    console.error("Error searching flights:", err);
    res.status(500).json({ error: "Errore nella ricerca voli" });
  }
});

// Funzione helper per trovare voli diretti
async function findDirectFlights(
  depAirportId,
  arrAirportId,
  startOfDay,
  endOfDay,
  passengers,
  ticketClass
) {
  // Trova le rotte dirette
  const directRoutes = await Route.find({
    departureAirport: depAirportId,
    arrivalAirport: arrAirportId,
    isActive: true,
  }).populate("airline", "companyName companyCode");

  if (directRoutes.length === 0) {
    return [];
  }

  const routeIds = directRoutes.map((route) => route._id);

  // Trova i voli per queste rotte nella data specificata
  const flights = await Flight.find({
    route: { $in: routeIds },
    departureTime: { $gte: startOfDay, $lte: endOfDay },
    status: { $in: ["scheduled", "boarding"] },
  })
    .populate({
      path: "route",
      populate: [
        { path: "departureAirport", select: "code name city" },
        { path: "arrivalAirport", select: "code name city" },
        { path: "airline", select: "companyName companyCode" },
      ],
    })
    .populate("aircraft", "registration model capacity")
    .sort({ departureTime: 1 });

  // Filtra i voli con posti disponibili
  const availableFlights = flights.filter((flight) => {
    const availableSeats = flight.availableSeats[ticketClass] || 0;
    return availableSeats >= passengers;
  });

  // Formatta i risultati come voli diretti
  return availableFlights.map((flight) => {
    const route = flight.route;
    const aircraft = flight.aircraft;

    return {
      id: flight._id,
      type: "direct",
      stops: 0,
      totalDuration: route.estimatedDuration,
      totalPrice: flight.prices[ticketClass],
      segments: [
        {
          id: flight._id,
          flightNumber: flight.flightNumber,
          airline: {
            name: route.airline.companyName,
            code: route.airline.companyCode,
          },
          departure: {
            airport: route.departureAirport.code,
            city: route.departureAirport.city,
            time: flight.departureTime,
            terminal: "T1",
          },
          arrival: {
            airport: route.arrivalAirport.code,
            city: route.arrivalAirport.city,
            time: flight.arrivalTime,
            terminal: "T1",
          },
          duration: route.estimatedDuration,
          aircraft: {
            registration: aircraft.registration,
            model: aircraft.model,
          },
          prices: flight.prices,
          availableSeats: flight.availableSeats,
          status: flight.status,
        },
      ],
    };
  });
}

// Funzione helper per trovare voli con scalo
async function findConnectingFlights(
  depAirportId,
  arrAirportId,
  startOfDay,
  endOfDay,
  passengers,
  ticketClass
) {
  // Trova tutti gli aeroporti che potrebbero fungere da scalo
  const allAirports = await Airport.find({
    _id: { $nin: [depAirportId, arrAirportId] },
  });

  let connectingFlights = [];

  // Per ogni possibile aeroporto di scalo
  for (const stopoverAirport of allAirports) {
    // Trova voli dal primo aeroporto allo scalo
    const firstLegRoutes = await Route.find({
      departureAirport: depAirportId,
      arrivalAirport: stopoverAirport._id,
      isActive: true,
    });

    // Trova voli dallo scalo all'aeroporto finale
    const secondLegRoutes = await Route.find({
      departureAirport: stopoverAirport._id,
      arrivalAirport: arrAirportId,
      isActive: true,
    });

    if (firstLegRoutes.length === 0 || secondLegRoutes.length === 0) {
      continue;
    }

    // Trova voli per il primo tratto
    const firstLegFlights = await Flight.find({
      route: { $in: firstLegRoutes.map((r) => r._id) },
      departureTime: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ["scheduled", "boarding"] },
    })
      .populate({
        path: "route",
        populate: [
          { path: "departureAirport", select: "code name city" },
          { path: "arrivalAirport", select: "code name city" },
          { path: "airline", select: "companyName companyCode" },
        ],
      })
      .populate("aircraft", "registration model capacity");

    // Trova voli per il secondo tratto
    const secondLegFlights = await Flight.find({
      route: { $in: secondLegRoutes.map((r) => r._id) },
      departureTime: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ["scheduled", "boarding"] },
    })
      .populate({
        path: "route",
        populate: [
          { path: "departureAirport", select: "code name city" },
          { path: "arrivalAirport", select: "code name city" },
          { path: "airline", select: "companyName companyCode" },
        ],
      })
      .populate("aircraft", "registration model capacity");

    // Combina i voli verificando i tempi di trasferimento
    for (const firstFlight of firstLegFlights) {
      // Verifica disponibilità posti primo volo
      if (firstFlight.availableSeats[ticketClass] < passengers) continue;

      for (const secondFlight of secondLegFlights) {
        // Verifica disponibilità posti secondo volo
        if (secondFlight.availableSeats[ticketClass] < passengers) continue;

        // Verifica tempo di trasferimento minimo (2 ore)
        const transferTime =
          (new Date(secondFlight.departureTime) -
            new Date(firstFlight.arrivalTime)) /
          (1000 * 60); // minuti

        if (transferTime >= 120 && transferTime <= 1440) {
          // Minimo 2 ore, massimo 24 ore
          const totalDuration =
            firstFlight.route.estimatedDuration +
            secondFlight.route.estimatedDuration +
            transferTime;
          const totalPrice =
            firstFlight.prices[ticketClass] + secondFlight.prices[ticketClass];

          connectingFlights.push({
            id: `${firstFlight._id}-${secondFlight._id}`,
            type: "connecting",
            stops: 1,
            totalDuration: Math.round(totalDuration),
            totalPrice: totalPrice,
            transferTime: Math.round(transferTime),
            segments: [
              {
                id: firstFlight._id,
                flightNumber: firstFlight.flightNumber,
                airline: {
                  name: firstFlight.route.airline.companyName,
                  code: firstFlight.route.airline.companyCode,
                },
                departure: {
                  airport: firstFlight.route.departureAirport.code,
                  city: firstFlight.route.departureAirport.city,
                  time: firstFlight.departureTime,
                  terminal: "T1",
                },
                arrival: {
                  airport: firstFlight.route.arrivalAirport.code,
                  city: firstFlight.route.arrivalAirport.city,
                  time: firstFlight.arrivalTime,
                  terminal: "T1",
                },
                duration: firstFlight.route.estimatedDuration,
                aircraft: {
                  registration: firstFlight.aircraft.registration,
                  model: firstFlight.aircraft.model,
                },
                prices: firstFlight.prices,
                availableSeats: firstFlight.availableSeats,
                status: firstFlight.status,
              },
              {
                id: secondFlight._id,
                flightNumber: secondFlight.flightNumber,
                airline: {
                  name: secondFlight.route.airline.companyName,
                  code: secondFlight.route.airline.companyCode,
                },
                departure: {
                  airport: secondFlight.route.departureAirport.code,
                  city: secondFlight.route.departureAirport.city,
                  time: secondFlight.departureTime,
                  terminal: "T1",
                },
                arrival: {
                  airport: secondFlight.route.arrivalAirport.code,
                  city: secondFlight.route.arrivalAirport.city,
                  time: secondFlight.arrivalTime,
                  terminal: "T1",
                },
                duration: secondFlight.route.estimatedDuration,
                aircraft: {
                  registration: secondFlight.aircraft.registration,
                  model: secondFlight.aircraft.model,
                },
                prices: secondFlight.prices,
                availableSeats: secondFlight.availableSeats,
                status: secondFlight.status,
              },
            ],
          });
        }
      }
    }
  }

  return connectingFlights;
}

// Funzione helper per ordinare le opzioni di volo
function sortFlightOptions(flightOptions, sortBy) {
  switch (sortBy) {
    case "price":
      return flightOptions.sort((a, b) => a.totalPrice - b.totalPrice);
    case "duration":
      return flightOptions.sort((a, b) => a.totalDuration - b.totalDuration);
    case "stops":
      return flightOptions.sort((a, b) => {
        if (a.stops !== b.stops) {
          return a.stops - b.stops; // Prima i voli diretti
        }
        return a.totalDuration - b.totalDuration; // Poi per durata
      });
    default:
      return flightOptions.sort((a, b) => a.totalDuration - b.totalDuration);
  }
}

// GET - Dettagli volo specifico
router.get("/:flightId", async (req, res) => {
  try {
    const flight = await Flight.findById(req.params.flightId)
      .populate({
        path: "route",
        populate: [
          { path: "departureAirport", select: "code name city country" },
          { path: "arrivalAirport", select: "code name city country" },
          { path: "airline", select: "companyName companyCode" },
        ],
      })
      .populate("aircraft", "registration model capacity manufacturer");

    if (!flight) {
      return res.status(404).json({ error: "Volo non trovato" });
    }

    // Format the response to match the frontend expectations
    const formattedFlight = {
      id: flight._id,
      flightNumber: flight.flightNumber,
      airline: {
        name: flight.route.airline ? flight.route.airline.companyName : "N/A",
        code: flight.route.airline ? flight.route.airline.companyCode : "N/A",
      },
      departure: {
        airport: flight.route.departureAirport.code,
        city: flight.route.departureAirport.city,
        time: flight.departureTime,
        terminal: "T1", // Placeholder
      },
      arrival: {
        airport: flight.route.arrivalAirport.code,
        city: flight.route.arrivalAirport.city,
        time: flight.arrivalTime,
        terminal: "T1", // Placeholder
      },
      duration: flight.route.estimatedDuration,
      aircraft: {
        registration: flight.aircraft.registration,
        model: flight.aircraft.model,
      },
      prices: {
        economy: flight.prices.economy,
        business: flight.prices.business,
        firstClass: flight.prices.firstClass,
      },
      availableSeats: flight.availableSeats,
      status: flight.status,
    };

    res.json({ flight: formattedFlight });
  } catch (err) {
    console.error("Error fetching flight details:", err);
    res.status(500).json({ error: "Errore nel recupero dettagli volo" });
  }
});

// GET - Posti disponibili per un volo specifico
router.get("/:flightId/seats", async (req, res) => {
  try {
    const { class: seatClass = "economy" } = req.query;

    const flight = await Flight.findById(req.params.flightId).populate(
      "aircraft",
      "capacity"
    );

    if (!flight) {
      return res.status(404).json({ error: "Volo non trovato" });
    }

    // Trova tutti i posti dell'aereo per la classe richiesta
    const seats = await Seat.find({
      aircraft: flight.aircraft._id,
      class: seatClass,
    }).sort({ seatNumber: 1 });

    // Trova i posti occupati per questo volo
    const FlightSeat = require("../models/FlightSeat");
    const occupiedSeats = await FlightSeat.find({
      flight: req.params.flightId,
      isOccupied: true,
    }).populate("seat");

    const occupiedSeatIds = occupiedSeats.map((fs) => fs.seat._id.toString());

    // Marca i posti come disponibili o occupati
    const seatsWithAvailability = seats.map((seat) => ({
      ...seat.toObject(),
      isAvailable: !occupiedSeatIds.includes(seat._id.toString()),
    }));

    res.json({
      flight: {
        id: flight._id,
        flightNumber: flight.flightNumber,
        departureTime: flight.departureTime,
        arrivalTime: flight.arrivalTime,
      },
      seats: seatsWithAvailability,
      totalSeats: seats.length,
      availableSeats: seatsWithAvailability.filter((s) => s.isAvailable).length,
      occupiedSeats: occupiedSeatIds.length,
    });
  } catch (err) {
    console.error("Error fetching flight seats:", err);
    res.status(500).json({ error: "Errore nel recupero dei posti del volo" });
  }
});

module.exports = router;
