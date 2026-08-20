import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { API_BASE_URL } from '../../config/api.config';

interface Property {
  id: number;
  address: string;
  rentAmount: number;
  dueDay: number;
  gracePeriodDays: number;
  dailyLateFee: number;
  tenants: any[];
}

interface Payment {
  id: number;
  amount: number;
  status: string;
  paymentDate: string | null;
  expectedAmount?: number;
  balanceRemaining?: number;
  statusLabel?: string;
  isShortPayment?: boolean;
  tenant?: { user?: { name?: string } };
  property?: { address?: string };
}

interface TenantSummary {
  id: number;
  propertyId?: number;
  rentAmount: number;
  nextDueDate: string | null;
  user?: { name?: string; email?: string };
  property?: { address?: string };
  payments?: Payment[];
}

interface DashboardNotification {
  id: number;
  message: string;
  createdAt: string;
  tenant?: { user?: { name?: string } };
  property?: { address?: string };
}

interface BillingStatus {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
  subscriptionPlan: string | null;
  subscriptionCurrentPeriodEnd: string | null;
  isActive: boolean;
}

interface PayoutSettings {
  flwSubaccountId: string | null;
  payoutReady: boolean;
  payoutCountry: string;
  payoutBankCode: string;
  payoutBankName: string;
  payoutAccountNumber: string;
  payoutBusinessName: string;
  payoutBusinessMobile: string;
  payoutBranchCode: string;
  payoutSwiftCode: string;
  payoutRoutingNumber: string;
  providerMessage?: string | null;
  synced?: boolean;
}

interface FlutterwaveBank {
  id?: number | string;
  code: string;
  name: string;
}

