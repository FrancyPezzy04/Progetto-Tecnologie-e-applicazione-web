import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ApiService, Ticket } from '../../services/api.service';

@Component({
  selector: 'app-booking-confirmation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './booking-confirmation.html',
  styleUrls: ['./booking-confirmation.scss']
})
export class BookingConfirmationComponent implements OnInit {
  ticket: Ticket | null = null;
  tickets: Ticket[] = [];
  bookingType: 'single' | 'multi' = 'single';
  isLoading: boolean = true;
  errorMessage: string = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      const ticketId = params['ticketId'];
      const type = params['type'];
      const tickets = params['tickets'];
      
      this.bookingType = type === 'multi' ? 'multi' : 'single';
      
      if (this.bookingType === 'multi' && tickets) {
        // Gestione prenotazioni multiple
        const ticketIds = tickets.split(',');
        this.loadMultipleTickets(ticketIds);
      } else if (ticketId) {
        // Gestione prenotazione singola
        this.loadTicketDetails(ticketId);
      } else {
        // Prova a recuperare dal localStorage
        this.loadFromLocalStorage();
      }
    });
  }

  loadTicketDetails(ticketId: string) {
    this.apiService.getTicketDetails(ticketId).subscribe({
      next: (response) => {
        this.ticket = response.ticket;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading ticket:', error);
        this.errorMessage = 'Errore nel caricamento dei dettagli del biglietto';
        this.isLoading = false;
      }
    });
  }

  loadMultipleTickets(ticketIds: string[]) {
    let loadedCount = 0;
    const totalTickets = ticketIds.length;
    this.tickets = [];

    for (const ticketId of ticketIds) {
      this.apiService.getTicketDetails(ticketId).subscribe({
        next: (response) => {
          this.tickets.push(response.ticket);
          loadedCount++;
          
          if (loadedCount === totalTickets) {
            // Ordina i tickets per data di partenza
            this.tickets.sort((a, b) => 
              new Date(a.flight.departureTime).getTime() - new Date(b.flight.departureTime).getTime()
            );
            this.isLoading = false;
          }
        },
        error: (error) => {
          console.error('Error loading ticket:', error);
          loadedCount++;
          
          if (loadedCount === totalTickets) {
            this.errorMessage = 'Errore nel caricamento di alcuni biglietti';
            this.isLoading = false;
          }
        }
      });
    }
  }

  loadFromLocalStorage() {
    const lastBooking = localStorage.getItem('lastBooking');
    const completedBookingIds = localStorage.getItem('completedBookingIds');
    
    if (completedBookingIds) {
      // Prenotazione multipla dal localStorage
      try {
        const ticketIds = JSON.parse(completedBookingIds);
        this.bookingType = 'multi';
        this.loadMultipleTickets(ticketIds);
        localStorage.removeItem('completedBookingIds');
      } catch (e) {
        this.errorMessage = 'Errore nel recupero dei dati delle prenotazioni';
        this.isLoading = false;
      }
    } else if (lastBooking) {
      // Prenotazione singola dal localStorage
      try {
        this.ticket = JSON.parse(lastBooking);
        this.bookingType = 'single';
        this.isLoading = false;
        localStorage.removeItem('lastBooking');
      } catch (e) {
        this.errorMessage = 'Errore nel recupero dei dati della prenotazione';
        this.isLoading = false;
      }
    } else {
      this.router.navigate(['/']);
    }
  }

  goToMyTickets() {
    this.router.navigate(['/user/dashboard']);
  }

  goHome() {
    this.router.navigate(['/']);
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

  formatDateTime(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('it-IT', { 
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getTotalPrice(): number {
    return this.tickets.reduce((total, ticket) => total + ticket.totalPrice, 0);
  }
} 