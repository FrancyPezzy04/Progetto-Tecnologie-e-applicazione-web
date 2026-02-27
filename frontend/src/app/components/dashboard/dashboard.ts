import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, User, InviteAirlineRequest, Ticket } from '../../services/api.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class DashboardComponent implements OnInit {
  userRole: string = '';
  isAdmin: boolean = false;
  isUser: boolean = false;
  activeTab: string = 'passengers';
  
  // Gestione utenti (solo admin)
  users: User[] = [];
  passengers: User[] = [];
  airlines: User[] = [];
  isLoadingUsers = false;
  
  // Gestione biglietti utente
  tickets: Ticket[] = [];
  isLoadingTickets = false;
  
  // Invito compagnie aeree (solo admin)
  inviteForm = {
    email: '',
    companyName: '',
    companyCode: ''
  };
  isInviting = false;
  inviteMessage = '';
  
  // Messaggi
  errorMessage = '';
  successMessage = '';

  constructor(
    private router: Router,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.userRole = localStorage.getItem('userRole') || '';
    this.isAdmin = this.userRole === 'admin';
    this.isUser = this.userRole === 'user';
    
    if (!this.isAdmin && !this.isUser) {
      this.router.navigate(['/']);
      return;
    }
    
    if (this.isAdmin) {
      this.loadUsers();
    } else if (this.isUser) {
      this.loadMyTickets();
    }
  }

  async loadUsers() {
    this.isLoadingUsers = true;
    try {
      const response = await this.apiService.getUsers().toPromise();
      if (response) {
        this.users = response.users;
        this.passengers = this.users.filter(user => user.role === 'user');
        this.airlines = this.users.filter(user => user.role === 'airline');
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nel caricamento degli utenti';
    } finally {
      this.isLoadingUsers = false;
    }
  }

  async deleteUser(userId: string, userType: string) {
    if (!confirm(`Sei sicuro di voler eliminare questo ${userType}?`)) {
      return;
    }

    try {
      await this.apiService.deleteUser(userId).toPromise();
      this.successMessage = `${userType} eliminato con successo`;
      this.loadUsers(); // Ricarica la lista
      
      setTimeout(() => {
        this.successMessage = '';
      }, 3000);
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nell\'eliminazione dell\'utente';
      
      setTimeout(() => {
        this.errorMessage = '';
      }, 3000);
    }
  }

  async inviteAirline() {
    if (!this.inviteForm.email || !this.inviteForm.companyName || !this.inviteForm.companyCode) {
      this.errorMessage = 'Tutti i campi sono obbligatori';
      return;
    }

    this.isInviting = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.apiService.inviteAirline(this.inviteForm).toPromise();
      if (response) {
        this.successMessage = `Invito inviato con successo a ${this.inviteForm.email}. Password temporanea: ${response.tempPassword}`;
      }
      
      // Reset form
      this.inviteForm = {
        email: '',
        companyName: '',
        companyCode: ''
      };
      
      // Ricarica la lista utenti
      this.loadUsers();
      
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nell\'invio dell\'invito';
    } finally {
      this.isInviting = false;
    }
  }

  async loadMyTickets() {
    this.isLoadingTickets = true;
    try {
      const response = await this.apiService.getMyTickets().toPromise();
      if (response) {
        this.tickets = response.tickets;
      }
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nel caricamento dei biglietti';
    } finally {
      this.isLoadingTickets = false;
    }
  }

  async cancelTicket(ticketId: string) {
    if (!confirm('Sei sicuro di voler cancellare questo biglietto?')) {
      return;
    }

    try {
      await this.apiService.cancelTicket(ticketId).toPromise();
      this.successMessage = 'Biglietto cancellato con successo';
      this.loadMyTickets(); // Ricarica la lista
      
      setTimeout(() => {
        this.successMessage = '';
      }, 3000);
    } catch (error: any) {
      this.errorMessage = error.error?.error || 'Errore nella cancellazione del biglietto';
      
      setTimeout(() => {
        this.errorMessage = '';
      }, 3000);
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'confirmed': return 'Confermato';
      case 'cancelled': return 'Cancellato';
      case 'used': return 'Utilizzato';
      case 'refunded': return 'Rimborsato';
      default: return status;
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'confirmed': return 'status-confirmed';
      case 'cancelled': return 'status-cancelled';
      case 'used': return 'status-used';
      case 'refunded': return 'status-refunded';
      default: return '';
    }
  }

  getClassLabel(ticketClass: string): string {
    switch (ticketClass) {
      case 'economy': return 'Economy';
      case 'business': return 'Business';
      case 'firstClass': return 'Prima Classe';
      default: return ticketClass;
    }
  }

  getRoleLabel(role: string): string {
    switch (role) {
      case 'admin': return 'Amministratore';
      case 'airline': return 'Compagnia Aerea';
      case 'user': return 'Passeggero';
      default: return role;
    }
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('it-IT');
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    this.router.navigate(['/']).then(() => {
      window.location.reload();
    });
  }
} 