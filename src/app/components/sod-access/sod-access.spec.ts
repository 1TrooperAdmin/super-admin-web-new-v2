import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SodAccess } from './sod-access';

describe('SodAccess', () => {
  let component: SodAccess;
  let fixture: ComponentFixture<SodAccess>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SodAccess],
    }).compileComponents();

    fixture = TestBed.createComponent(SodAccess);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
