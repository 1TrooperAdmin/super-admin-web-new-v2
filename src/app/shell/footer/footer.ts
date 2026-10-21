import { Component } from '@angular/core';
import { AppCommonModule } from '../../shared/common.module';

@Component({
  selector: 'app-footer',
  imports: [AppCommonModule],
  templateUrl: './footer.html',
  styleUrl: './footer.scss'
})
export class Footer {

  copyrightTxt = `Copyrights © ${new Date().getFullYear()}, 1Trooper. All Rights Reserved`;
  
}