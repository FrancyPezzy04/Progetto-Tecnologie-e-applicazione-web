const User = require("./models/User");
const Airport = require("./models/Airport");
const Aircraft = require("./models/Aircraft");
const Route = require("./models/Route");
const Flight = require("./models/Flight");
const Seat = require("./models/Seat");
const FlightSeat = require("./models/FlightSeat");

async function initDB() {
  try {
    console.log("🚀 Starting database initialization...");

    // 1. Crea admin se non esiste
    const adminExists = await User.findOne({ role: "admin" });
    if (!adminExists) {
      const admin = new User({
        email: "admin@flightapp.com",
        password: "admin123",
        role: "admin",
        firstName: "Admin",
        lastName: "User",
      });
      await admin.save();
      console.log("✅ Admin user created: admin@flightapp.com / admin123");
    } else {
      console.log("ℹ️ Admin user already exists");
    }

    // 2. Crea utente di test se non esiste
    const userCountN = await User.countDocuments({ role: "user" });
    if (userCountN === 0) {
    const testUser = [
      { 
        email: "test@example.com",
        password: "password123",
        role: "user",
        firstName: "Test",
        lastName: "User",
        dateOfBirth: new Date("1990-01-01"),
        passportNumber: "IT123456789",
        nationality: "Italian",
      },
      {
        email: "test1@example.com",
        password: "password123",
        role: "user",
        firstName: "Mario",
        lastName: "Rossi",
        dateOfBirth: new Date("1990-01-01"),
        passportNumber: "IT111111111",
        nationality: "Italian",
      },
      {
        email: "test2@example.com",
        password: "password123",
        role: "user",
        firstName: "Matteo",
        lastName: "Trevisan",
        dateOfBirth: new Date("1992-02-02"),
        passportNumber: "IT222222222",
        nationality: "Italian",
      },
    ];
    for (const userData of testUser) {
      const user = new User(userData);
      await user.save();
      console.log(`✅ Test user created: ${user.email} / ${user.password}`);
    }
    } else {
      console.log("ℹ️ Test users already exist");
    }

    // 3. Crea utente airline di test se non esiste
    const airlineUserExists = await User.findOne({
      email: "airline@example.com",
    });
    if (!airlineUserExists) {
      const airlineUser = new User({
        email: "airline@example.com",
        password: "airline123",
        role: "airline",
        companyName: "Test Airlines",
        firstName: "Airline",
        lastName: "Manager",
      });
      await airlineUser.save();
      console.log("✅ Airline user created: airline@example.com / airline123");
    } else {
      console.log("ℹ️ Airline user already exists");
    }

    // 4. Crea aeroporti se non esistono
    const airports = [
      {
        code: "MXP",
        name: "Malpensa Airport",
        city: "Milano",
        country: "Italy",
        timezone: "Europe/Rome",
      },
      {
        code: "FCO",
        name: "Fiumicino Airport",
        city: "Roma",
        country: "Italy",
        timezone: "Europe/Rome",
      },
      {
        code: "CDG",
        name: "Charles de Gaulle Airport",
        city: "Parigi",
        country: "France",
        timezone: "Europe/Paris",
      },
      {
        code: "BCN",
        name: "Barcelona Airport",
        city: "Barcellona",
        country: "Spain",
        timezone: "Europe/Madrid",
      },
      {
        code: "LHR",
        name: "Heathrow Airport",
        city: "Londra",
        country: "UK",
        timezone: "Europe/London",
      },
      {
        code: "JFK",
        name: "John F. Kennedy Airport",
        city: "New York",
        country: "USA",
        timezone: "America/New_York",
      },
    ];

    for (const airportData of airports) {
      const airportExists = await Airport.findOne({ code: airportData.code });
      if (!airportExists) {
        const airport = new Airport(airportData);
        await airport.save();
      }
    }

    // 5. Crea aerei se non esistono
    const airline = await User.findOne({ role: "airline" });
    if (airline) {
      const aircraftData = [
        {
          registration: "EI-DEM",
          model: "Boeing 737-800",
          manufacturer: "Boeing",
          capacity: { economy: 30, business: 20, firstClass: 15 },
          airline: airline._id,
        },
        {
          registration: "EI-DEN",
          model: "Airbus A320",
          manufacturer: "Airbus",
          capacity: { economy: 35, business: 25, firstClass: 20 },
          airline: airline._id,
        },
        {
          registration: "EI-DEO",
          model: "Boeing 777-300ER",
          manufacturer: "Boeing",
          capacity: { economy: 40, business: 30, firstClass: 25 },
          airline: airline._id,
        },
      ];

      for (const aircraftInfo of aircraftData) {
        const aircraftExists = await Aircraft.findOne({
          registration: aircraftInfo.registration,
        });
        if (!aircraftExists) {
          const aircraft = new Aircraft(aircraftInfo);
          await aircraft.save();

          // Crea posti per questo aereo
          await createSeatsForAircraft(aircraft);
        }
      }
    }

    // 6. Crea rotte se non esistono
    const milanAirport = await Airport.findOne({ code: "MXP" });
    const romeAirport = await Airport.findOne({ code: "FCO" });
    const parisAirport = await Airport.findOne({ code: "CDG" });
    const barcelonaAirport = await Airport.findOne({ code: "BCN" });

    if (
      airline &&
      milanAirport &&
      romeAirport &&
      parisAirport &&
      barcelonaAirport
    ) {
      const routesData = [
        {
          routeNumber: "TA001",
          departureAirport: milanAirport._id,
          arrivalAirport: romeAirport._id,
          airline: airline._id,
          estimatedDuration: 75, // minuti
          basePrices: { economy: 89, business: 250, firstClass: 450 },
        },
        {
          routeNumber: "TA002",
          departureAirport: milanAirport._id,
          arrivalAirport: parisAirport._id,
          airline: airline._id,
          estimatedDuration: 90,
          basePrices: { economy: 129, business: 350, firstClass: 650 },
        },
        {
          routeNumber: "TA003",
          departureAirport: milanAirport._id,
          arrivalAirport: barcelonaAirport._id,
          airline: airline._id,
          estimatedDuration: 85,
          basePrices: { economy: 99, business: 280, firstClass: 520 },
        },
      ];

      for (const routeInfo of routesData) {
        const routeExists = await Route.findOne({
          routeNumber: routeInfo.routeNumber,
        });
        if (!routeExists) {
          const route = new Route(routeInfo);
          await route.save();
        }
      }
    }

    // 7. Crea voli se non esistono
    const routes = await Route.find({ airline: airline._id });
    const aircraft = await Aircraft.find({ airline: airline._id });

    if (routes.length > 0 && aircraft.length > 0) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const flightsData = [
        {
          flightNumber: "TA001",
          route: routes[0]._id,
          aircraft: aircraft[0]._id,
          departureTime: new Date(tomorrow.getTime() + 8 * 60 * 60 * 1000), // 8:00 AM
          arrivalTime: new Date(
            tomorrow.getTime() + 9 * 60 * 60 * 1000 + 15 * 60 * 1000
          ), // 9:15 AM
          prices: { economy: 89, business: 250, firstClass: 450 },
          availableSeats: { economy: 30, business: 20, firstClass: 15 },
        },
        {
          flightNumber: "TA002",
          route: routes[1]._id,
          aircraft: aircraft[1]._id,
          departureTime: new Date(tomorrow.getTime() + 10 * 60 * 60 * 1000), // 10:00 AM
          arrivalTime: new Date(
            tomorrow.getTime() + 11 * 60 * 60 * 1000 + 30 * 60 * 1000
          ), // 11:30 AM
          prices: { economy: 129, business: 350, firstClass: 650 },
          availableSeats: { economy: 35, business: 25, firstClass: 20 },
        },
      ];

      for (const flightInfo of flightsData) {
        const flightExists = await Flight.findOne({
          flightNumber: flightInfo.flightNumber,
          departureTime: flightInfo.departureTime,
        });
        if (!flightExists) {
          const flight = new Flight(flightInfo);
          await flight.save();

          // Crea FlightSeat per tutti i posti dell'aereo
          await createFlightSeatsForFlight(flight);
        }
      }
    }

    // 8. Crea FlightSeat per voli esistenti se non esistono
    const existingFlights = await Flight.find();
    for (const flight of existingFlights) {
      const flightSeatCount = await FlightSeat.countDocuments({
        flight: flight._id,
      });
      if (flightSeatCount === 0) {
        await createFlightSeatsForFlight(flight);
      }
    }

    console.log("🎉 Database initialization completed successfully!");

    // Mostra statistiche finali
    const userCount = await User.countDocuments();
    const airportCount = await Airport.countDocuments();
    const aircraftCount = await Aircraft.countDocuments();
    const routeCount = await Route.countDocuments();
    const flightCount = await Flight.countDocuments();
    const seatCount = await Seat.countDocuments();
    const flightSeatCount = await FlightSeat.countDocuments();

    console.log("📊 Database Statistics:");
    console.log(`  - Users: ${userCount}`);
    console.log(`  - Airports: ${airportCount}`);
    console.log(`  - Aircraft: ${aircraftCount}`);
    console.log(`  - Routes: ${routeCount}`);
    console.log(`  - Flights: ${flightCount}`);
    console.log(`  - Seats: ${seatCount}`);
    console.log(`  - FlightSeats: ${flightSeatCount}`);
  } catch (error) {
    console.error("❌ Error initializing database:", error);
    throw error;
  }
}

