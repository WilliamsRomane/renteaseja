import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService, User } from '../services/auth.service';

@Injectable({
  providedIn: 'root',
})
export class RoleGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router,
  ) {}

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    const requiredRole = route.data['role'] as User['role'];
    const currentUser = this.authService.currentUser;

    if (currentUser?.role === requiredRole) {
      return true;
    }

    return this.router.parseUrl(
      currentUser?.role === 'landlord' ? '/landlord/dashboard' : '/tenant/dashboard',
    );
  }
}
