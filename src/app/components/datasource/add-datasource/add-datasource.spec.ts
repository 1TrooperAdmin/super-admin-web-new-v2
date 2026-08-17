import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddDatasource } from './add-datasource';

describe('AddDatasource', () => {
  let component: AddDatasource;
  let fixture: ComponentFixture<AddDatasource>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddDatasource],
    }).compileComponents();

    fixture = TestBed.createComponent(AddDatasource);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
