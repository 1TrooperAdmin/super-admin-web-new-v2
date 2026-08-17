import { Component, signal } from '@angular/core';
import { Header } from './header/header';
import { Footer } from './footer/footer';
import { AppCommonModule } from '../shared/common.module';

@Component({
  selector: 'app-shell',
  imports: [Header, Footer, AppCommonModule],
  templateUrl: './shell.html',
  styleUrl: './shell.scss'
})
export class Shell {
  shrinkMenu = signal(false);

  shrinkSideNav(val: boolean) {
    this.shrinkMenu.set(val);
  }
}