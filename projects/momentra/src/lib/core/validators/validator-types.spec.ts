import { FormControl } from '@angular/forms';
import { DateTime } from 'luxon';
import { LuxonDateAdapter } from '../../../../luxon/luxon-date-adapter';
import { MomentraValidators } from './momentra-validators';

/**
 * A bound of another date type used to compile and was then ignored, so every value was valid. Each
 * `@ts-expect-error` below fails the build of this file if the wrong type is accepted again.
 */
describe('MomentraValidators types', () => {
  const luxon = new LuxonDateAdapter({ zone: 'UTC' });
  const dateTime = luxon.create(2030, 0, 1);

  it('rejects bounds that are not dates of the adapter', () => {
    const wrong = () => [
      // @ts-expect-error a string is not a Date
      MomentraValidators.minDate('2030-01-01'),
      // @ts-expect-error a timestamp is not a Date
      MomentraValidators.maxDate(0),
      // @ts-expect-error a lazy bound must return a Date too
      MomentraValidators.minDate(() => '2030-01-01'),
      // @ts-expect-error Luxon values need the Luxon adapter
      MomentraValidators.minDate(dateTime),
      // @ts-expect-error naming the type does not change the adapter in use
      MomentraValidators.minDate<DateTime>(dateTime),
      // @ts-expect-error the Luxon adapter takes DateTime bounds
      MomentraValidators.minDate(new Date(), luxon),
      // @ts-expect-error a string is not a time
      MomentraValidators.minTime('09:00'),
      // @ts-expect-error a string is not a time
      MomentraValidators.maxTime('17:00'),
      // @ts-expect-error the predicate receives a Date
      MomentraValidators.disabledDates((date: DateTime) => date.weekday > 5),
      // @ts-expect-error a string is not a Date
      MomentraValidators.dateRange({ min: '2030-01-01' }),
      // @ts-expect-error the Luxon adapter takes DateTime bounds
      MomentraValidators.dateRange({ max: new Date() }, luxon),
    ];
    expect(wrong).toBeTypeOf('function');
  });

  it('accepts fixed, lazy and empty bounds of the right type', () => {
    const early = new Date(2020, 0, 1);
    const min = new Date(2030, 0, 1);
    for (const validator of [
      MomentraValidators.minDate(min),
      MomentraValidators.minDate(() => min),
      MomentraValidators.minDate(min, undefined, 'instant'),
    ]) {
      expect(validator(new FormControl(early))).toHaveProperty('mtrMinDate');
    }
    expect(MomentraValidators.minDate(null)(new FormControl(early))).toBeNull();
    const earlyLuxon = new FormControl(luxon.create(2020, 0, 1));
    expect(MomentraValidators.minDate(dateTime, luxon)(earlyLuxon)).toHaveProperty('mtrMinDate');
    expect(MomentraValidators.minDate(() => dateTime, luxon)(earlyLuxon)).toHaveProperty('mtrMinDate');
    expect(MomentraValidators.disabledDates((date) => date.year === 2020, luxon)(earlyLuxon)).toHaveProperty('mtrDisabledDate');
    expect(MomentraValidators.disabledDates((date) => date.getFullYear() === 2020)(new FormControl(early))).toHaveProperty('mtrDisabledDate');
  });
});
