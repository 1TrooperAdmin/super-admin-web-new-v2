import { Injectable, signal } from '@angular/core';

const USER_KEY = 'auth-user';

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly userSignal = signal<any>(this.readUser());

  private readUser(): any {
    const user = window.sessionStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  }

  clean(): void {
    window.sessionStorage.clear();
    this.userSignal.set(null);
  }

  saveUser(user: any): void {
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    this.userSignal.set(user);
  }

  getUser(): any {
    return this.userSignal();
  }

  isLoggedIn(): boolean {
    return this.userSignal() !== null;
  }
}