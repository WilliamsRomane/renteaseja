import { Component } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { API_BASE_URL } from '../../config/api.config';

type PaymentMethod = 'card' | 'razorpay' | 'paypal';

@Component({
  selector: 'app-subscription-checkout',
  templateUrl: './subscription-checkout.component.html',
  styleUrls: ['./subscription-checkout.component.scss'],
})
export class SubscriptionCheckoutComponent {
  readonly yearlyPrice = 100;
  readonly trialLabel = 'First 2 months FREE';
  readonly acceptedCards = ['VISA', 'MC', 'AMEX', 'DISC'];

  paymentMethod: PaymentMethod = 'card';
  loading = false;

  cardholderName = '';
  cardNumber = '';
  expiryMonth = '';
  expiryYear = '';
  cvv = '';

  constructor(
    private http: HttpClient,
    private snackBar: MatSnackBar,
  ) {}

  startCheckout(): void {
    if (this.paymentMethod !== 'card') {
      this.snackBar.open(
        'This demo checkout currently continues with the card payment flow only.',
        'Close',
        { duration: 4000 },
      );
      return;
    }

    this.loading = true;
    const baseUrl = window.location.origin;

    this.http
      .post<{ checkoutUrl: string }>(`${API_BASE_URL}/billing/checkout-session`, {
        successUrl: `${baseUrl}/landlord/dashboard?billing=success`,
        cancelUrl: `${baseUrl}/landlord/dashboard?billing=cancelled`,
      })
      .subscribe({
        next: (response) => {
          window.location.href = response.checkoutUrl;
        },
        error: (err) => {
          this.loading = false;
          this.snackBar.open(
            err?.error?.message || 'Could not start subscription checkout.',
            'Close',
            { duration: 4500 },
          );
        },
      });
  }
}
