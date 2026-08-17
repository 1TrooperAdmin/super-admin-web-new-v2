import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddRealm } from './add-realm';

describe('AddRealm', () => {
  let component: AddRealm;
  let fixture: ComponentFixture<AddRealm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddRealm],
    }).compileComponents();

    fixture = TestBed.createComponent(AddRealm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
