import { Component, computed, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import { errorGeneral, erroresDelServidor } from '../../../shared/helpers/errores-formulario';
import { reglaPassword } from '../../../shared/helpers/validadores';
import { AuthService } from '../../../shared/services/auth.service';

interface CambioConConfirmacion {
  actual: string;
  nueva: string;
  confirmacion: string;
}

// Se abre como diálogo desde el menú de la cuenta. Si el cambio sale bien, el backend
// invalida la sesión y AuthService lleva al login con ?password=1.
@Component({
  selector: 'app-cambiar-password',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './cambiar-password.html',
})
export class CambiarPassword {
  private readonly auth = inject(AuthService);
  private readonly dialogo = inject(MatDialogRef<CambiarPassword>);

  protected readonly verPasswords = signal(false);

  private readonly datos = signal<CambioConConfirmacion>({
    actual: '',
    nueva: '',
    confirmacion: '',
  });

  protected readonly formulario = form(
    this.datos,
    (campo) => {
      required(campo.actual, { message: 'Ingrese su contraseña actual.' });
      reglaPassword(campo.nueva);
      validate(campo.nueva, ({ value, valueOf }) =>
        value() && value() === valueOf(campo.actual)
          ? { kind: 'igual', message: 'La nueva contraseña debe ser distinta de la actual.' }
          : undefined,
      );
      required(campo.confirmacion, { message: 'Confirme la nueva contraseña.' });
      validate(campo.confirmacion, ({ value, valueOf }) =>
        value() && value() !== valueOf(campo.nueva)
          ? { kind: 'noCoincide', message: 'Las contraseñas no coinciden.' }
          : undefined,
      );
    },
    {
      submission: {
        action: async (campos): Promise<TreeValidationResult> => {
          const { actual, nueva } = this.datos();
          try {
            await firstValueFrom(this.auth.cambiarPassword({ actual, nueva }));
            this.dialogo.close(true);
            return undefined;
          } catch (error) {
            return erroresDelServidor(error, campos);
          }
        },
      },
    },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));
}
