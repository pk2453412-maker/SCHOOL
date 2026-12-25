# Salary calculation evidence

The controlled payroll unit fixture uses synthetic amounts and explicitly configured compensation windows:

| Window | Active days | Basic | HRA | Expected gross |
| --- | ---: | ---: | ---: | ---: |
| Dec 1–15 | 15 / 30 | INR 20,000.00 monthly | INR 10,000.00 monthly | INR 15,000.00 |
| Dec 16–30 | 15 / 30 | INR 30,000.00 monthly | INR 10,000.00 monthly | INR 20,000.00 |
| Total | 30 / 30 split across two effective rates | — | — | **INR 35,000.00** |

The test asserts `grossEarningsMinor === 3_500_000n` and net equal to gross when statutory deductions are explicitly reviewed exempt. Another fixture asserts unconfigured statutory rules become `REVIEW_REQUIRED`. Attendance fixture asserts paid leave remains payable and late count does not auto-deduct. These are unit-fixture results only; no statutory percentage or school policy was assumed.
