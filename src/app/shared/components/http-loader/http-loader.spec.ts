import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttpLoader } from './http-loader';

describe('HttpLoader', () => {
  let component: HttpLoader;
  let fixture: ComponentFixture<HttpLoader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttpLoader],
    }).compileComponents();

    fixture = TestBed.createComponent(HttpLoader);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
