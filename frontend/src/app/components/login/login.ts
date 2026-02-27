import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ApiService } from '../../services/api.service';


@Component({
  selector: 'app-login',
  templateUrl: './login.html',
  styleUrls: ['./login.scss'],
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterModule]
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  isLoading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  redirectTo: string = '';
  flightId: string = '';
  flightOptionId: string = '';

  constructor(
    private apiService: ApiService,
    private router: Router,
    private route: ActivatedRoute,
    private fb: FormBuilder
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  ngOnInit() {
    // Controlla se ci sono parametri di redirect
    this.route.queryParams.subscribe(params => {
      this.redirectTo = params['redirect'] || '';
      this.flightId = params['flightId'] || '';
      this.flightOptionId = params['flightOptionId'] || '';
    });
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
      const { email, password } = this.loginForm.value;
      const response = await this.apiService.login(email, password).toPromise();
      
      if (!response) {
        throw new Error('Risposta vuota dal server');
      }
      
      // Salva il token e il ruolo
      localStorage.setItem('token', response.token);
      localStorage.setItem('userRole', response.role);
      localStorage.setItem('isTempPassword', response.isTempPassword ? 'true' : 'false');
      
      // Salva i dati dell'utente se disponibili
      if (response.user) {
        localStorage.setItem('userData', JSON.stringify(response.user));
      }

      this.successMessage = 'Login effettuato con successo! Reindirizzamento...';
      
      // Reindirizza in base al ruolo e se è una password temporanea
      setTimeout(() => {
        // Prima controlla se c'è un redirect specifico dopo il login
        if (this.redirectTo && response.role === 'user') {
          if (this.redirectTo === 'booking' && this.flightId) {
            this.router.navigate(['/booking'], { queryParams: { flightId: this.flightId } });
          } else if (this.redirectTo === 'booking-multi' && this.flightOptionId) {
            this.router.navigate(['/booking-multi'], { queryParams: { flightOptionId: this.flightOptionId } });
          } else {
            this.router.navigate(['/dashboard']);
          }
        } else if (response.role === 'admin') {
          this.router.navigate(['/admin/dashboard']);
        } else if (response.role === 'airline') {
          if (response.isTempPassword) {
            // Se è una password temporanea, reindirizza al cambio password
            this.router.navigate(['/change-password']);
          } else {
            // Altrimenti alla dashboard della compagnia aerea
            this.router.navigate(['/airline/dashboard']);
          }
        } else {
          // Utenti normali
          this.router.navigate(['/dashboard']);
        }
      }, 1500);

    } catch (error: any) {
      console.error('Login error:', error);
      this.errorMessage = error.error?.error || 'Errore durante il login';
    } finally {
      this.isLoading = false;
    }
  }

  private validateForm(): boolean {
    if (this.loginForm.invalid) {
      this.markFormGroupTouched();
      return false;
    }
    return true;
  }

  private markFormGroupTouched() {
    Object.keys(this.loginForm.controls).forEach(key => {
      const control = this.loginForm.get(key);
      control?.markAsTouched();
    });
  }

  // Metodi di utilità per il template
  get emailControl() {
    return this.loginForm.get('email');
  }

  get passwordControl() {
    return this.loginForm.get('password');
  }
} 