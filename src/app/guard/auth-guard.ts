import { CanActivateFn } from '@angular/router';

const USER_KEY = 'auth-user';

export const authGuard: CanActivateFn = () => {
  return !!window.sessionStorage.getItem(USER_KEY);
};
