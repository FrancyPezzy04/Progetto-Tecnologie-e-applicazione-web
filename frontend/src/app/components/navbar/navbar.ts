import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, RouterLink, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription, filter } from 'rxjs';

interface UserData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  companyName?: string;
  companyCode?: string;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, CommonModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss'
})
export class Navbar implements OnInit, OnDestroy {
  isLoggedIn: boolean = false;
  userRole: string = '';
  userData: UserData | null = null;
  showUserMenu: boolean = false;
  private routerSubscription?: Subscription;

  constructor(private router: Router) {}

  ngOnInit() {
    // Controlla lo stato di login iniziale
    this.checkLoginStatus();
    
    // Ascolta i cambiamenti di rotta per aggiornare lo stato
    this.routerSubscription = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.checkLoginStatus();
      });
  }

  ngOnDestroy() {
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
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
    } else {
      this.userData = null;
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

  getRoleDisplayName(): string {
    switch (this.userRole) {
      case 'admin': return 'Amministratore';
      case 'airline': return 'Compagnia Aerea';
      case 'user': return 'Passeggero';
      default: return '';
    }
  }

  getDashboardRoute(): string {
    switch (this.userRole) {
      case 'admin': return '/admin/dashboard';
      case 'airline': return '/airline/dashboard';
      case 'user': return '/user/dashboard';
      default: return '/';
    }
  }

  toggleUserMenu() {
    this.showUserMenu = !this.showUserMenu;
  }

  closeUserMenu() {
    this.showUserMenu = false;
  }

  goToDashboard() {
    this.router.navigate([this.getDashboardRoute()]);
    this.closeUserMenu();
  }

  goToHome() {
    this.router.navigate(['/'], {skipLocationChange: false}).then(() => {
      window.location.reload();
    });
  }

  logout() {
    // Pulisce il localStorage
    localStorage.clear();
    
    // Aggiorna lo stato
    this.isLoggedIn = false;
    this.userRole = '';
    this.userData = null;
    this.closeUserMenu();
    
    // Reindirizza alla homepage e refresha la pagina
    this.router.navigate(['/']).then(() => {
      window.location.reload();
    });
  }
}
