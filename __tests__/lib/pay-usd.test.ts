import { fxRateMapFromRows, usdEquivalentForVisiblePay } from "@/lib/fx";
import {
  latestPayByEmployee,
  usdPayForDirectory,
  visibleCustomReportFields,
} from "@/lib/pay-usd";

describe("USD equivalent helpers", () => {
  const rates = fxRateMapFromRows([
    { currency: "USD", cadPerUnit: 1.4, rateDate: "2026-11-20", source: "Bank of Canada" },
    { currency: "INR", cadPerUnit: 0.014, rateDate: "2026-11-20", source: "Bank of Canada" },
  ]);

  test("strips compensation fields without compensation access", () => {
    expect(
      visibleCustomReportFields(["firstName", "payRate", "payRateUsd"], false)
    ).toEqual(["firstName"]);
    expect(
      visibleCustomReportFields(["firstName", "payRate"], true)
    ).toEqual(["firstName", "payRate"]);
  });

  test("picks the latest synthetic pay row per employee", () => {
    const latest = latestPayByEmployee([
      { id: 1, employeeId: 9, effectiveDate: "2024-01-01" },
      { id: 2, employeeId: 9, effectiveDate: "2025-06-01" },
      { id: 3, employeeId: 8, effectiveDate: "2025-01-01" },
    ]);
    expect(latest.get(9)?.id).toBe(2);
    expect(latest.get(8)?.id).toBe(3);
  });

  test("USD toggle does not convert when hidden or when toggle is off", () => {
    expect(
      usdPayForDirectory({
        visible: false,
        showUsd: true,
        amount: 140000,
        currency: "CAD",
        rates,
      })
    ).toBeNull();
    expect(
      usdPayForDirectory({
        visible: true,
        showUsd: false,
        amount: 140000,
        currency: "CAD",
        rates,
      })
    ).toBeNull();
    const usd = usdEquivalentForVisiblePay({
      visible: true,
      amount: 140000,
      currency: "CAD",
      rates,
    });
    expect(usd?.amountUsd).toBe(100000);
    expect(usd?.rateDate).toBe("2026-11-20");
  });
});
