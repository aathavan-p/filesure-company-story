# Tarangini Packaging Private Limited

The supplied fictional dataset contains 19 rows and 18 distinct filing IDs. Nine financial years span FY 2016–17 through FY 2024–25. Eight have accounts. The figures below are expected results for testing the implementation.

## Financial series

Values are in ₹ lakh. Margin is reported profit divided by revenue, rounded for display. The source calls the field `profit` and does not specify profit after tax.

| FY | Accounts | Revenue | Profit | Margin |
|---|---|---:|---:|---:|
| 2016–17 | S1014 | 18.40 | −3.10 | −16.85% |
| 2017–18 | S1042 | 96.40 | 4.10 | 4.25% |
| 2018–19 | S1081 | 214.70 | 18.20 | 8.48% |
| 2019–20 | S1129 | 198.30 | −22.60 | −11.40% |
| 2020–21 | Missing | — | — | — |
| 2021–22 | S1171, revised | 412.90 | 29.80 | 7.22% |
| 2022–23 | S1204 | 638.00 | 54.00 | 8.46% |
| 2023–24 | S1239, unit needs review | 8.91 | 0.77 | 8.64% |
| 2024–25 | S1266 | 1,124.60 | 102.30 | 9.10% |

## Implementation and review decisions

- Preserve the input rows and source positions. Parse ISO dates and explicit DD/MM/YYYY dates before comparing records. S1081 appears twice with equivalent dates and identical values. Count it once. If the same ID has conflicting content, surface the conflict.
- Convert each declared unit to rupees before calculations. One lakh is 100,000 rupees and one crore is 10,000,000 rupees. Round only for display.
- S1171 explicitly revises S1166. The revision adds ₹10 lakh to revenue and reduces profit by ₹1.70 lakh. Retain both records in the evidence view and use S1171 in the financial series.
- S1239 reports revenue of ₹8.91 lakh between ₹638 lakh and ₹1,124.60 lakh. The next year would imply a 126-fold increase. A unit error is possible. Keep the declared values visible with a warning, avoid an inferred correction and suppress headline growth rates for both affected comparisons. Label the alternative comparison clearly as two years from FY 2022–23 to FY 2024–25. Revenue rose 76.3% and profit rose 89.4% over that period.
- S1190 records repayment on 30 June 2019. S1102 records registration on 20 January 2020. Both name Sample Bank and ₹1.20 crore. Without a common loan identifier, show both dates and flag the sequence. Leave the outstanding balance unknown.
- FY 2020–21 has no accounts in this file. Show a chart gap and skip year-over-year comparisons across it. Keep the director changes visible. Annual returns appear only for FY 2016–17, 2017–18 and 2022–23. Do not infer noncompliance or carry shareholder counts forward.
- Use the stated financial year for accounts and returns. For undated financial periods on corporate events, group by the April–March year of the filing date and label it as a filing date. Sort explicitly. Do not infer effective dates or causation.

## Corporate timeline checks

| FY | Evidence |
|---|---|
| 2016–17 | S1001 records incorporation on 11 July 2016 with Meera Joshi, Arvind Rao and ₹1 lakh capital. S1015 reports two shareholders. |
| 2017–18 | S1043 reports two shareholders. First reported profit. |
| 2018–19 | S1077 records ₹45 lakh raised through 15,000 shares on 15 February 2019. |
| 2019–20 | S1190 and S1102 show the loan date discrepancy. Accounts show a loss. |
| 2020–21 | S1130 and S1131 record Arvind Rao leaving and Farah Khan joining on 2 December 2020. |
| 2021–22 | Revised accounts show a profit. The exact year of recovery is unknown. |
| 2022–23 | S1205 reports five shareholders. The timing of the increase is unknown. |
| 2023–24 | Show a visible unit warning beside the reported amounts. |
| 2024–25 | Highest reported revenue and profit in the supplied series. |
