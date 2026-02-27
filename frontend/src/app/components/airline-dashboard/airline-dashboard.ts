import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

interface Airport {
  _id: string;
  code: string;
  name: string;
  city: string;
  country: string;
}

interface Route {
  _id: string;
  routeNumber: string;
  departureAirport: Airport;
  arrivalAirport: Airport;
  estimatedDuration: number;
  basePrices: {
    economy: number;
    business: number;
    firstClass: number;
  };
  isActive: boolean;
  createdAt: string;
}

interface Aircraft {
  _id: string;
  registration: string;
  model: string;
  manufacturer: string;
  capacity: {
    economy: number;
    business: number;
    firstClass: number;
  };
  isActive: boolean;
  createdAt: string;
}

interface Flight {
  _id: string;
  flightNumber: string;
  route: Route;
  aircraft: Aircraft;
  departureTime: string;
  arrivalTime: string;
  status: string;
  availableSeats: {
    economy: number;
    business: number;
    firstClass: number;
  };
  prices: {
    economy: number;
    business: number;
    firstClass: number;
  };
}

@Component({
  selector: 'app-airline-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './airline-dashboard.html',
  styleUrls: ['./airline-dashboard.scss']
})
export class AirlineDashboardComponent implements OnInit {
  userRole: string = '';
  isAirline: boolean = false;
  activeTab: string = 'statistics';
  
  // Dati
  airports: Airport[] = [];
  routes: Route[] = [];
  aircraft: Aircraft[] = [];
  flights: Flight[] = [];
  
  // Loading states
  isLoadingRoutes = false;
  isLoadingAircraft = false;
  isLoadingFlights = false;
  isLoadingAirports = false;
  
  // Statistiche
  statistics: any = null;
  isLoadingStatistics = false;
  
  // Form per nuova rotta
  routeForm = {
    routeNumber: '',
    departureAirport: '',
    arrivalAirport: '',
    estimatedDuration: 0,
    basePrices: {
      economy: 0,
      business: 0,
      firstClass: 0
    }
  };
  isCreatingRoute = false;
  
  // Form per nuovo aereo
  aircraftForm = {
    registration: '',
    model: '',
    manufacturer: '',
    capacity: {
      economy: 15,
      business: 15,
      firstClass: 15
    }
  };
  isCreatingAircraft = false;
  
  // Form per nuovo volo
  flightForm = {
    flightNumber: '',
    route: '',
    aircraft: '',
    departureTime: '',
    arrivalTime: '',
    priceMultipliers: {
      economy: 1.0,
      business: 1.0,
      firstClass: 1.0
    }
  };
  isCreatingFlight = false;
  
  // Messaggi
  errorMessage = '';
  successMessage = '';
  
  // Deletion states
  isDeletingRoute = false;
  isDeletingAircraft = false;
  isDeletingFlight = false;
  
  // Confirmation dialogs
  confirmDeleteRoute: Route | null = null;
  confirmDeleteAircraft: Aircraft | null = null;
  confirmDeleteFlight: Flight | null = null;

  constructor(
    private router: Router,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.userRole = localStorage.getItem('userRole') || '';
    this.isAirline = this.userRole === 'airline';
    
    if (!this.isAirline) {
      this.router.navigate(['/']);
      return;
    }
    
    this.loadInitialData();
    this.loadStatistics();
  }

  async loadInitialData() {
    await Promise.all([
      this.loadAirports(),
      this.loadRoutes(),
      this.loadAircraft(),
      this.loadFlights()
    ]);
  }

  async loadAirports() {
    this.isLoadingAirports = true;
    try {
      const response = await this.apiService.getAirports().toPromise();
      if (response) {
        this.airports = response;
      }
    } catch (error: any) {
      this.errorMessage = 'Errore nel caricamento degli aeroporti';
    } finally {
      this.isLoadingAirports = false;
    }
  }

  async loadRoutes() {
    this.isLoadingRoutes = true;
    try {
      const response = await this.apiService.getAirlineRoutes().toPromise();
      if (response) {
        this.routes = response.routes;
      }
    } catch (error: any) {
      this.errorMessage = 'Errore nel caricamento delle rotte';
    } finally {
      this.isLoadingRoutes = false;
    }
  }

  async loadAircraft() {
    this.isLoadingAircraft = true;
    try {
      const response = await this.apiService.getAirlineAircraft().toPromise();
      if (response) {
        this.aircraft = response.aircraft;
      }
    } catch (error: any) {
      this.errorMessage = 'Errore nel caricamento degli aerei';
    } finally {
      this.isLoadingAircraft = false;
    }
  }

  async loadFlights() {
    this.isLoadingFlights = true;
    try {
      const response = await this.apiService.getAirlineFlights().toPromise();
      if (response) {
        this.flights = response.flights;
      }
    } catch (error: any) {
      this.errorMessage = 'Errore nel caricamento dei voli';
    } finally {
      this.isLoadingFlights = false;
    }
  }

