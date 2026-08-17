import { Component, inject } from '@angular/core';
import { HttpLoaderService } from './http-loader.service';

@Component({
  selector: 'app-http-loader',
  imports: [],
  templateUrl: './http-loader.html',
  styleUrl: './http-loader.scss'
})
export class HttpLoader {
  protected readonly httpLoaderService = inject(HttpLoaderService);
}