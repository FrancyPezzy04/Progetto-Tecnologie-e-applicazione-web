import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ApiService, FlightOption, FlightSegment, BookingRequest, Seat } from '../../services/api.service';

interface BookingStep {
  number: number;
  title: string;
  completed: boolean;
  active: boolean;
}

interface SegmentBooking {
  segment: FlightSegment;
  selectedSeat: Seat | null;
  seats: Seat[];
  isLoadingSeats: boolean;
  selectedClass: string;
  extras: {
    additionalBaggage: number;
    extraLegroom: boolean;
    priorityBoarding: boolean;
    mealService: boolean;
  };
}

@Component({
  selector: 'app-booking-multi',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './booking-multi.html',
  styleUrls: ['./booking-multi.scss']
})
export class BookingMultiComponent implements OnInit {
  flightOption: FlightOption | null = null;
  segmentBookings: SegmentBooking[] = [];
  
  // Dati del passeggero (uguali per tutti i segmenti)
  passengerForm: FormGroup;

  // Steps
  currentStep: number = 1;
  steps: BookingStep[] = [
    { number: 1, title: 'Seleziona Posti', completed: false, active: true },
    { number: 2, title: 'Dati Passeggero', completed: false, active: false },
    { number: 3, title: 'Extra Services', completed: false, active: false },
    { number: 4, title: 'Conferma', completed: false, active: false }
  ];

  // Pricing
  basePrice: number = 0;
  extraCosts = {
    additionalBaggage: 0,
    extraLegroom: 0,
    priorityBoarding: 0,
    mealService: 0
  };
  totalPrice: number = 0;

