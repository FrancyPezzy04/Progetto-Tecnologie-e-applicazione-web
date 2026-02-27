import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login';
import { DashboardComponent } from './components/dashboard/dashboard';
import { AirlineDashboardComponent } from './components/airline-dashboard/airline-dashboard';
import { HomepageComponent } from './components/homepage/homepage';
import { SearchResultsComponent } from './components/search-results/search-results';
import { RegisterComponent } from './components/register/register';
import { ChangePasswordComponent } from './components/change-password/change-password';
import { BookingComponent } from './components/booking/booking';
import { BookingMultiComponent } from './components/booking-multi/booking-multi';
import { BookingConfirmationComponent } from './components/booking-confirmation/booking-confirmation';

export const routes: Routes = [
  { path: '', component: HomepageComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'search-results', component: SearchResultsComponent },
  { path: 'booking', component: BookingComponent },
  { path: 'booking-multi', component: BookingMultiComponent },
  { path: 'booking-confirmation', component: BookingConfirmationComponent },
  { path: 'admin/dashboard', component: DashboardComponent },
  { path: 'airline/dashboard', component: AirlineDashboardComponent },
  { path: 'user/dashboard', component: DashboardComponent },
  { path: 'forgot-password', component: LoginComponent }, // Placeholder - da sostituire con ForgotPasswordComponent
  { path: 'change-password', component: ChangePasswordComponent },
  { path: '**', redirectTo: '/' }
];