  // Gestione rotte
  async createRoute() {
    if (!this.validateRouteForm()) {
      return;
    }

    this.isCreatingRoute = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.apiService.createRoute(this.routeForm).toPromise();
      if (response) {
        this.successMessage = 'Rotta creata con successo!';
        this.resetRouteForm();
        this.loadRoutes();
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nella creazione della rotta';
    } finally {
      this.isCreatingRoute = false;
    }
  }

  validateRouteForm(): boolean {
    if (!this.routeForm.routeNumber || !this.routeForm.departureAirport || 
        !this.routeForm.arrivalAirport || !this.routeForm.estimatedDuration) {
      this.errorMessage = 'Tutti i campi sono obbligatori';
      return false;
    }

    if (this.routeForm.departureAirport === this.routeForm.arrivalAirport) {
      this.errorMessage = 'Aeroporto di partenza e arrivo non possono essere uguali';
      return false;
    }

    if (this.routeForm.estimatedDuration < 30) {
      this.errorMessage = 'La durata deve essere almeno 30 minuti';
      return false;
    }

    if (this.routeForm.basePrices.economy <= 0 || this.routeForm.basePrices.business <= 0 || 
        this.routeForm.basePrices.firstClass <= 0) {
      this.errorMessage = 'Tutti i prezzi devono essere maggiori di 0';
      return false;
    }

    return true;
  }

  resetRouteForm() {
    this.routeForm = {
      routeNumber: '',
      departureAirport: '',
      arrivalAirport: '',
      estimatedDuration: 0,
      basePrices: {
        economy: 0,
        business: 0,
        firstClass: 0
      }
    };
  }

  // Gestione aerei
  async createAircraft() {
    if (!this.validateAircraftForm()) {
      return;
    }

    this.isCreatingAircraft = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.apiService.createAircraft(this.aircraftForm).toPromise();
      if (response) {
        this.successMessage = 'Aereo creato con successo!';
        this.resetAircraftForm();
        this.loadAircraft();
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nella creazione dell\'aereo';
    } finally {
      this.isCreatingAircraft = false;
    }
  }

  validateAircraftForm(): boolean {
    if (!this.aircraftForm.registration || !this.aircraftForm.model || !this.aircraftForm.manufacturer) {
      this.errorMessage = 'Tutti i campi sono obbligatori';
      return false;
    }

    if (this.aircraftForm.capacity.economy < 15 || this.aircraftForm.capacity.economy > 40 ||
        this.aircraftForm.capacity.business < 15 || this.aircraftForm.capacity.business > 40 ||
        this.aircraftForm.capacity.firstClass < 15 || this.aircraftForm.capacity.firstClass > 40) {
      this.errorMessage = 'La capacità di ogni classe deve essere tra 15 e 40 posti';
      return false;
    }

    return true;
  }

  resetAircraftForm() {
    this.aircraftForm = {
      registration: '',
      model: '',
      manufacturer: '',
      capacity: {
        economy: 15,
        business: 15,
        firstClass: 15
      }
    };
  }

  // Gestione voli
  async createFlight() {
    if (!this.validateFlightForm()) {
      return;
    }

    this.isCreatingFlight = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.apiService.createFlight(this.flightForm).toPromise();
      if (response) {
        this.successMessage = 'Volo creato con successo!';
        this.resetFlightForm();
        this.loadFlights();
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nella creazione del volo';
    } finally {
      this.isCreatingFlight = false;
    }
  }

  validateFlightForm(): boolean {
    if (!this.flightForm.flightNumber || !this.flightForm.route || !this.flightForm.aircraft ||
        !this.flightForm.departureTime || !this.flightForm.arrivalTime) {
      this.errorMessage = 'Tutti i campi sono obbligatori';
      return false;
    }

    const departure = new Date(this.flightForm.departureTime);
    const arrival = new Date(this.flightForm.arrivalTime);

    if (arrival <= departure) {
      this.errorMessage = 'L\'orario di arrivo deve essere successivo a quello di partenza';
      return false;
    }

    if (departure < new Date()) {
      this.errorMessage = 'L\'orario di partenza non può essere nel passato';
      return false;
    }

    return true;
  }

  resetFlightForm() {
    this.flightForm = {
      flightNumber: '',
      route: '',
      aircraft: '',
      departureTime: '',
      arrivalTime: '',
      priceMultipliers: {
        economy: 1.0,
        business: 1.0,
        firstClass: 1.0
      }
    };
  }