  // State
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
      dateOfBirth: ['', Validators.required],
      passportNumber: ['', [Validators.required, Validators.minLength(6)]],
      nationality: ['', Validators.required]
    });
  }

  ngOnInit() {
    // Ottieni i dati dell'opzione volo dal localStorage
    const selectedFlightOption = localStorage.getItem('selectedFlightOption');
    if (selectedFlightOption) {
      this.flightOption = JSON.parse(selectedFlightOption);
      this.initializeSegmentBookings();
      this.loadAllSeats();
    } else {
      this.router.navigate(['/']);
    }
    
    // Pre-compila i dati del passeggero se disponibili
    this.prefillPassengerData();
  }

  initializeSegmentBookings() {
    if (!this.flightOption) return;
    
    this.segmentBookings = this.flightOption.segments.map(segment => ({
      segment,
      selectedSeat: null,
      seats: [],
      isLoadingSeats: false,
      selectedClass: 'economy',
      extras: {
        additionalBaggage: 0,
        extraLegroom: false,
        priorityBoarding: false,
        mealService: false
      }
    }));
  }

  loadAllSeats() {
    this.segmentBookings.forEach((booking, index) => {
      this.loadSeatsForSegment(index);
    });
  }

  loadSeatsForSegment(segmentIndex: number) {
    const booking = this.segmentBookings[segmentIndex];
    const segmentId = booking.segment.id;
    
    if (!segmentId) return;
    
    booking.isLoadingSeats = true;
    this.apiService.getFlightSeats(segmentId, booking.selectedClass).subscribe({
      next: (response) => {
        booking.seats = response.seats;
        booking.isLoadingSeats = false;
      },
      error: (error) => {
        console.error(`Error loading seats for segment ${segmentIndex}:`, error);
        booking.isLoadingSeats = false;
      }
    });
  }

  selectClassForSegment(segmentIndex: number, seatClass: string) {
    const booking = this.segmentBookings[segmentIndex];
    booking.selectedClass = seatClass;
    // Reset selected seat for this segment only
    booking.selectedSeat = null;
    this.loadSeatsForSegment(segmentIndex);
    this.updatePricing();
  }

  selectSeatForSegment(segmentIndex: number, seat: Seat) {
    if (!seat.isAvailable) return;
    
    this.segmentBookings[segmentIndex].selectedSeat = seat;
    this.updatePricing();
  }

  updatePricing() {
    if (!this.flightOption) return;
    
    this.basePrice = this.flightOption.totalPrice;
    
    // Calcola costi extra per ogni segmento separatamente
    let totalAdditionalBaggage = 0;
    let totalExtraLegroom = 0;
    let totalPriorityBoarding = 0;
    let totalMealService = 0;
    
    this.segmentBookings.forEach(booking => {
      totalAdditionalBaggage += booking.extras.additionalBaggage * 10; // €10 per kg
      if (booking.extras.extraLegroom) totalExtraLegroom += 25; // €25 per segmento
      if (booking.extras.priorityBoarding) totalPriorityBoarding += 15; // €15 per segmento
      if (booking.extras.mealService) totalMealService += 20; // €20 per segmento
    });
    
    this.extraCosts = {
      additionalBaggage: totalAdditionalBaggage,
      extraLegroom: totalExtraLegroom,
      priorityBoarding: totalPriorityBoarding,
      mealService: totalMealService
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

  // Navigation
  nextStep() {
    if (this.currentStep < 4) {
      // Validazione per ogni step
      if (this.currentStep === 1 && !this.allSeatsSelected()) {
        this.errorMessage = 'Seleziona un posto per ogni segmento del volo';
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

  allSeatsSelected(): boolean {
    return this.segmentBookings.every(booking => booking.selectedSeat !== null);
  }

  markFormGroupTouched() {
    Object.keys(this.passengerForm.controls).forEach(key => {
      const control = this.passengerForm.get(key);
      control?.markAsTouched();
    });
  }

  // Extra services per segmento
  updateAdditionalBaggageForSegment(segmentIndex: number, event: any) {
    this.segmentBookings[segmentIndex].extras.additionalBaggage = parseInt(event.target.value) || 0;
    this.updatePricing();
  }

  toggleExtraForSegment(segmentIndex: number, extraType: string) {
    const booking = this.segmentBookings[segmentIndex];
    switch (extraType) {
      case 'extraLegroom':
        booking.extras.extraLegroom = !booking.extras.extraLegroom;
        break;
      case 'priorityBoarding':
        booking.extras.priorityBoarding = !booking.extras.priorityBoarding;
        break;
      case 'mealService':
        booking.extras.mealService = !booking.extras.mealService;
        break;
    }
    this.updatePricing();
  }

  // Complete booking for all segments
  completeBooking() {
    if (!this.allSeatsSelected() || !this.flightOption) {
      this.errorMessage = 'Dati mancanti per completare la prenotazione';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    // Crea prenotazioni per tutti i segmenti
    const bookingPromises = this.segmentBookings.map((booking, index) => {
      const bookingData: BookingRequest = {
        flightId: booking.segment.id!,
        seatId: booking.selectedSeat!._id,
        class: booking.selectedClass,
        passengerInfo: this.passengerForm.value,
        extras: booking.extras
      };

      return this.apiService.createBooking(bookingData).toPromise();
    });

    // Esegui tutte le prenotazioni in parallelo
    Promise.all(bookingPromises)
      .then(results => {
        this.isLoading = false;
        this.successMessage = `Prenotazione completata con successo per tutti i ${this.segmentBookings.length} segmenti!`;
        
        // Salva gli ID dei biglietti per la conferma
        const ticketIds = results.map(result => result?.ticket._id).filter(id => id);
        localStorage.setItem('completedBookingIds', JSON.stringify(ticketIds));
        
        // Reindirizza alla conferma
        setTimeout(() => {
          this.router.navigate(['/booking-confirmation'], {
            queryParams: { 
              type: 'multi',
              tickets: ticketIds.join(',')
            }
          });
        }, 2000);
      })
      .catch(error => {
        this.isLoading = false;
        console.error('Error completing multi-segment booking:', error);
        this.errorMessage = 'Errore durante la prenotazione. Riprova.';
      });
  }

  // Utility methods
  formatTime(timeString: string): string {
    const date = new Date(timeString);
    return date.toLocaleTimeString('it-IT', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }

  formatDate(dateString: string): string {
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

  getSeatClass(seat: Seat): string {
    return `seat ${seat.class} ${seat.isAvailable ? 'available' : 'occupied'}`;
  }

  getSeatsByRowForSegment(segmentIndex: number): Seat[][] {
    const seats = this.segmentBookings[segmentIndex].seats;
    const seatsByRow: { [key: string]: Seat[] } = {};
    
    seats.forEach(seat => {
      if (!seatsByRow[seat.row]) {
        seatsByRow[seat.row] = [];
      }
      seatsByRow[seat.row].push(seat);
    });
    
    return Object.values(seatsByRow).map(row => 
      row.sort((a, b) => a.column.localeCompare(b.column))
    );
  }

  getSeatTooltip(seat: Seat): string {
    if (!seat.isAvailable) {
      return 'Posto occupato';
    }
    
    const features = [];
    if (seat.features.window) features.push('Finestrino');
    if (seat.features.aisle) features.push('Corridoio');
    if (seat.features.exitRow) features.push('Uscita di emergenza');
    if (seat.features.extraLegroom) features.push('Spazio extra');
    
    return features.length > 0 ? features.join(', ') : 'Posto standard';
  }

  // Form getters
  get firstNameControl() { return this.passengerForm.get('firstName'); }
  get lastNameControl() { return this.passengerForm.get('lastName'); }
  get dateOfBirthControl() { return this.passengerForm.get('dateOfBirth'); }
  get passportNumberControl() { return this.passengerForm.get('passportNumber'); }
  get nationalityControl() { return this.passengerForm.get('nationality'); }
} 