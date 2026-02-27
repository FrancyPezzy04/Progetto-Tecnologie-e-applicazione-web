import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-password.html',
  styleUrls: ['./change-password.scss']
})
export class ChangePasswordComponent implements OnInit {
  passwordForm = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  };

  isLoading = false;
  errorMessage = '';
  successMessage = '';
  user: any = null;

  constructor(
    private apiService: ApiService,
    private router: Router
  ) {}

  ngOnInit() {
    // Verifica che l'utente sia una compagnia aerea con password temporanea
    const userRole = localStorage.getItem('userRole');
    const isTempPassword = localStorage.getItem('isTempPassword');
    
    if (userRole !== 'airline' || isTempPassword !== 'true') {
      this.router.navigate(['/']);
      return;
    }

    // Carica i dati dell'utente dal localStorage
    const userData = localStorage.getItem('userData');
    if (userData) {
      this.user = JSON.parse(userData);
    }
  }

  async onSubmit() {
    // Reset messages
    this.errorMessage = '';
    this.successMessage = '';

    // Validazione
    if (!this.validateForm()) {
      return;
    }

    this.isLoading = true;

    try {
      const response = await this.apiService.changePassword(this.passwordForm).toPromise();
      
      if (response) {
        this.successMessage = 'Password cambiata con successo! Reindirizzamento alla dashboard...';
        
        // Aggiorna i dati nel localStorage
        localStorage.setItem('isTempPassword', 'false');
        if (response && 'user' in response) {
          localStorage.setItem('userData', JSON.stringify(response.user));
        }
        
        // Reindirizza alla dashboard dopo 2 secondi
        setTimeout(() => {
          this.router.navigate(['/airline/dashboard']);
        }, 2000);
      }

    } catch (error: any) {
      console.error('Change password error:', error);
      this.errorMessage = error.error?.error || 'Errore nel cambio password';
    } finally {
      this.isLoading = false;
    }
  }

  private validateForm(): boolean {
    // Validazione campi obbligatori
    if (!this.passwordForm.currentPassword) {
      this.errorMessage = 'La password corrente è obbligatoria';
      return false;
    }

    if (!this.passwordForm.newPassword) {
      this.errorMessage = 'La nuova password è obbligatoria';
      return false;
    }

    if (this.passwordForm.newPassword.length < 6) {
      this.errorMessage = 'La nuova password deve essere di almeno 6 caratteri';
      return false;
    }

    if (!this.passwordForm.confirmPassword) {
      this.errorMessage = 'La conferma password è obbligatoria';
      return false;
    }

    if (this.passwordForm.newPassword !== this.passwordForm.confirmPassword) {
      this.errorMessage = 'Le password non coincidono';
      return false;
    }

    if (this.passwordForm.currentPassword === this.passwordForm.newPassword) {
      this.errorMessage = 'La nuova password deve essere diversa dalla password corrente';
      return false;
    }

    return true;
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('isTempPassword');
    localStorage.removeItem('userData');
    this.router.navigate(['/']).then(() => {
      window.location.reload();
    });
  }
} 