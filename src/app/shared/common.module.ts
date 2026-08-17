import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { PrimeNgModule } from './primeng.module';

export const AppCommonModule = [
  CommonModule,
  RouterModule,
  FormsModule,
  ReactiveFormsModule,
  ...PrimeNgModule,
];