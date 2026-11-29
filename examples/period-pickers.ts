import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecadePickerComponent, MonthPickerComponent, YearPickerComponent } from '@momentra/angular';

@Component({
  selector: 'app-period-pickers',
  imports: [FormsModule, MonthPickerComponent, YearPickerComponent, DecadePickerComponent],
  template: `
    <mtr-month-picker [(ngModel)]="month" ariaLabel="Billing month" showToday />
    <mtr-year-picker [(ngModel)]="year" ariaLabel="Tax year" showToday="false" />
    <mtr-decade-picker [(ngModel)]="decade" ariaLabel="Decade" [showToday]="false" />
  `,
})
export class PeriodPickersExample {
  month: Date | null = null;
  year: Date | null = null;
  decade: Date | null = null;
}
