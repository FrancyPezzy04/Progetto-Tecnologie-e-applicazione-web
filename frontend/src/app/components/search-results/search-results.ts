import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, FlightOption, FlightSearchParams } from '../../services/api.service';

@Component({
  selector: 'app-search-results',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './search-results.html',
  styleUrls: ['./search-results.scss']
})
export class SearchResultsComponent implements OnInit {
  flights: FlightOption[] = [];
  searchCriteria: FlightSearchParams = {
    departureAirport: '',
    arrivalAirport: '',
    departureDate: '',
    passengers: 1,
    class: 'economy',
    sortBy: 'duration'
  };
  isLoading: boolean = true;
  errorMessage: string = '';
  selectedFlight: FlightOption | null = null;
  userRole: string = '';
  canBookFlights: boolean = true;
  sortOptions = [
    { value: 'duration', label: 'Durata' },
    { value: 'price', label: 'Prezzo' },
    { value: 'stops', label: 'Numero di scali' }
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.checkUserRole();
    this.loadSearchResults();
  }

  checkUserRole() {
    this.userRole = localStorage.getItem('userRole') || '';
    // Solo gli utenti normali possono prenotare biglietti
    this.canBookFlights = this.userRole === 'user' || this.userRole === '';
  }

  loadSearchResults() {
    this.isLoading = true;
    
    // Ottieni i parametri dalla query string
    this.route.queryParams.subscribe(params => {
      let searchParams: FlightSearchParams = {
        departureAirport: params['departureAirport'],
        arrivalAirport: params['arrivalAirport'],
        departureDate: params['departureDate'],
        passengers: parseInt(params['passengers']) || 1,
        class: params['class'] || 'economy',
        sortBy: params['sortBy'] || 'duration'
      };

      // Se non ci sono parametri nella query string, prova a recuperarli dal localStorage
      if (!searchParams.departureAirport || !searchParams.arrivalAirport) {
        const savedSearchParams = localStorage.getItem('flightSearchParams');
        if (savedSearchParams) {
          try {
            const parsed = JSON.parse(savedSearchParams);
            searchParams = { ...searchParams, ...parsed };
            
            // Aggiorna l'URL con i parametri recuperati
            this.router.navigate([], {
              relativeTo: this.route,
              queryParams: searchParams,
              replaceUrl: true
            });
          } catch (e) {
            console.error('Error parsing saved search params:', e);
          }
        }
      }

      this.searchCriteria = searchParams;

      // Esegui la ricerca solo se abbiamo i parametri necessari
      if (searchParams.departureAirport && searchParams.arrivalAirport) {
        this.apiService.searchFlights(searchParams).subscribe({
          next: (result) => {
            this.flights = result.flights;
            this.isLoading = false;
            
            // Ripristina la selezione del volo se presente
            this.restoreFlightSelection();
          },
          error: (err) => {
            console.error('Error searching flights:', err);
            this.errorMessage = 'Errore nella ricerca voli';
            this.isLoading = false;
          }
        });
      } else {
        this.errorMessage = 'Parametri di ricerca mancanti';
        this.isLoading = false;
      }
    });
  }

  private restoreFlightSelection() {
    // Ripristina la selezione del volo se l'utente era tornato dal login
    const selectedFlightOption = localStorage.getItem('selectedFlightOption');
    if (selectedFlightOption) {
      try {
        const savedFlight = JSON.parse(selectedFlightOption);
        // Trova il volo corrispondente nei risultati attuali
        this.selectedFlight = this.flights.find(flight => flight.id === savedFlight.id) || null;
      } catch (e) {
        console.error('Error restoring flight selection:', e);
      }
    }
  }

  selectFlight(flight: FlightOption) {
    this.selectedFlight = flight;
  }

  bookFlight(flight: FlightOption) {
    // Salva l'intera opzione di volo (tutti i segmenti) nel localStorage
    localStorage.setItem('selectedFlightOption', JSON.stringify(flight));
    localStorage.setItem('searchCriteria', JSON.stringify(this.searchCriteria));

    // Controlla se l'utente è loggato
    const token = localStorage.getItem('token');
    
    if (token) {
      // Se loggato, vai alla pagina di prenotazione multi-segmento
      this.router.navigate(['/booking-multi'], { 
        queryParams: { flightOptionId: flight.id } 
      });
    } else {
      // Se non loggato, vai al login mantenendo i dati
      this.router.navigate(['/login'], { 
        queryParams: { 
          redirect: 'booking-multi',
          flightOptionId: flight.id 
        } 
      });
    }
  }

  onSortChange() {
    // Ricarica i risultati con il nuovo ordinamento
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...this.route.snapshot.queryParams, sortBy: this.searchCriteria.sortBy },
      queryParamsHandling: 'merge'
    });
  }

  formatTime(timeString: string): string {
    const date = new Date(timeString);
    return date.toLocaleTimeString('it-IT', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }

  formatDate(dateString: string | undefined): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('it-IT', { 
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }

  getPriceForClass(flight: FlightOption, className: string): number {
    return flight.totalPrice;
  }

  getAvailableSeatsForClass(flight: FlightOption, className: string): number {
    // Ritorna il minimo numero di posti disponibili tra tutti i segmenti
    return Math.min(...flight.segments.map(segment => 
      segment.availableSeats[className as keyof typeof segment.availableSeats] || 0
    ));
  }

  // Metodo per ottimizzare il rendering della lista
  trackByFlightId(index: number, flight: FlightOption): string {
    return flight.id;
  }

  // Metodi per gestire i voli con scalo
  formatTransferTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }

  getTotalTravelTime(flight: FlightOption): string {
    const firstSegment = flight.segments[0];
    const lastSegment = flight.segments[flight.segments.length - 1];
    
    const startTime = new Date(firstSegment.departure.time);
    const endTime = new Date(lastSegment.arrival.time);
    
    const totalMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
    return this.formatDuration(totalMinutes);
  }

  getFlightTypeLabel(flight: FlightOption): string {
    switch (flight.type) {
      case 'direct':
        return 'Volo diretto';
      case 'connecting':
        return `${flight.stops} scalo`;
      default:
        return '';
    }
  }

  isDirectFlight(flight: FlightOption): boolean {
    return flight.type === 'direct';
  }

  isConnectingFlight(flight: FlightOption): boolean {
    return flight.type === 'connecting';
  }

  // Metodi per gestire i risultati vuoti
  modifyCurrentSearch() {
    // Torna alla homepage con i parametri di ricerca pre-compilati
    this.router.navigate(['/'], { 
      state: { 
        searchParams: this.searchCriteria 
      } 
    });
  }

  newSearch() {
    // Pulisce tutti i parametri di ricerca salvati e torna alla homepage con campi vuoti
    localStorage.removeItem('flightSearchParams');
    localStorage.removeItem('selectedFlightOption');
    localStorage.removeItem('searchCriteria');
    
    // Naviga alla homepage senza parametri
    this.router.navigate(['/'], {
      state: { 
        clearSearch: true 
      }
    });
  }


} 