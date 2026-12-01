// Get the current month using Bangladesh time
export function getCurrentDhakaMonth(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;

  const month = parts.find((part) => part.type === "month")?.value;

  return `${year}-${month}`;
}

// Get actual calendar days in a month
export function getDaysInMonth(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

// Round salary to 2 decimal places
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// Calculate daily salary and overtime hourly rate
export function calculateEmployeeSalaryRates(
  monthlySalary: number,
  month: string,
) {
  const daysInMonth = getDaysInMonth(month);

  // Monthly salary divided by actual days in the month
  const dailySalary = roundMoney(monthlySalary / daysInMonth);

  // Daily salary divided by 9 working hours
  const overtimeHourlyRate = roundMoney(dailySalary / 9);

  return {
    daysInMonth,
    dailySalary,
    overtimeHourlyRate,
  };
}
