import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Airport {
  _id: string;
  code: string;
  name: string;
  city: string;
  country: string;
}

export interface UserRegistration {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  dateOfBirth: string;
  passportNumber: string;
  nationality: string;
}

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  companyName?: string;
  companyCode?: string;
  dateOfBirth?: string;
  passportNumber?: string;
  nationality?: string;
  isTempPassword?: boolean;
  createdAt: string;
}

export interface InviteAirlineRequest {
  email: string;
  companyName: string;
  companyCode: string;
}

export interface FlightSearchParams {
  departureAirport: string;
  arrivalAirport: string;
  departureDate: string;
  passengers?: number;
  class?: string;
  sortBy?: string;
}

export interface FlightSegment {
  id?: string;
  flightNumber: string;
  airline: {
    name: string;
    code: string;
  };
  departure: {
    airport: string;
    city: string;
    time: string;
    terminal: string;
  };
  arrival: {
    airport: string;
    city: string;
    time: string;
    terminal: string;
  };
  duration: number;
  aircraft: {
    registration: string;
    model: string;
  };
  prices: {
    economy: number;
    business: number;
    firstClass: number;
  };
  availableSeats: {
    economy: number;
    business: number;
    firstClass: number;
  };
  status: string;
}

export interface FlightOption {
  id: string;
  type: 'direct' | 'connecting';
  stops: number;
  totalDuration: number;
  totalPrice: number;
  transferTime?: number;
  segments: FlightSegment[];
}

// Manteniamo l'interfaccia Flight per compatibilità con il codice esistente
export interface Flight extends FlightSegment {
  // Aggiungiamo l'id per compatibilità
  id?: string;
  // Aggiungiamo le proprietà per i voli diretti
  type?: 'direct' | 'connecting';
  stops?: number;
  totalDuration?: number;
  totalPrice?: number;
}

export interface FlightSearchResult {
  flights: FlightOption[];
  searchCriteria: FlightSearchParams;
  message?: string;
}

export interface Seat {
  _id: string;
  seatNumber: string;
  row: string;
  column: string;
  class: string;
  aircraft: string;
  isAvailable: boolean;
  features: {
    window: boolean;
    aisle: boolean;
    exitRow: boolean;
    extraLegroom: boolean;
  };
}

export interface FlightSeatsResponse {
  flight: {
    id: string;
    flightNumber: string;
    departureTime: string;
    arrivalTime: string;
  };
  seats: Seat[];
  totalSeats: number;
  availableSeats: number;
  occupiedSeats: number;
}

export interface BookingRequest {
  flightId: string;
  seatId: string;
  class: string;
  passengerInfo: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    passportNumber: string;
    nationality: string;
  };
  extras: {
    additionalBaggage?: number;
    extraLegroom?: boolean;
    priorityBoarding?: boolean;
    mealService?: boolean;
  };
}

