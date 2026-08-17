import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class HttpLoaderService {
  private readonly loaderVisible = signal(false);

  readonly isVisible = this.loaderVisible.asReadonly();

  show(): void {
    this.loaderVisible.set(true);
  }

  hide(): void {
    this.loaderVisible.set(false);
  }
}