import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Roles } from './shared/models/roles';
import { TokenService } from './shared/services/token.service';

describe('App (shell)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('sin sesión no muestra la barra ni el menú lateral', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const html: HTMLElement = fixture.nativeElement;
    expect(html.querySelector('mat-toolbar')).toBeNull();
    expect(html.querySelector('nav')).toBeNull();
    expect(html.querySelector('main router-outlet')).not.toBeNull();
  });

  it('con sesión muestra el nombre real del usuario y el menú principal', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    TestBed.inject(TokenService).guardar({
      token: `cabecera.${btoa(JSON.stringify({ sub: 1, exp }))}.firma`,
      tkRef: 'R1',
      expira_en: 3600,
      usuario: { id: 1, username: 'admin', rol_id: Roles.Admin, perfil_id: 1, nombre: 'Ana Rojas' },
    });

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const html: HTMLElement = fixture.nativeElement;
    expect(html.querySelector('.usuario')?.textContent).toContain('Ana Rojas');
    expect(html.querySelector('nav[aria-label="Menú principal"]')).not.toBeNull();
    expect(html.querySelector('button[aria-label="Opciones de la cuenta"]')).not.toBeNull();
  });
});