  // Utility methods
  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('it-IT');
  }

  formatDateTime(dateString: string): string {
    return new Date(dateString).toLocaleString('it-IT');
  }

  formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }

  getTotalCapacity(aircraft: Aircraft): number {
    return aircraft.capacity.economy + aircraft.capacity.business + aircraft.capacity.firstClass;
  }

  getRouteById(routeId: string): Route | undefined {
    return this.routes.find(r => r._id === routeId);
  }

  getAircraftById(aircraftId: string): Aircraft | undefined {
    return this.aircraft.find(a => a._id === aircraftId);
  }

  updateArrivalTime() {
    const selectedRoute = this.getRouteById(this.flightForm.route);
    if(!selectedRoute || !this.flightForm.departureTime) return;

    const debarture = new Date(this.flightForm.departureTime);
    const arrival = new Date(debarture.getTime() + selectedRoute.estimatedDuration * 60000);

    this.flightForm.arrivalTime = arrival.toISOString().slice(0,16);
  }

  async loadStatistics() {
    this.isLoadingStatistics = true;
    try {
      const response = await this.apiService.getAirlineStatistics().toPromise();
      this.statistics = response;
    } catch (error: any) {
      this.errorMessage = 'Errore nel caricamento delle statistiche';
      console.error('Error loading statistics:', error);
    } finally {
      this.isLoadingStatistics = false;
    }
  }

  getBarHeight(value: number, type: 'passengers' | 'revenue'): number {
    if (!this.statistics || !this.statistics.monthlyStats.length) return 0;
    
    const maxValue = Math.max(...this.statistics.monthlyStats.map((stat: any) => 
      type === 'passengers' ? stat.passengers : stat.revenue
    ));
    
    return maxValue > 0 ? (value / maxValue) * 100 : 0;
  }

  formatMonth(monthString: string): string {
    const [year, month] = monthString.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
  }

  // ==================== DELETION METHODS ====================

  // Route deletion
  showDeleteRouteConfirm(route: Route) {
    this.confirmDeleteRoute = route;
    this.clearMessages();
  }

  cancelDeleteRoute() {
    this.confirmDeleteRoute = null;
  }

  async confirmDeleteRouteAction() {
    if (!this.confirmDeleteRoute) return;

    this.isDeletingRoute = true;
    this.clearMessages();

    try {
      const response = await this.apiService.deleteRoute(this.confirmDeleteRoute._id).toPromise();
      
      if (response) {
        this.successMessage = `Rotta eliminata! ${response.deletionStats.flightsDeleted} voli e ${response.deletionStats.ticketsDeleted} biglietti eliminati.`;
        
        // Ricarica le liste
        await Promise.all([
          this.loadRoutes(),
          this.loadFlights()
        ]);
        
        this.confirmDeleteRoute = null;
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nell\'eliminazione della rotta';
    } finally {
      this.isDeletingRoute = false;
    }
  }

  // Aircraft deletion
  showDeleteAircraftConfirm(aircraft: Aircraft) {
    this.confirmDeleteAircraft = aircraft;
    this.clearMessages();
  }

  cancelDeleteAircraft() {
    this.confirmDeleteAircraft = null;
  }

  async confirmDeleteAircraftAction() {
    if (!this.confirmDeleteAircraft) return;

    this.isDeletingAircraft = true;
    this.clearMessages();

    try {
      const response = await this.apiService.deleteAircraft(this.confirmDeleteAircraft._id).toPromise();
      
      if (response) {
        const stats = response.deletionStats;
        this.successMessage = `Aereo eliminato! ${stats.flightsDeleted} voli e ${stats.ticketsDeleted} biglietti eliminati su ${stats.affectedRoutes.length} rotte.`;
        
        // Ricarica le liste
        await Promise.all([
          this.loadAircraft(),
          this.loadFlights()
        ]);
        
        this.confirmDeleteAircraft = null;
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nell\'eliminazione dell\'aereo';
    } finally {
      this.isDeletingAircraft = false;
    }
  }

  // Flight deletion
  showDeleteFlightConfirm(flight: Flight) {
    this.confirmDeleteFlight = flight;
    this.clearMessages();
  }

  cancelDeleteFlight() {
    this.confirmDeleteFlight = null;
  }

  async confirmDeleteFlightAction() {
    if (!this.confirmDeleteFlight) return;

    this.isDeletingFlight = true;
    this.clearMessages();

    try {
      const response = await this.apiService.deleteFlight(this.confirmDeleteFlight._id).toPromise();
      
      if (response) {
        const stats = response.deletionStats;
        this.successMessage = `Volo eliminato! ${stats.ticketsDeleted} biglietti cancellati per ${stats.affectedPassengers} passeggeri.`;
        
        // Ricarica la lista dei voli
        await this.loadFlights();
        
        this.confirmDeleteFlight = null;
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nell\'eliminazione del volo';
    } finally {
      this.isDeletingFlight = false;
    }
  }

  // Utility methods for deletion info
  getRouteFlightCount(routeId: string): number {
    return this.flights.filter(f => f.route._id === routeId).length;
  }

  getAircraftFlightCount(aircraftId: string): number {
    return this.flights.filter(f => f.aircraft._id === aircraftId).length;
  }

  getFlightPassengerEstimate(flight: Flight): number {
    // Stima approssimativa basata sui posti non disponibili
    const totalCapacity = this.getTotalCapacity(flight.aircraft);
    const availableSeats = flight.availableSeats.economy + flight.availableSeats.business + flight.availableSeats.firstClass;
    return totalCapacity - availableSeats;
  }

  logout() {
    localStorage.clear();
    this.router.navigate(['/']).then(() => {
      window.location.reload();
    });
  }

  clearMessages() {
    this.errorMessage = '';
    this.successMessage = '';
  }
} 