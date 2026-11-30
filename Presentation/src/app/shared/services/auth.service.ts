import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SIN_AVISO } from '../helpers/interceptors/error.interceptor';
import { RespuestaAccion } from '../models/api.model';
import { CambioPassword, Credenciales, RespuestaLogin, UsuarioSesion } from '../models/auth.model';
import { INICIO_POR_ROL } from '../models/roles';
import { CLAVES_SESION, TokenService } from './token.service';

const API_AUTH = `${environment.apiUrl}/auth`;
const MARGEN_REFRESCO_S = 60;

export type MotivoCierre = 'expirada' | 'otra-sesion' | 'password';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokens = inject(TokenService);

  private readonly usuarioActual = signal<UsuarioSesion | null>(
    this.tokens.haySesion ? this.tokens.usuario : null,
  );
  readonly usuario = this.usuarioActual.asReadonly();
  readonly autenticado = computed(() => this.usuarioActual() !== null);
  readonly rol = computed(() => this.usuarioActual()?.rol_id ?? null);
  readonly rutaInicio = computed(() => {
    const rol = this.rol();
    return rol ? INICIO_POR_ROL[rol] : '/login';
  });

  private refresco$: Observable<string> | null = null;
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    if (this.tokens.haySesion) {
      this.programarRefresco();
    }
    // Si otra pestaña renueva o cierra la sesión, esta toma el mismo estado y no refresca por su cuenta.
    // Se escuchan las tres claves: al cerrar sesión se borran una por una y, cuando llega el aviso del
    // token, las otras dos todavía existen; el aviso de la última ya ve la sesión cerrada.
    window.addEventListener('storage', (evento) => {
      if (evento.key === null || CLAVES_SESION.includes(evento.key)) {
        this.sincronizar();
      }
    });
  }

  // La pantalla de login muestra sus propios errores 401 y 422, por eso se pide SIN_AVISO.
  login(credenciales: Credenciales): Observable<UsuarioSesion> {
    this.limpiarSesion();
    const context = new HttpContext().set(SIN_AVISO, true);
    return this.http.post<RespuestaLogin>(`${API_AUTH}/login`, credenciales, { context }).pipe(
      tap((respuesta) => this.iniciarSesion(respuesta)),
      map((respuesta) => respuesta.usuario),
    );
  }

  // El backend rota el tkRef en cada refresco: dos refrescos a la vez harían fallar el segundo,
  // por eso todas las peticiones comparten el mismo observable mientras está en curso.
  refrescar(): Observable<string> {
    if (this.refresco$) {
      return this.refresco$;
    }
    const id = this.tokens.usuario?.id;
    const tkRef = this.tokens.tkRef;
    if (!id || !tkRef) {
      return throwError(() => new Error('No hay una sesión para renovar.'));
    }
    this.refresco$ = this.http
      .post<RespuestaLogin>(`${API_AUTH}/refresh-session/${id}`, { tkRef })
      .pipe(
        tap((respuesta) => {
          // Si mientras tanto se cerró la sesión, no se revive.
          if (this.tokens.tkRef === tkRef) {
            this.iniciarSesion(respuesta);
          }
        }),
        map((respuesta) => respuesta.token),
        finalize(() => (this.refresco$ = null)),
        shareReplay(1),
      );
    return this.refresco$;
  }

  cerrarSesion(): void {
    if (!this.tokens.haySesion) {
      this.limpiarSesion();
      this.router.navigate(['/login']);
      return;
    }
    this.http
      .delete(`${API_AUTH}/logout`)
      .pipe(
        finalize(() => {
          this.limpiarSesion();
          this.router.navigate(['/login']);
        }),
      )
      .subscribe({ error: () => undefined });
  }

  // Cierre local sin llamar a la API: refresco rechazado, sesión abierta en otro equipo o contraseña cambiada.
  expirarSesion(motivo: MotivoCierre = 'expirada'): void {
    this.limpiarSesion();
    this.router.navigate(['/login'], { queryParams: { [motivo]: 1 } });
  }

  cambiarPassword(datos: CambioPassword): Observable<RespuestaAccion> {
    const context = new HttpContext().set(SIN_AVISO, true);
    return this.http
      .patch<RespuestaAccion>(`${API_AUTH}/password`, datos, { context })
      .pipe(tap(() => this.expirarSesion('password')));
  }

  private iniciarSesion(respuesta: RespuestaLogin): void {
    this.tokens.guardar(respuesta);
    this.usuarioActual.set(respuesta.usuario);
    this.programarRefresco();
  }

  private limpiarSesion(): void {
    clearTimeout(this.temporizador);
    this.tokens.limpiar();
    this.usuarioActual.set(null);
  }

  private programarRefresco(): void {
    clearTimeout(this.temporizador);
    const espera = Math.max(this.tokens.segundosRestantes() - MARGEN_REFRESCO_S, 0) * 1000;
    this.temporizador = setTimeout(() => {
      this.refrescar().subscribe({
        error: (error: unknown) => {
          // Solo un tkRef rechazado termina la sesión; si el servidor no responde, se reintenta con la próxima petición.
          if (error instanceof HttpErrorResponse && error.status === 401) {
            this.expirarSesion();
          }
        },
      });
    }, espera);
  }

  private sincronizar(): void {
    if (this.tokens.haySesion) {
      this.usuarioActual.set(this.tokens.usuario);
      this.programarRefresco();
    } else if (this.usuarioActual()) {
      clearTimeout(this.temporizador);
      this.usuarioActual.set(null);
      this.router.navigate(['/login']);
    }
  }
}