@Component({
  selector: 'app-landlord-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent implements OnInit {
  private readonly defaultPayoutCountry = 'JM';
  readonly payoutBankNameOptions = [
    'National Commercial Bank Jamaica Limited (NCB)',
    'Bank of Nova Scotia Jamaica Limited (Scotiabank)',
    'Sagicor Bank Jamaica Limited',
    'CIBC Caribbean Bank (Jamaica) Limited',
    'JMMB Bank (Jamaica) Limited',
    'First Global Bank Limited',
    'JN Bank Limited',
    'VM Building Society (VMBS)',
    'Citibank N.A. Jamaica',
  ];
  properties: Property[] = [];
  payments: Payment[] = [];
  tenants: TenantSummary[] = [];
  notifications: DashboardNotification[] = [];
  reminders: any[] = [];
  reports: any = null;
  billingStatus: BillingStatus | null = null;
  loadingBillingStatus = false;
  loadingPayoutSettings = false;
  savingPayoutSettings = false;
  syncingPayoutSubaccount = false;
  startingSubscription = false;
  openingBillingPortal = false;
  showPropertyForm = false;
  showTenantForm = false;
  selectedPropertyId: number | null = null;
  payoutSettings: PayoutSettings = this.createEmptyPayoutSettings();
  flutterwaveBanks: FlutterwaveBank[] = [];
  loadingFlutterwaveBanks = false;

  newProperty = {
    address: '',
    rentAmount: 0,
    dueDay: 1,
    gracePeriodDays: 5,
    dailyLateFee: 0,
  };

  newTenant = {
    name: '',
    email: '',
    propertyId: 0,
    rentAmount: 0,
    nextDueDate: '',
  };

  constructor(
    private http: HttpClient,
    private snackBar: MatSnackBar,
    private router: Router,
  ) {}

  ngOnInit() {
    this.handleBillingReturn();
    this.loadProperties();
    this.loadPayments();
    this.loadTenants();
    this.loadReminders();
    this.loadReports();
    this.loadNotifications();
    this.loadBillingStatus();
  }

  loadBillingStatus() {
    this.loadingBillingStatus = true;
    this.http.get<BillingStatus>(`${API_BASE_URL}/billing/subscription-status`).subscribe({
      next: (data) => {
        this.billingStatus = data;
        this.loadingBillingStatus = false;
      },
      error: (err) => {
        console.error('Failed to load billing status', err);
        this.loadingBillingStatus = false;
      },
    });
  }

  loadPayoutSettings() {
    this.loadingPayoutSettings = true;
    this.http.get<PayoutSettings>(`${API_BASE_URL}/landlord/payout-settings`).subscribe({
      next: (data) => {
        this.payoutSettings = {
          ...this.createEmptyPayoutSettings(),
          ...data,
          payoutCountry: data.payoutCountry || this.defaultPayoutCountry,
        };
        this.loadingPayoutSettings = false;
        if (this.payoutSettings.payoutCountry) {
          this.loadFlutterwaveBanks(this.payoutSettings.payoutCountry);
        }
      },
      error: (err) => {
        console.error('Failed to load payout settings', err);
        this.loadingPayoutSettings = false;
      },
    });
  }

  loadFlutterwaveBanks(country: string) {
    const normalizedCountry = country.trim().toUpperCase();
    if (normalizedCountry.length !== 2) {
      this.flutterwaveBanks = [];
      return;
    }

    this.loadingFlutterwaveBanks = true;
    this.http
      .get<FlutterwaveBank[]>(`${API_BASE_URL}/landlord/flutterwave/banks`, {
        params: { country: normalizedCountry },
      })
      .subscribe({
        next: (banks) => {
          this.flutterwaveBanks = banks || [];
          this.loadingFlutterwaveBanks = false;
        },
        error: (err) => {
          console.error('Failed to load Flutterwave banks', err);
          this.flutterwaveBanks = [];
          this.loadingFlutterwaveBanks = false;
        },
      });
  }

  onPayoutCountryBlur() {
    this.payoutSettings.payoutCountry = this.payoutSettings.payoutCountry.trim().toUpperCase();
    this.payoutSettings.payoutBankCode = '';
    this.payoutSettings.payoutBankName = '';
    this.loadFlutterwaveBanks(this.payoutSettings.payoutCountry);
  }

  onFlutterwaveBankChange(bankCode: string) {
    const matchedBank = this.flutterwaveBanks.find((bank) => bank.code === bankCode);
    this.payoutSettings.payoutBankName = matchedBank?.name || '';
  }

  onPayoutBankNameInput(bankName: string) {
    this.payoutSettings.payoutBankName = bankName;

    const normalizedInput = bankName.trim().toLowerCase();
    if (!normalizedInput) {
      return;
    }

    const matchedBank = this.flutterwaveBanks.find((bank) => {
      const normalizedBankName = bank.name.trim().toLowerCase();
      return (
        normalizedBankName === normalizedInput ||
        normalizedBankName.includes(normalizedInput) ||
        normalizedInput.includes(normalizedBankName)
      );
    });

    if (matchedBank) {
      this.payoutSettings.payoutBankCode = matchedBank.code;
    }
  }

  onPayoutBankNameSelect(bankName: string) {
    this.onPayoutBankNameInput(bankName);
  }

  savePayoutSettings() {
    this.savingPayoutSettings = true;
    const payload = {
      ...this.payoutSettings,
      payoutCountry: this.payoutSettings.payoutCountry.trim().toUpperCase(),
    };

    this.http.put<PayoutSettings>(`${API_BASE_URL}/landlord/payout-settings`, payload).subscribe({
      next: (data) => {
        this.payoutSettings = {
          ...this.createEmptyPayoutSettings(),
          ...data,
        };
        this.savingPayoutSettings = false;
        this.snackBar.open(
          data.providerMessage || 'Payout settings saved successfully.',
          'Close',
          { duration: 4500 },
        );
      },
      error: (err) => {
        console.error('Failed to save payout settings', err);
        this.savingPayoutSettings = false;
        this.snackBar.open(
          this.getErrorMessage(err, 'Could not save payout settings.'),
          'Close',
          { duration: 4500 },
        );
      },
    });
  }

  syncPayoutSubaccount() {
    this.syncingPayoutSubaccount = true;
    this.http.post<PayoutSettings>(`${API_BASE_URL}/landlord/payout-settings/sync-subaccount`, {}).subscribe({
      next: (data) => {
        this.payoutSettings = {
          ...this.createEmptyPayoutSettings(),
          ...data,
        };
        this.syncingPayoutSubaccount = false;
        this.snackBar.open(
          data.providerMessage || 'Flutterwave subaccount synced successfully.',
          'Close',
          { duration: 4500 },
        );
      },
      error: (err) => {
        console.error('Failed to sync payout subaccount', err);
        this.syncingPayoutSubaccount = false;
        this.snackBar.open(
          this.getErrorMessage(err, 'Could not sync Flutterwave payout setup.'),
          'Close',
          { duration: 4500 },
        );
      },
    });
  }

  startSubscription() {
    this.router.navigate(['/subscription-checkout']);
  }

  openBillingPortal() {
    this.openingBillingPortal = true;
    const baseUrl = window.location.origin;
    this.http.post<{ url: string }>(`${API_BASE_URL}/billing/portal-session`, {
      returnUrl: `${baseUrl}/landlord/dashboard`,
    }).subscribe({
      next: (data) => {
        this.openingBillingPortal = false;
        window.location.href = data.url;
      },
      error: (err) => {
        console.error('Failed to open billing portal', err);
        this.openingBillingPortal = false;
        this.snackBar.open(
          this.getErrorMessage(err, 'Could not open billing portal.'),
          'Close',
          { duration: 4500 },
        );
      },
    });
  }

  get subscriptionStatusLabel(): string {
    const rawStatus = (this.billingStatus?.subscriptionStatus || 'inactive').replace('_', ' ');
    return rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1);
  }

  private handleBillingReturn() {
    const query = new URLSearchParams(window.location.search);
    const billingState = query.get('billing');
    if (!billingState) {
      return;
    }

    if (billingState === 'success') {
      this.snackBar.open(
        'Payment completed. Verifying subscription status...',
        'Close',
        { duration: 3500 },
      );
      this.pollBillingStatusAfterReturn();
      this.clearBillingQueryParams();
      return;
    }

    if (billingState === 'cancelled') {
      this.snackBar.open('Subscription checkout was cancelled.', 'Close', { duration: 3500 });
      this.clearBillingQueryParams();
    }
  }

  private clearBillingQueryParams() {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, document.title, cleanUrl);
  }

  private pollBillingStatusAfterReturn(attempt = 0) {
    const maxAttempts = 8;
    const delayMs = 2000;

    this.http.get<BillingStatus>(`${API_BASE_URL}/billing/subscription-status`).subscribe({
      next: (data) => {
        this.billingStatus = data;
        if (data.isActive) {
          this.snackBar.open('Subscription activated.', 'Close', { duration: 3500 });
          return;
        }

        if (attempt < maxAttempts - 1) {
          window.setTimeout(() => this.pollBillingStatusAfterReturn(attempt + 1), delayMs);
          return;
        }

        this.snackBar.open(
          'Subscription is still pending verification. It will activate after provider confirmation.',
          'Close',
          { duration: 5000 },
        );
      },
      error: (err) => {
        console.error('Failed to verify subscription status after return', err);
        if (attempt < maxAttempts - 1) {
          window.setTimeout(() => this.pollBillingStatusAfterReturn(attempt + 1), delayMs);
          return;
        }
        this.snackBar.open(
          this.getErrorMessage(err, 'Could not verify subscription status yet.'),
          'Close',
          { duration: 4500 },
        );
      },
    });
  }

  loadNotifications() {
    this.http.get<DashboardNotification[]>(`${API_BASE_URL}/landlord/notifications`).subscribe({
      next: (data) => {
        this.notifications = data;
      },
      error: (err) => console.error('Failed to load notifications', err),
    });
  }

  markNotificationAsRead(notificationId: number) {
    this.http
      .patch(`${API_BASE_URL}/landlord/notifications/${notificationId}/read`, {})
      .subscribe({
        next: () => {
          this.notifications = this.notifications.filter(
            (notification) => notification.id !== notificationId,
          );
        },
        error: (err) => {
          console.error('Failed to update notification', err);
          this.snackBar.open(
            this.getErrorMessage(err, 'Could not update notification.'),
            'Close',
            { duration: 4000 },
          );
        },
      });
  }

  loadReminders() {
    this.http.get<any[]>(`${API_BASE_URL}/landlord/reminders`).subscribe({
      next: (data) => {
        this.reminders = data;
      },
      error: (err) => console.error('Failed to load reminders', err),
    });
  }

  loadReports() {
    this.http.get<any>(`${API_BASE_URL}/landlord/reports`).subscribe({
      next: (data) => {
        this.reports = data;
      },
      error: (err) => console.error('Failed to load reports', err),
    });
  }

  loadProperties() {
    this.http.get<Property[]>(`${API_BASE_URL}/landlord/properties`).subscribe({
      next: (data) => {
        this.properties = data;
        if (!data.length) {
          this.selectedPropertyId = null;
        } else if (
          this.selectedPropertyId === null ||
          !data.some((property) => property.id === this.selectedPropertyId)
        ) {
          this.selectedPropertyId = data[0].id;
        }
      },
      error: (err) => console.error('Failed to load properties', err),
    });
  }

  loadTenants() {
    this.http.get<TenantSummary[]>(`${API_BASE_URL}/landlord/tenants`).subscribe({
      next: (data) => {
        this.tenants = data;
      },
      error: (err) => console.error('Failed to load tenants', err),
    });
  }

  loadPayments() {
    this.http
      .get<TenantSummary[]>(`${API_BASE_URL}/landlord/payments`)
      .subscribe({
        next: (data) => {
          this.payments = data.flatMap((tenant) => {
            const expectedAmount = Number(tenant.rentAmount || 0);
            const payments = tenant.payments || [];
            const monthlyTotals = new Map<string, number>();

            for (const payment of payments) {
              const paymentDate = payment.paymentDate ? new Date(payment.paymentDate) : null;
              const monthKey = paymentDate
                ? `${paymentDate.getFullYear()}-${paymentDate.getMonth() + 1}`
                : 'unknown';
              const runningTotal = monthlyTotals.get(monthKey) || 0;
              monthlyTotals.set(monthKey, runningTotal + Number(payment.amount || 0));
            }

            return payments.map((payment) => {
              const paymentDate = payment.paymentDate ? new Date(payment.paymentDate) : null;
              const monthKey = paymentDate
                ? `${paymentDate.getFullYear()}-${paymentDate.getMonth() + 1}`
                : 'unknown';
              const totalPaidForMonth = monthlyTotals.get(monthKey) || 0;
              const balanceRemaining = Math.max(0, expectedAmount - totalPaidForMonth);
              const isShortPayment = balanceRemaining > 0;

              return {
                ...payment,
                expectedAmount,
                balanceRemaining,
                isShortPayment,
                statusLabel: isShortPayment
                  ? `Balance Owed: $${balanceRemaining.toFixed(2)}`
                  : payment.status,
                tenant: { user: tenant.user },
                property: tenant.property,
              };
            });
          });
        },
        error: (err) => console.error('Failed to load payments', err),
      });
  }

  createProperty() {
    this.http
      .post(`${API_BASE_URL}/landlord/property`, this.newProperty)
      .subscribe({
        next: () => {
          this.newProperty = {
            address: '',
            rentAmount: 0,
            dueDay: 1,
            gracePeriodDays: 5,
            dailyLateFee: 0,
          };
          this.showPropertyForm = false;
          this.loadProperties();
          this.loadPayments();
          this.snackBar.open('Property added successfully.', 'Close', {
            duration: 3000,
          });
        },
        error: (err) => {
          console.error('Failed to create property', err);
          this.snackBar.open(this.getErrorMessage(err, 'Could not create property.'), 'Close', {
            duration: 4000,
          });
        },
      });
  }

  createTenant() {
    this.http
      .post(`${API_BASE_URL}/landlord/tenant`, this.newTenant)
      .subscribe({
        next: () => {
          this.newTenant = { name: '', email: '', propertyId: 0, rentAmount: 0, nextDueDate: '' };
          this.showTenantForm = false;
          this.loadProperties();
          this.loadTenants();
          this.loadPayments();
          this.snackBar.open('Tenant added successfully.', 'Close', {
            duration: 3000,
          });
        },
        error: (err) => {
          console.error('Failed to add tenant', err);
          this.snackBar.open(
            this.getErrorMessage(
              err,
              'Could not add tenant. Make sure the email belongs to a registered tenant account.',
            ),
            'Close',
            { duration: 5000 },
          );
        },
      });
  }

  togglePropertyForm() {
    this.showPropertyForm = !this.showPropertyForm;
    if (this.showPropertyForm) {
      this.showTenantForm = false;
    }
  }

  toggleTenantForm() {
    this.showTenantForm = !this.showTenantForm;
    if (this.showTenantForm) {
      this.showPropertyForm = false;
    }
  }

  deleteTenant(tenantId: number) {
    this.http
      .delete(`${API_BASE_URL}/landlord/tenant/${tenantId}`)
      .subscribe({
        next: () => {
          this.loadProperties();
          this.loadTenants();
          this.loadPayments();
          this.loadReports();
          this.loadReminders();
          this.loadNotifications();
          this.snackBar.open('Tenant deleted successfully.', 'Close', {
            duration: 3000,
          });
        },
        error: (err) => {
          console.error('Failed to delete tenant', err);
          this.snackBar.open(
            this.getErrorMessage(err, 'Could not delete tenant.'),
            'Close',
            { duration: 4000 },
          );
        },
      });
  }

  deleteProperty(propertyId: number) {
    this.http
      .delete(`${API_BASE_URL}/landlord/property/${propertyId}`)
      .subscribe({
        next: () => {
          this.loadProperties();
          this.loadTenants();
          this.loadPayments();
          this.loadReports();
          this.loadReminders();
          this.loadNotifications();
          this.snackBar.open('Property deleted successfully.', 'Close', {
            duration: 3000,
          });
        },
        error: (err) => {
          console.error('Failed to delete property', err);
          this.snackBar.open(
            this.getErrorMessage(err, 'Could not delete property.'),
            'Close',
            { duration: 4000 },
          );
        },
      });
  }

  togglePropertyCard(propertyId: number): void {
    this.selectedPropertyId = this.selectedPropertyId === propertyId ? null : propertyId;
  }

  isPropertySelected(propertyId: number): boolean {
    return this.selectedPropertyId === propertyId;
  }

  getTenantsForProperty(propertyId: number): TenantSummary[] {
    return this.tenants.filter((tenant) => tenant.propertyId === propertyId);
  }

  private createEmptyPayoutSettings(): PayoutSettings {
    return {
      flwSubaccountId: null,
      payoutReady: false,
      payoutCountry: this.defaultPayoutCountry,
      payoutBankCode: '',
      payoutBankName: '',
      payoutAccountNumber: '',
      payoutBusinessName: '',
      payoutBusinessMobile: '',
      payoutBranchCode: '',
      payoutSwiftCode: '',
      payoutRoutingNumber: '',
      providerMessage: null,
      synced: false,
    };
  }

  private getErrorMessage(err: any, fallback: string): string {
    if (err?.error?.message) {
      return err.error.message;
    }

    if (Array.isArray(err?.error?.errors) && err.error.errors.length > 0) {
      return err.error.errors[0].msg || fallback;
    }

    return fallback;
  }
}
