import { Component, DestroyRef, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { AuthService } from "@core/services/auth.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: "./login.component.html",
  styleUrls: ["./login.component.scss"],
})
export class LoginComponent {
  dni = "";
  password = "";
  errorMessage = "";
  isSubmitting = false;
  registerQueryParams: { as: "doctor" } | null = null;
  private destroyRef = inject(DestroyRef);

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    const loginAs = this.route.snapshot.queryParamMap.get("as");
    this.registerQueryParams = loginAs === "doctor" ? { as: "doctor" } : null;
  }

  get isFormValid(): boolean {
    return this.dni.trim().length > 0 && this.password.length > 0;
  }

  onSubmit(): void {
    if (!this.isFormValid || this.isSubmitting) return;

    this.errorMessage = "";
    this.isSubmitting = true;
    const dni = this.dni.trim();

    this.authService
      .login(dni, this.password)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          const destination =
            this.authService.getRole()() === "ADMIN"
              ? "/admin/patients"
              : "/calendar";
          this.router.navigate([destination]);
        },
        error: (err) => {
          console.error("Login error", err);
          this.errorMessage = this.getLoginErrorMessage(err);
          this.isSubmitting = false;
        },
      });
  }

  private getLoginErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      return "No existe un usuario con ese DNI o la contraseña no es correcta";
    }

    const apiMessage =
      typeof err === "object" &&
      err !== null &&
      "error" in err &&
      typeof err.error === "object" &&
      err.error !== null &&
      "error" in err.error &&
      typeof err.error.error === "string"
        ? err.error.error
        : "";

    return apiMessage || "No existe un usuario con ese DNI o la contraseña no es correcta";
  }
}
