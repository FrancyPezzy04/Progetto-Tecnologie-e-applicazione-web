import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ApiService, Flight, Seat, FlightSeatsResponse, BookingRequest, Ticket } from '../../services/api.service';

interface BookingStep {
  number: number;
  title: string;
  completed: boolean;
  active: boolean;
}

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './booking.html',
  styleUrls: ['./booking.scss']
})
export class BookingComponent implements OnInit {
  // Dati del volo
  flight: Flight | null = null;
  flightId: string = '';
  selectedClass: string = 'economy';
  
  // Posti
  seats: Seat[] = [];
  selectedSeat: Seat | null = null;
  isLoadingSeats: boolean = false;
  
  // Steps del processo di prenotazione
  currentStep: number = 1;
  steps: BookingStep[] = [
    { number: 1, title: 'Selezione Posto', completed: false, active: true },
    { number: 2, title: 'Dati Passeggero', completed: false, active: false },
    { number: 3, title: 'Servizi Extra', completed: false, active: false },
    { number: 4, title: 'Conferma e Pagamento', completed: false, active: false }
  ];
  
  // Form per i dati del passeggero
  passengerForm: FormGroup;
  
  // Extra services
  extras = {
    additionalBaggage: 0,
    extraLegroom: false,
    priorityBoarding: false,
    mealService: false
  };
  
  // Costi
  basePrice: number = 0;
  extraCosts = {
    additionalBaggage: 0,
    extraLegroom: 0,
    priorityBoarding: 0,
    mealService: 0
  };
  totalPrice: number = 0;
  
