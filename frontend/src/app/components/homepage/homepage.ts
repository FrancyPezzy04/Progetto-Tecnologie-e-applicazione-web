import { Component, OnInit } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ApiService, Airport, FlightSearchParams } from '../../services/api.service';

@Component({
  selector: 'app-homepage',
  standalone: true,
  imports: [RouterLink, CommonModule, ReactiveFormsModule],
  templateUrl: './homepage.html',
  styleUrls: ['./homepage.scss']
})
export class HomepageComponent implements OnInit {
  searchForm: FormGroup;
  airports: Airport[] = [];
  isLoading: boolean = false;
  errorMessage: string = '';
  
  // User authentication state
  isLoggedIn: boolean = false;
  userRole: string = '';
  userData: any = null;

  // Dati per le offerte speciali
  specialOffers = [
    {
      destination: 'Roma',
      price: '€89',
      image: 'https://images.unsplash.com/photo-1531572753322-ad063cecc140?w=400&h=300&fit=crop&crop=center',
      description: 'Volo diretto per la Città Eterna'
    },
    {
      destination: 'Parigi',
      price: '€129',
      image: 'https://images.unsplash.com/photo-1431274172761-fca41d930114?w=400&h=300&fit=crop&crop=center',
      description: 'Scopri la magia di Parigi'
    },
    {
      destination: 'Barcellona',
      price: '€99',
      image: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=400&h=300&fit=crop',
      description: 'Cultura e spiagge mediterranee'
    }
  ];

  // Dati per i servizi
  services = [
    {
      icon: '🔍',
      title: 'Ricerca Voli',
      description: 'Trova facilmente voli diretti e con scalo per la tua destinazione'
    },
    {
      icon: '🎫',
      title: 'Gestione Biglietti',
      description: 'Visualizza e gestisce tutti i tuoi biglietti in un solo posto'
    },
    {
      icon: '💺',
      title: 'Scelta Posto',
      description: 'Scegli il tuo posto preferito tra Economy, Business e First Class'
    },
    {
      icon: '⚡',
      title: 'Prenotazione Rapida',
      description: 'Prenota il tuo volo in pochi click con il nostro sistema veloce'
    }
  ];

  constructor(
    private apiService: ApiService,
    private router: Router,
    private fb: FormBuilder
  ) {
    this.searchForm = this.fb.group({
      departureAirport: ['', Validators.required],
      arrivalAirport: ['', Validators.required],
      departureDate: ['', Validators.required],
      passengers: [1, [Validators.required, Validators.min(1), Validators.max(9)]]
    });
  }

  ngOnInit() {
    this.checkLoginStatus();
    this.loadAirports();
    this.prefillSearchForm();
  }

  private prefillSearchForm() {
    // Controlla se ci sono parametri di ricerca dal router state
    const navigation = this.router.getCurrentNavigation();
    
    // Se è richiesto di azzerare la ricerca, non pre-compila nulla
    if (navigation?.extras?.state?.['clearSearch']) {
      this.searchForm.patchValue({
        departureAirport: '',
        arrivalAirport: '',
        departureDate: '',
        passengers: 1
      });
      return;
    }
    
    if (navigation?.extras?.state?.['searchParams']) {
      const searchParams = navigation.extras.state['searchParams'];
      this.searchForm.patchValue({
        departureAirport: searchParams.departureAirport || '',
        arrivalAirport: searchParams.arrivalAirport || '',
        departureDate: searchParams.departureDate || '',
        passengers: searchParams.passengers || 1
      });
    } else {
      // Altrimenti controlla il localStorage
      const savedParams = localStorage.getItem('flightSearchParams');
      if (savedParams) {
        try {
          const parsed = JSON.parse(savedParams);
          this.searchForm.patchValue({
            departureAirport: parsed.departureAirport || '',
            arrivalAirport: parsed.arrivalAirport || '',
            departureDate: parsed.departureDate || '',
            passengers: parsed.passengers || 1
          });
        } catch (e) {
          console.error('Error parsing saved search params:', e);
        }
      }
    }
  }

  checkLoginStatus() {
    const token = localStorage.getItem('token');
    const userRole = localStorage.getItem('userRole');
    const userDataStr = localStorage.getItem('userData');

    this.isLoggedIn = !!token;
    this.userRole = userRole || '';
    
    if (userDataStr) {
      try {
        this.userData = JSON.parse(userDataStr);
      } catch (e) {
        this.userData = null;
      }
    }
  }

  getUserDisplayName(): string {
    if (!this.userData) return 'Utente';
    
    if (this.userRole === 'airline' && this.userData.companyName) {
      return this.userData.companyName;
    }
    
    if (this.userData.firstName && this.userData.lastName) {
      return `${this.userData.firstName} ${this.userData.lastName}`;
    }
    
    return this.userData.email || 'Utente';
  }

  getDashboardRoute(): string {
    switch (this.userRole) {
      case 'admin': return '/admin/dashboard';
      case 'airline': return '/airline/dashboard';
      case 'user': return '/user/dashboard';
      default: return '/';
    }
  }

  scrollToSearch() {
    const searchSection = document.querySelector('.search-section');
    if (searchSection) {
      searchSection.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
      });
    }
  }

  loadAirports() {
    this.isLoading = true;
    this.apiService.getAirports().subscribe({
      next: (airports) => {
        this.airports = airports;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading airports:', err);
        this.errorMessage = 'Errore nel caricamento degli aeroporti';
        this.isLoading = false;
      }
    });
  }

  onSearch() {
    if (this.searchForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    const searchParams: FlightSearchParams = {
      ...this.searchForm.value,
      class: 'economy' // Default to economy class
    };

    // Salva i parametri di ricerca nel localStorage per mantenerli dopo il login
    localStorage.setItem('flightSearchParams', JSON.stringify(searchParams));

    // Naviga alla pagina dei risultati
    this.router.navigate(['/search-results'], { 
      queryParams: searchParams 
    });
  }

  private markFormGroupTouched() {
    Object.keys(this.searchForm.controls).forEach(key => {
      const control = this.searchForm.get(key);
      control?.markAsTouched();
    });
  }

  // Metodi di utilità per il template
  get departureAirportControl() {
    return this.searchForm.get('departureAirport');
  }

  get arrivalAirportControl() {
    return this.searchForm.get('arrivalAirport');
  }

  get departureDateControl() {
    return this.searchForm.get('departureDate');
  }

  get passengersControl() {
    return this.searchForm.get('passengers');
  }

  // Filtra aeroporti per ricerca
  filterAirports(searchTerm: string): Airport[] {
    if (!searchTerm) return this.airports;
    
    return this.airports.filter(airport => 
      airport.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      airport.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      airport.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }

  // Ottiene la data di oggi nel formato YYYY-MM-DD per il campo date
  getTodayDate(): string {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }
}
