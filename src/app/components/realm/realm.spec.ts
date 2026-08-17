import { TestBed } from '@angular/core/testing';

import { Realm } from './realm';

describe('Realm', () => {
  let service: Realm;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Realm);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
