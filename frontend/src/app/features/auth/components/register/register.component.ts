import { Component, DestroyRef, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { AuthService } from "@core/services/auth.service";

type RegisterRole = "PACIENTE" | "DOCTOR";

@Component({
  selector: "app-register",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: "./register.component.html",
  styleUrls: ["./register.component.scss"],
})
export class RegisterComponent {
  dni = "";
  fullName = "";
  email = "";
  licenseNumber = "";
  password = "";
  confirmPassword = "";
  errorMessage = "";
  isSubmitting = false;
  registerRole: RegisterRole = "PACIENTE";
  private destroyRef = inject(DestroyRef);

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    const registerAs = this.route.snapshot.queryParamMap.get("as");
    this.registerRole = registerAs === "doctor" ? "DOCTOR" : "PACIENTE";
  }

  get isDoctorRegister(): boolean {
    return this.registerRole === "DOCTOR";
  }

  get title(): string {
    return this.isDoctorRegister
      ? "Crear Cuenta de Doctor"
      : "Crear Cuenta de Paciente";
  }

  get loginQueryParams(): { as: "doctor" } | null {
    return this.isDoctorRegister ? { as: "doctor" } : null;
  }

  get isFormValid(): boolean {
    return (
      this.dni.trim().length > 0 &&
      this.fullName.trim().length > 0 &&
      this.password.length > 0 &&
      this.password === this.confirmPassword &&
      (!this.isDoctorRegister || this.licenseNumber.trim().length > 0)
    );
  }

  onSubmit(): void {
    if (!this.isFormValid || this.isSubmitting) return;

    this.errorMessage = "";
    this.isSubmitting = true;

    this.authService
      .register(
        this.dni.trim(),
        this.password,
        this.fullName.trim(),
        this.email.trim() || undefined,
        this.registerRole,
        this.isDoctorRegister ? this.licenseNumber.trim() : undefined,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          this.router.navigate(["/calendar"]);
        },
        error: (err) => {
          console.error("Register error", err);
          this.errorMessage =
            err?.error?.error || "No se pudo completar el registro";
          this.isSubmitting = false;
        },
      });
  }
}
