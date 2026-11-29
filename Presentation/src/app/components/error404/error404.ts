import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-error404',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './error404.html',
})
export class Error404 {}
