import { CommonModule } from "@angular/common";
import { Component, computed, DestroyRef, inject, OnInit, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { Appointment, AppointmentsService } from "@core/services/appointments.service";
import { ApiService } from "@core/services/api.service";
import { AuthService, CurrentUser } from "@core/services/auth.service";
import { PatientInfo, ReportListItem, ReportsService } from "@core/services/reports.service";
import { LoadingSpinnerComponent } from "@shared/components/loading-spinner/loading-spinner.component";
import { forkJoin, of } from "rxjs";
import { catchError, finalize } from "rxjs/operators";

type TokenPayload = {
  userId?: number;
  dni?: string;
  role?: string;
};

type ProfessionalProfile = CurrentUser & {
  userId: number;
  categoryId?: number | null;
  categoryName?: string | null;
  licenseNumber?: string | null;
  workplace?: string | null;
};

type ProfessionalProfileForm = {
  fullName: string;
  email: string;
  phone: string;
  licenseNumber: string;
  workplace: string;
};

@Component({
  selector: "app-professional-profile-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, LoadingSpinnerComponent],
  templateUrl: "./professional-profile.page.html",
  styleUrls: ["./professional-profile.page.scss"],
})
export class ProfessionalProfilePage implements OnInit {
  private authService = inject(AuthService);
  private apiService = inject(ApiService);
  private appointmentsService = inject(AppointmentsService);
  private reportsService = inject(ReportsService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);

  user = signal<CurrentUser | null>(null);
  profile = signal<ProfessionalProfile | null>(null);
  tokenPayload = signal<TokenPayload | null>(null);
  patients = signal<PatientInfo[]>([]);
  appointments = signal<Appointment[]>([]);
  reports = signal<ReportListItem[]>([]);
  isLoading = signal(false);
  loadingError = signal<string | null>(null);
  isEditingProfile = signal(false);
  isSavingProfile = signal(false);
  profileMessage = signal<string | null>(null);
  profileError = signal<string | null>(null);
  profileForm: ProfessionalProfileForm = {
    fullName: "",
    email: "",
    phone: "",
    licenseNumber: "",
    workplace: "",
  };

  displayName = computed(() => {
    const user = this.user();
    return user?.fullName || user?.full_name || "Perfil profesional";
  });

  initials = computed(() =>
    this.displayName()
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "D",
  );

  signedReports = computed(
    () => this.reports().filter((report) => report.status === "signed").length,
  );

  draftReports = computed(
    () => this.reports().filter((report) => report.status === "draft").length,
  );

  nextAppointments = computed(() =>
    this.appointments()
      .filter((appointment) => this.toTime(appointment.date) >= this.startOfToday())
      .sort((a, b) => this.toTime(a.date) - this.toTime(b.date))
      .slice(0, 4),
  );

  recentPatients = computed(() => this.patients().slice(0, 5));

  ngOnInit(): void {
    this.tokenPayload.set(this.decodeToken());
    this.authService
      .getCurrentUser()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => this.user.set(user));

    this.loadProfileData();
  }

  loadProfileData(): void {
    const doctorId = this.tokenPayload()?.userId;
    if (!doctorId) {
      this.loadingError.set("No se pudo identificar el perfil profesional.");
      return;
    }

    this.isLoading.set(true);
    this.loadingError.set(null);

    forkJoin({
      profile: this.apiService
        .get<ProfessionalProfile>("/professional-profiles/me")
        .pipe(catchError(() => of(null))),
      patients: this.reportsService.getPatients().pipe(catchError(() => of([]))),
      appointments: this.appointmentsService.getAppointmentsByDoctor(doctorId).pipe(catchError(() => of([]))),
      reports: this.reportsService.listReports().pipe(catchError(() => of([]))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ profile, patients, appointments, reports }) => {
          if (profile) {
            this.profile.set(profile);
            this.user.set(profile);
            this.authService.updateCurrentUser(profile);
            this.setProfileForm(profile);
          }
          this.patients.set(patients);
          this.appointments.set(appointments);
          this.reports.set(reports);
        },
        error: () => this.loadingError.set("No se pudo cargar el perfil."),
      });
  }

  saveProfile(): void {
    if (
      !this.profileForm.fullName.trim() ||
      !this.profileForm.licenseNumber.trim() ||
      !this.isEditingProfile() ||
      this.isSavingProfile()
    ) {
      return;
    }

    this.isSavingProfile.set(true);
    this.profileMessage.set(null);
    this.profileError.set(null);

    this.apiService
      .patch<ProfessionalProfile>("/professional-profiles/me", {
        fullName: this.profileForm.fullName.trim(),
        email: this.profileForm.email.trim() || null,
        phone: this.profileForm.phone.trim() || null,
        licenseNumber: this.profileForm.licenseNumber.trim(),
        workplace: this.profileForm.workplace.trim() || null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSavingProfile.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.user.set(profile);
          this.authService.updateCurrentUser(profile);
          this.setProfileForm(profile);
          this.isEditingProfile.set(false);
          this.profileMessage.set("Perfil profesional actualizado correctamente.");
        },
        error: (err) => {
          console.error("Error saving professional profile", err);
          this.profileError.set(
            err?.error?.error || "No se pudo guardar el perfil profesional.",
          );
        },
      });
  }

  startEditingProfile(): void {
    const profile = this.profile();
    if (profile) {
      this.setProfileForm(profile);
    }
    this.profileMessage.set(null);
    this.profileError.set(null);
    this.isEditingProfile.set(true);
  }

  cancelEditingProfile(): void {
    const profile = this.profile();
    if (profile) {
      this.setProfileForm(profile);
    }
    this.profileError.set(null);
    this.isEditingProfile.set(false);
  }

  goTo(path: string): void {
    this.router.navigate([path]);
  }

  formatDate(date: string): string {
    const parsed = this.parseCalendarDate(date);
    if (Number.isNaN(parsed.getTime())) return "Sin fecha";
    return new Intl.DateTimeFormat("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
  }

  trackById(_: number, item: { id: number | string }): number | string {
    return item.id;
  }

  private setProfileForm(profile: ProfessionalProfile): void {
    this.profileForm = {
      fullName: profile.fullName || profile.full_name || "",
      email: profile.email || "",
      phone: profile.phone || "",
      licenseNumber: profile.licenseNumber || "",
      workplace: profile.workplace || "",
    };
  }

  private decodeToken(): TokenPayload | null {
    const token = this.authService.getToken();
    if (!token) return null;

    try {
      const payload = token.split(".")[1];
      return JSON.parse(atob(payload)) as TokenPayload;
    } catch (error) {
      console.error("Error decoding token:", error);
      return null;
    }
  }

  private toTime(date: string): number {
    const parsed = this.parseCalendarDate(date);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }

  private parseCalendarDate(date: string): Date {
    const match = date?.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return new Date(date);
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  private startOfToday(): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today.getTime();
  }
}
