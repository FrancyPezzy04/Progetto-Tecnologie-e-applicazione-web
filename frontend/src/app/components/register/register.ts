import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './register.html',
  styleUrls: ['./register.scss']
})
export class RegisterComponent {
  user = {
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    dateOfBirth: '',
    passportNumber: '',
    nationality: ''
  };

  isLoading = false;
  errorMessage = '';
  successMessage = '';

  constructor(
    private apiService: ApiService,
    private router: Router
  ) {}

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
      const response = await this.apiService.register(this.user).toPromise();
      
      this.successMessage = 'Registrazione completata con successo! Reindirizzamento al login...';
      
      // Reindirizza al login dopo 2 secondi
      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 2000);

    } catch (error: any) {
      console.error('Registration error:', error);
      this.errorMessage = error.error?.error || 'Errore durante la registrazione';
    } finally {
      this.isLoading = false;
    }
  }

  private validateForm(): boolean {
    // Validazione campi obbligatori
    if (!this.user.firstName.trim()) {
      this.errorMessage = 'Il nome è obbligatorio';
      return false;
    }

    if (!this.user.lastName.trim()) {
      this.errorMessage = 'Il cognome è obbligatorio';
      return false;
    }

    if (!this.user.email.trim()) {
      this.errorMessage = 'L\'email è obbligatoria';
      return false;
    }

    // Validazione formato email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.user.email)) {
      this.errorMessage = 'Formato email non valido';
      return false;
    }

    if (!this.user.password) {
      this.errorMessage = 'La password è obbligatoria';
      return false;
    }

    if (this.user.password.length < 6) {
      this.errorMessage = 'La password deve essere di almeno 6 caratteri';
      return false;
    }

    if (this.user.password !== this.user.confirmPassword) {
      this.errorMessage = 'Le password non coincidono';
      return false;
    }

    if (!this.user.dateOfBirth) {
      this.errorMessage = 'La data di nascita è obbligatoria';
      return false;
    }

    // Validazione età (almeno 18 anni)
    const birthDate = new Date(this.user.dateOfBirth);
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (age < 18 || (age === 18 && monthDiff < 0) || (age === 18 && monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      this.errorMessage = 'Devi essere maggiorenne per registrarti';
      return false;
    }

    if (!this.user.passportNumber.trim()) {
      this.errorMessage = 'Il numero di passaporto è obbligatorio';
      return false;
    }

    if (!this.user.nationality.trim()) {
      this.errorMessage = 'La nazionalità è obbligatoria';
      return false;
    }

    return true;
  }

  goToLogin() {
    this.router.navigate(['/login']);
  }
} 