// Funzione helper per creare posti per un aereo
async function createSeatsForAircraft(aircraft) {
  const seats = [];
  let seatCounter = 0;

  // Crea posti economy (6 posti per fila: A, B, C, D, E, F)
  if (aircraft.capacity.economy > 0) {
    const economyRows = Math.ceil(aircraft.capacity.economy / 6);
    for (let row = 1; row <= economyRows; row++) {
      for (
        let col = 0;
        col < 6 && seatCounter < aircraft.capacity.economy;
        col++
      ) {
        const seatNumber = `${row}${String.fromCharCode(65 + col)}`; // 1A, 1B, 1C, 1D, 1E, 1F
        const seat = new Seat({
          seatNumber,
          row: row.toString(),
          column: String.fromCharCode(65 + col),
          class: "economy",
          aircraft: aircraft._id,
          features: {
            window: col === 0 || col === 5,
            aisle: col === 2 || col === 3,
            exitRow: false,
            extraLegroom: false,
          },
        });
        seats.push(seat);
        seatCounter++;
      }
    }
  }

  // Crea posti business (4 posti per fila: A, B, C, D)
  if (aircraft.capacity.business > 0) {
    seatCounter = 0;
    const businessRows = Math.ceil(aircraft.capacity.business / 4);
    for (let row = 1; row <= businessRows; row++) {
      for (
        let col = 0;
        col < 4 && seatCounter < aircraft.capacity.business;
        col++
      ) {
        const seatNumber = `B${row}${String.fromCharCode(65 + col)}`; // B1A, B1B, B1C, B1D
        const seat = new Seat({
          seatNumber,
          row: `B${row}`,
          column: String.fromCharCode(65 + col),
          class: "business",
          aircraft: aircraft._id,
          features: {
            window: col === 0 || col === 3,
            aisle: col === 1 || col === 2,
            exitRow: false,
            extraLegroom: true,
          },
        });
        seats.push(seat);
        seatCounter++;
      }
    }
  }

  // Crea posti first class (2 posti per fila: A, B)
  if (aircraft.capacity.firstClass > 0) {
    seatCounter = 0;
    const firstClassRows = Math.ceil(aircraft.capacity.firstClass / 2);
    for (let row = 1; row <= firstClassRows; row++) {
      for (
        let col = 0;
        col < 2 && seatCounter < aircraft.capacity.firstClass;
        col++
      ) {
        const seatNumber = `F${row}${String.fromCharCode(65 + col)}`; // F1A, F1B
        const seat = new Seat({
          seatNumber,
          row: `F${row}`,
          column: String.fromCharCode(65 + col),
          class: "firstClass",
          aircraft: aircraft._id,
          features: {
            window: col === 0,
            aisle: col === 1,
            exitRow: false,
            extraLegroom: true,
          },
        });
        seats.push(seat);
        seatCounter++;
      }
    }
  }

  await Seat.insertMany(seats);
}

// Funzione helper per creare FlightSeat per un volo
async function createFlightSeatsForFlight(flight) {
  const seats = await Seat.find({ aircraft: flight.aircraft });
  const flightSeats = seats.map((seat) => ({
    flight: flight._id,
    seat: seat._id,
    isOccupied: false,
  }));

  await FlightSeat.insertMany(flightSeats);
}

module.exports = initDB;
