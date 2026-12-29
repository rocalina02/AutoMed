import { CommonModule } from "@angular/common";
import { Component, computed, DestroyRef, inject, OnInit, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { Appointment, AppointmentsService } from "@core/services/appointments.service";
import { ApiService } from "@core/services/api.service";
import { AuthService, CurrentUser } from "@core/services/auth.service";
import { HabitLog, HabitsService } from "@core/services/habits.service";
import { MedicationAlarm, MedicationsService } from "@core/services/medications.service";
import { ReportListItem, ReportsService } from "@core/services/reports.service";
import { LoadingSpinnerComponent } from "@shared/components/loading-spinner/loading-spinner.component";
import { forkJoin, of } from "rxjs";
import { catchError, finalize } from "rxjs/operators";

type TokenPayload = {
  userId?: number;
  patientId?: number | null;
  dni?: string;
  role?: string;
};

type PatientProfile = CurrentUser & {
  userId: number;
  birthDate?: string | null;
  sex?: string | null;
  notes?: string | null;
  chronicFlags?: unknown;
};

type PatientProfileForm = {
  fullName: string;
  email: string;
  phone: string;
  birthDate: string;
  sex: string;
  notes: string;
};

@Component({
  selector: "app-patient-profile-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, LoadingSpinnerComponent],
  templateUrl: "./patient-profile.page.html",
  styleUrls: ["./patient-profile.page.scss"],
})
export class PatientProfilePage implements OnInit {
  private authService = inject(AuthService);
  private apiService = inject(ApiService);
  private habitsService = inject(HabitsService);
  private appointmentsService = inject(AppointmentsService);
  private medicationsService = inject(MedicationsService);
  private reportsService = inject(ReportsService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);

  user = signal<CurrentUser | null>(null);
  profile = signal<PatientProfile | null>(null);
  tokenPayload = signal<TokenPayload | null>(null);
  habits = signal<HabitLog[]>([]);
  appointments = signal<Appointment[]>([]);
  medications = signal<MedicationAlarm[]>([]);
  reports = signal<ReportListItem[]>([]);
  isLoading = signal(false);
  loadingError = signal<string | null>(null);
  isEditingProfile = signal(false);
  isSavingProfile = signal(false);
  profileMessage = signal<string | null>(null);
  profileError = signal<string | null>(null);
  profileForm: PatientProfileForm = {
    fullName: "",
    email: "",
    phone: "",
    birthDate: "",
    sex: "",
    notes: "",
  };

  patientId = computed(() => {
    const payload = this.tokenPayload();
    return payload?.patientId || payload?.userId || null;
  });

  displayName = computed(() => {
    const user = this.user();
    return user?.fullName || user?.full_name || "Mi perfil";
  });

  initials = computed(() =>
    this.displayName()
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "P",
  );

  nextAppointment = computed(() =>
    this.appointments()
      .filter((appointment) => this.toTime(appointment.date) >= this.startOfToday())
      .sort((a, b) => this.toTime(a.date) - this.toTime(b.date))[0] || null,
  );

  signedReports = computed(
    () => this.reports().filter((report) => report.status === "signed").length,
  );

  lastHabitLabel = computed(() => {
    const latest = [...this.habits()].sort(
      (a, b) => this.toTime(b.loggedDate) - this.toTime(a.loggedDate),
    )[0];
    return latest ? this.formatDate(latest.loggedDate) : "Sin registros";
  });

  habitSummary = computed(() => {
    const definitions = [
      { key: "SLEEP", label: "Sueño", unit: "h" },
      { key: "EXERCISE", label: "Ejercicio", unit: "h" },
      { key: "NUTRITION", label: "Alimentación", unit: "pts" },
      { key: "STRESS", label: "Estrés", unit: "nivel" },
    ];

    return definitions.map((definition) => {
      const values = this.habits()
        .filter((habit) => habit.habitType === definition.key)
        .map((habit) => Number(habit.value))
        .filter((value) => Number.isFinite(value));
      const average = this.average(values);

      return {
        ...definition,
        count: values.length,
        average: average === null ? "Sin datos" : `${this.formatNumber(average)} ${definition.unit}`,
      };
    });
  });

  ngOnInit(): void {
    this.tokenPayload.set(this.decodeToken());
    this.authService
      .getCurrentUser()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => this.user.set(user));

    this.loadProfileData();
  }

  loadProfileData(): void {
    const patientId = this.patientId();
    if (!patientId) {
      this.loadingError.set("No se pudo identificar el perfil de paciente.");
      return;
    }

    this.isLoading.set(true);
    this.loadingError.set(null);

    forkJoin({
      profile: this.apiService
        .get<PatientProfile>("/patient-profiles/me")
        .pipe(catchError(() => of(null))),
      habits: this.habitsService.getHabits(patientId).pipe(catchError(() => of([]))),
      appointments: this.appointmentsService.getAppointments(patientId).pipe(catchError(() => of([]))),
      medications: this.medicationsService.getMedicationAlarms(patientId).pipe(catchError(() => of([]))),
      reports: this.reportsService.listReports().pipe(catchError(() => of([]))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ profile, habits, appointments, medications, reports }) => {
          if (profile) {
            this.profile.set(profile);
            this.user.set(profile);
            this.authService.updateCurrentUser(profile);
            this.setProfileForm(profile);
          }
          this.habits.set(habits);
          this.appointments.set(appointments);
          this.medications.set(medications);
          this.reports.set(reports);
        },
        error: () => this.loadingError.set("No se pudo cargar el perfil."),
      });
  }

  saveProfile(): void {
    if (
      !this.isEditingProfile() ||
      !this.profileForm.fullName.trim() ||
      this.isSavingProfile()
    ) {
      return;
    }

    this.isSavingProfile.set(true);
    this.profileMessage.set(null);
    this.profileError.set(null);

    this.apiService
      .patch<PatientProfile>("/patient-profiles/me", {
        fullName: this.profileForm.fullName.trim(),
        email: this.profileForm.email.trim() || null,
        phone: this.profileForm.phone.trim() || null,
        birthDate: this.profileForm.birthDate || null,
        sex: this.profileForm.sex || null,
        notes: this.profileForm.notes.trim() || null,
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
          this.profileMessage.set("Perfil actualizado correctamente.");
        },
        error: (err) => {
          console.error("Error saving patient profile", err);
          this.profileError.set(
            err?.error?.error || "No se pudo guardar el perfil.",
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

  formatAppointment(appointment: Appointment | null): string {
    if (!appointment) return "Sin citas próximas";
    const time = appointment.time ? ` · ${appointment.time}` : "";
    return `${this.formatDate(appointment.date)}${time}`;
  }

  formatProfileDate(date?: string | null): string {
    return date ? this.formatDate(date) : "No registrada";
  }

  trackByKey(_: number, item: { key: string }): string {
    return item.key;
  }

  private setProfileForm(profile: PatientProfile): void {
    this.profileForm = {
      fullName: profile.fullName || profile.full_name || "",
      email: profile.email || "",
      phone: profile.phone || "",
      birthDate: this.formatDateForInput(profile.birthDate),
      sex: profile.sex || "",
      notes: profile.notes || "",
    };
  }

  private formatDateForInput(date?: string | null): string {
    if (!date) return "";
    const match = String(date).match(/(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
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

  private average(values: number[]): number | null {
    if (values.length === 0) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  private formatNumber(value: number): string {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }

  private formatDate(date: string): string {
    const parsed = this.parseCalendarDate(date);
    if (Number.isNaN(parsed.getTime())) return "Sin fecha";
    return new Intl.DateTimeFormat("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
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