  // Stati
  isLoading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService,
    private fb: FormBuilder
  ) {
    this.passengerForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      dateOfBirth: ['', [Validators.required]],
      passportNumber: ['', [Validators.required, Validators.minLength(6)]],
      nationality: ['', [Validators.required]]
    });
  }

  ngOnInit() {
    // Ottieni l'ID del volo dalla query string
    this.route.queryParams.subscribe(params => {
      this.flightId = params['flightId'];
      if (this.flightId) {
        this.loadFlightData();
      } else {
        // Se non c'è flightId, prova a recuperarlo dal localStorage
        const selectedFlight = localStorage.getItem('selectedFlight');
        if (selectedFlight) {
          this.flight = JSON.parse(selectedFlight);
          // Gestisce sia la vecchia struttura che la nuova
          this.flightId = (this.flight as any).id || (this.flight as any).flightNumber || '';
          if (this.flightId) {
            this.loadSeats();
          } else {
            this.router.navigate(['/']);
          }
        } else {
          this.router.navigate(['/']);
        }
      }
    });
    
    // Pre-compila i dati del passeggero se disponibili
    this.prefillPassengerData();
  }

  loadFlightData() {
    this.isLoading = true;
    this.apiService.getFlightDetails(this.flightId).subscribe({
      next: (response) => {
        this.flight = response.flight;
        this.loadSeats();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading flight:', error);
        this.errorMessage = 'Errore nel caricamento dei dati del volo';
        this.isLoading = false;
      }
    });
  }

  loadSeats() {
    if (!this.flightId) return;
    
    this.isLoadingSeats = true;
    this.apiService.getFlightSeats(this.flightId, this.selectedClass).subscribe({
      next: (response: FlightSeatsResponse) => {
        this.seats = response.seats;
        this.isLoadingSeats = false;
      },
      error: (error) => {
        console.error('Error loading seats:', error);
        this.errorMessage = 'Errore nel caricamento dei posti';
        this.isLoadingSeats = false;
      }
    });
  }

  selectClass(seatClass: string) {
    this.selectedClass = seatClass;
    this.selectedSeat = null;
    this.loadSeats();
    this.updatePricing();
  }

  selectSeat(seat: Seat) {
    if (!seat.isAvailable) return;
    
    this.selectedSeat = seat;
    this.updatePricing();
  }

  updatePricing() {
    if (!this.flight) return;
    
    // Prezzo base in base alla classe
    switch (this.selectedClass) {
      case 'economy':
        this.basePrice = this.flight.prices.economy;
        break;
      case 'business':
        this.basePrice = this.flight.prices.business;
        break;
      case 'firstClass':
        this.basePrice = this.flight.prices.firstClass;
        break;
      default:
        this.basePrice = this.flight.prices.economy;
    }
    
    // Calcola costi extra
    this.extraCosts = {
      additionalBaggage: this.extras.additionalBaggage * 10, // €10 per kg
      extraLegroom: this.extras.extraLegroom ? 25 : 0,
      priorityBoarding: this.extras.priorityBoarding ? 15 : 0,
      mealService: this.extras.mealService ? 20 : 0
    };
    
    this.totalPrice = this.basePrice + Object.values(this.extraCosts).reduce((sum, cost) => sum + cost, 0);
  }

  prefillPassengerData() {
    const userData = localStorage.getItem('userData');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        this.passengerForm.patchValue({
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          dateOfBirth: user.dateOfBirth ? user.dateOfBirth.split('T')[0] : '',
          passportNumber: user.passportNumber || '',
          nationality: user.nationality || ''
        });
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
  }

  // Navigazione tra steps
  nextStep() {
    if (this.currentStep < 4) {
      // Validazione per ogni step
      if (this.currentStep === 1 && !this.selectedSeat) {
        this.errorMessage = 'Seleziona un posto per continuare';
        return;
      }
      
      if (this.currentStep === 2 && this.passengerForm.invalid) {
        this.markFormGroupTouched();
        this.errorMessage = 'Compila tutti i campi obbligatori';
        return;
      }
      
      this.errorMessage = '';
      this.steps[this.currentStep - 1].completed = true;
      this.steps[this.currentStep - 1].active = false;
      this.currentStep++;
      this.steps[this.currentStep - 1].active = true;
      
      if (this.currentStep === 4) {
        this.updatePricing();
      }
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.steps[this.currentStep - 1].active = false;
      this.currentStep--;
      this.steps[this.currentStep - 1].active = true;
      this.steps[this.currentStep - 1].completed = false;
    }
  }

  goToStep(stepNumber: number) {
    if (stepNumber <= this.currentStep || this.steps[stepNumber - 1].completed) {
      this.steps[this.currentStep - 1].active = false;
      this.currentStep = stepNumber;
      this.steps[this.currentStep - 1].active = true;
    }
  }

  markFormGroupTouched() {
    Object.keys(this.passengerForm.controls).forEach(key => {
      const control = this.passengerForm.get(key);
      control?.markAsTouched();
    });
  }

  // Gestione extra services
  updateAdditionalBaggage(event: any) {
    this.extras.additionalBaggage = parseInt(event.target.value) || 0;
    this.updatePricing();
  }

  toggleExtra(extraType: string) {
    switch (extraType) {
      case 'extraLegroom':
        this.extras.extraLegroom = !this.extras.extraLegroom;
        break;
      case 'priorityBoarding':
        this.extras.priorityBoarding = !this.extras.priorityBoarding;
        break;
      case 'mealService':
        this.extras.mealService = !this.extras.mealService;
        break;
    }
    this.updatePricing();
  }

  // Finalizza prenotazione
  completeBooking() {
    if (!this.selectedSeat || !this.flight) {
      this.errorMessage = 'Dati mancanti per completare la prenotazione';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    const bookingData: BookingRequest = {
      flightId: this.flightId,
      seatId: this.selectedSeat._id,
      class: this.selectedClass,
      passengerInfo: {
        firstName: this.passengerForm.value.firstName,
        lastName: this.passengerForm.value.lastName,
        dateOfBirth: this.passengerForm.value.dateOfBirth,
        passportNumber: this.passengerForm.value.passportNumber,
        nationality: this.passengerForm.value.nationality
      },
      extras: this.extras
    };

    this.apiService.createBooking(bookingData).subscribe({
      next: (response) => {
        this.successMessage = 'Prenotazione completata con successo!';
        this.isLoading = false;
        
        // Salva il biglietto nel localStorage per la conferma
        localStorage.setItem('lastBooking', JSON.stringify(response.ticket));
        
        // Reindirizza alla pagina di conferma dopo 2 secondi
        setTimeout(() => {
          this.router.navigate(['/booking-confirmation'], {
            queryParams: { ticketId: response.ticket._id }
          });
        }, 2000);
      },
      error: (error) => {
        console.error('Booking error:', error);
        this.errorMessage = error.error?.error || 'Errore durante la prenotazione';
        this.isLoading = false;
      }
    });
  }

  // Utility methods
  getSeatClass(seat: Seat): string {
    let classes = ['seat'];
    
    if (!seat.isAvailable) {
      classes.push('occupied');
    } else if (this.selectedSeat?._id === seat._id) {
      classes.push('selected');
    } else {
      classes.push('available');
    }
    
    if (seat.features.window) classes.push('window');
    if (seat.features.aisle) classes.push('aisle');
    if (seat.features.exitRow) classes.push('exit-row');
    if (seat.features.extraLegroom) classes.push('extra-legroom');
    
    return classes.join(' ');
  }

  formatTime(timeString: string): string {
    const date = new Date(timeString);
    return date.toLocaleTimeString('it-IT', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('it-IT', { 
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  // Organizza i posti per righe
  getSeatsByRow(): Seat[][] {
    if (!this.seats || this.seats.length === 0) return [];
    
    const seatsByRow: { [key: string]: Seat[] } = {};
    
    this.seats.forEach(seat => {
      if (!seatsByRow[seat.row]) {
        seatsByRow[seat.row] = [];
      }
      seatsByRow[seat.row].push(seat);
    });
    
    // Ordina le righe e i posti all'interno di ogni riga
    return Object.keys(seatsByRow)
      .sort((a, b) => {
        // Estrai il numero dalla riga (es. "B1" -> 1, "F2" -> 2)
        const numA = parseInt(a.replace(/[^0-9]/g, '')) || 0;
        const numB = parseInt(b.replace(/[^0-9]/g, '')) || 0;
        return numA - numB;
      })
      .map(row => 
        seatsByRow[row].sort((a, b) => a.column.localeCompare(b.column))
      );
  }

  // Tooltip per i posti
  getSeatTooltip(seat: Seat): string {
    if (!seat.isAvailable) {
      return 'Posto occupato';
    }
    
    let tooltip = `Posto ${seat.seatNumber}`;
    const features = [];
    
    if (seat.features.window) features.push('Finestrino');
    if (seat.features.aisle) features.push('Corridoio');
    if (seat.features.extraLegroom) features.push('Spazio extra');
    if (seat.features.exitRow) features.push('Uscita di emergenza');
    
    if (features.length > 0) {
      tooltip += ` (${features.join(', ')})`;
    }
    
    return tooltip;
  }

  // Form control getters
  get firstNameControl() { return this.passengerForm.get('firstName'); }
  get lastNameControl() { return this.passengerForm.get('lastName'); }
  get dateOfBirthControl() { return this.passengerForm.get('dateOfBirth'); }
  get passportNumberControl() { return this.passengerForm.get('passportNumber'); }
  get nationalityControl() { return this.passengerForm.get('nationality'); }
} 