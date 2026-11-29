import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-error403',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './error403.html',
})
export class Error403 {}