export interface Ticket {
  _id: string;
  ticketNumber: string;
  passenger: string;
  flight: {
    _id: string;
    flightNumber: string;
    departureTime: string;
    arrivalTime: string;
    status: string;
    route: {
      _id: string;
      departureAirport: {
        _id: string;
        code: string;
        name: string;
        city: string;
        country: string;
      };
      arrivalAirport: {
        _id: string;
        code: string;
        name: string;
        city: string;
        country: string;
      };
      airline?: {
        _id: string;
        companyName: string;
        companyCode: string;
      };
    };
    aircraft: {
      _id: string;
      registration: string;
      model: string;
    };
  };
  seat: Seat;
  class: string;
  price: number;
  passengerInfo: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    passportNumber: string;
    nationality: string;
  };
  extras: {
    additionalBaggage: number;
    extraLegroom: boolean;
    priorityBoarding: boolean;
    mealService: boolean;
  };
  extraCosts: {
    additionalBaggage: number;
    extraLegroom: number;
    priorityBoarding: number;
    mealService: number;
  };
  totalPrice: number;
  status: string;
  purchaseDate: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  // Metodo per ottenere l'header di autenticazione
  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }

  // Registrazione utente completo
  register(userData: UserRegistration): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/register`, userData);
  }

  // Login
  login(email: string, password: string): Observable<{ 
    token: string; 
    role: string; 
    isTempPassword?: boolean;
    user?: User;
  }> {
    return this.http.post<{ 
      token: string; 
      role: string; 
      isTempPassword?: boolean;
      user?: User;
    }>(
      `${this.baseUrl}/auth/login`, 
      { email, password }
    );
  }

  // Admin: Lista tutti gli utenti
  getUsers(): Observable<{ users: User[] }> {
    return this.http.get<{ users: User[] }>(`${this.baseUrl}/admin/users`, {
      headers: this.getAuthHeaders()
    });
  }

  // Admin: Elimina utente
  deleteUser(userId: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/admin/users/${userId}`, {
      headers: this.getAuthHeaders()
    });
  }

  // Admin: Invita compagnia aerea
  inviteAirline(inviteData: InviteAirlineRequest): Observable<{ tempPassword: string }> {
    return this.http.post<{ tempPassword: string }>(`${this.baseUrl}/admin/invite-airline`, inviteData, {
      headers: this.getAuthHeaders()
    });
  }

  // Airline: Gestione rotte
  getAirlineRoutes(): Observable<{ routes: any[] }> {
    return this.http.get<{ routes: any[] }>(`${this.baseUrl}/airline/routes`, {
      headers: this.getAuthHeaders()
    });
  }

  createRoute(routeData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/airline/routes`, routeData, {
      headers: this.getAuthHeaders()
    });
  }

  // Airline: Gestione aerei
  getAirlineAircraft(): Observable<{ aircraft: any[] }> {
    return this.http.get<{ aircraft: any[] }>(`${this.baseUrl}/airline/aircraft`, {
      headers: this.getAuthHeaders()
    });
  }

  createAircraft(aircraftData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/airline/aircraft`, aircraftData, {
      headers: this.getAuthHeaders()
    });
  }

  // Airline: Gestione voli
  getAirlineFlights(): Observable<{ flights: any[] }> {
    return this.http.get<{ flights: any[] }>(`${this.baseUrl}/airline/flights`, {
      headers: this.getAuthHeaders()
    });
  }

  createFlight(flightData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/airline/flights`, flightData, {
      headers: this.getAuthHeaders()
    });
  }

  // Delete Methods with Cascade Logic
  deleteRoute(routeId: string): Observable<{ message: string; deletionStats: any }> {
    return this.http.delete<{ message: string; deletionStats: any }>(
      `${this.baseUrl}/airline/routes/${routeId}`, {
      headers: this.getAuthHeaders()
    });
  }

  deleteAircraft(aircraftId: string): Observable<{ message: string; deletionStats: any }> {
    return this.http.delete<{ message: string; deletionStats: any }>(
      `${this.baseUrl}/airline/aircraft/${aircraftId}`, {
      headers: this.getAuthHeaders()
    });
  }

  deleteFlight(flightId: string): Observable<{ message: string; deletionStats: any }> {
    return this.http.delete<{ message: string; deletionStats: any }>(
      `${this.baseUrl}/airline/flights/${flightId}`, {
      headers: this.getAuthHeaders()
    });
  }

  // Airline: Statistiche
  getAirlineStatistics(): Observable<{
    totalPassengers: number;
    totalRevenue: number;
    totalFlights: number;
    topRoutes: Array<{
      _id: string;
      routeNumber: string;
      departure: string;
      arrival: string;
      depCity: string;
      arrCity: string;
      passengerCount: number;
      totalRevenue: number;
    }>;
    monthlyStats: Array<{
      month: string;
      passengers: number;
      revenue: number;
    }>;
    flightStatusBreakdown: {
      active: number;
      completed: number;
      cancelled: number;
    };
  }> {
    return this.http.get<any>(`${this.baseUrl}/airline/statistics`, {
      headers: this.getAuthHeaders()
    });
  }

  // Lista aeroporti
  getAirports(): Observable<Airport[]> {
    return this.http.get<Airport[]>(`${this.baseUrl}/flights/airports`);
  }

  // Ricerca voli
  searchFlights(params: FlightSearchParams): Observable<FlightSearchResult> {
    return this.http.get<FlightSearchResult>(`${this.baseUrl}/flights/search`, {
      params: params as any
    });
  }

  // Dettagli volo
  getFlightDetails(flightId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/flights/${flightId}`);
  }

  // Cambio password per compagnie aeree
  changePassword(passwordData: any): Observable<{ 
    message: string; 
    user?: User; 
  }> {
    return this.http.post<{ 
      message: string; 
      user?: User; 
    }>(`${this.baseUrl}/auth/change-password`, passwordData, {
      headers: this.getAuthHeaders()
    });
  }

  // Booking: Ottieni posti disponibili per un volo
  getFlightSeats(flightId: string, seatClass: string = 'economy'): Observable<FlightSeatsResponse> {
    return this.http.get<FlightSeatsResponse>(`${this.baseUrl}/flights/${flightId}/seats`, {
      params: { class: seatClass }
    });
  }

  // Booking: Crea prenotazione
  createBooking(bookingData: BookingRequest): Observable<{ message: string; ticket: Ticket }> {
    return this.http.post<{ message: string; ticket: Ticket }>(`${this.baseUrl}/tickets`, bookingData, {
      headers: this.getAuthHeaders()
    });
  }

  // Tickets: Ottieni i biglietti dell'utente
  getMyTickets(): Observable<{ tickets: Ticket[] }> {
    return this.http.get<{ tickets: Ticket[] }>(`${this.baseUrl}/tickets/my-tickets`, {
      headers: this.getAuthHeaders()
    });
  }

  // Tickets: Ottieni dettagli di un biglietto
  getTicketDetails(ticketId: string): Observable<{ ticket: Ticket }> {
    return this.http.get<{ ticket: Ticket }>(`${this.baseUrl}/tickets/${ticketId}`, {
      headers: this.getAuthHeaders()
    });
  }

  // Tickets: Cancella biglietto
  cancelTicket(ticketId: string): Observable<{ message: string; ticket: Ticket }> {
    return this.http.put<{ message: string; ticket: Ticket }>(`${this.baseUrl}/tickets/${ticketId}/cancel`, {}, {
      headers: this.getAuthHeaders()
    });
  }
}