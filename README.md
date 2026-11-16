# Risk FI Calculator

An entirely browser-based planning tool for the transition from flexible investment withdrawals to a selected financial-independence threshold.

**Live site:** https://ggiiirr-beep.github.io/risk-fi-calculator/

## Features

- **Risk-Based Guardrails**: calculate starting withdrawals at different modeled confidence targets, then simulate withdrawal rules on identical historical market paths. Shared assets/cash and FI goals, optional confidence ramps, custom volatility, and explicit U.S.-stock-history limitations. See [methodology](GUARDRAIL_METHOD.md).

- Five questions: how much can I withdraw, how much do I need invested, when will I reach Traditional FI, what return do I need, and check my plan. Time results combine years, date, and age. Additional engine solvers remain available internally.
- Check a fixed plan against a desired date. A missed date shows the later projected FI date and extends the chart. Unfunded or unreachable plans are explicitly reported.
- Separate invested assets and cash, nominal/real returns and displays, three cash strategies, temporary income, and beginning/end-of-year withdrawals.
- Interactive, keyboard-accessible portfolio, withdrawal, and scenario charts; detailed annual cash flows.
- Seeded Monte Carlo in a worker, with spending cuts, withdrawal stops, income interventions, and separate depletion/unfunded-spending outcomes.
- Named local profiles with automatic saving, responsive layouts, light/dark themes.
- Ramp Fi: independent income and optional spending ramps with shared shape sliders, draggable yearly points and amount fields. Constant spending remains the default; both curves use today’s dollars and preserve the separate Traditional FI goal.

## Run and test

Requires Node.js 20 or newer. There are no package dependencies.

```sh
npm start       # http://127.0.0.1:4173
npm test        # financial-model checks, including independent annuity formulas
npm run build   # optional static artifact in dist/
```

GitHub Pages can serve the repository root directly from `main`. All application references are relative, so project subpaths work without configuration.

## Structure

- `finance.js`: pure financial engine, solvers, Monte Carlo, annual check-in.
- `finance.test.js`: independent formula benchmarks and behavior tests.
- `app.js`: interface, charts, local persistence, and worker orchestration.
- `risk-worker.js`: off-main-thread simulation.
- `index.html`, `styles.css`, `favicon.svg`: presentation.

## Main calculator model conventions

Amounts are real dollars internally. Real returns use the Fisher conversion. End-of-year withdrawals are the default. Partial final periods use compounded fractional returns and prorated spending. Temporary income is prorated to the portion of its earning window inside the period. Income above spending is invested.

Cash first uses available cash above a real-dollar minimum. The downturn buffer selects cash when a period's real investment return is negative. Beginning-of-year buffering therefore assumes knowledge of that period's return; this idealization is disclosed in the interface. Cash never replenishes automatically. FI excludes cash.

The solver varies linked targets and spending-linked cash on every iteration. Time search stops at 100 years. Monetary solution bounds are $1B annual spending/income and $100B initial investments. Required real return is bracketed from -95% to 500%. Unfunded cash flows fail feasibility rather than creating negative asset balances.

Simulations use independent lognormal gross returns calibrated to the arithmetic mean and standard deviation of annual simple real returns. They use a repeatable seed, constant cash yield and inflation, and no asset correlations or historical regimes. Rules evaluate starting balances, reset annually, and do not lower the original FI target. Success on the target date requires all prior spending to have been funded.

The app does not guarantee financial safety. Returns should be entered after fees and tax drag; spending should include withdrawal taxes; earned income is after tax. It does not model account-specific taxes. See the in-app “How it works” tab for details.

## Privacy

Financial inputs stay in the browser. There are no analytics, account services, or API calls carrying financial data. Fonts load from Google Fonts with system fallbacks. Browser storage can be cleared by the browser/user, which removes locally saved plans.

## Withdrawal inputs

Annual withdrawals means the amount needed from investments and cash after existing earnings. Optional additional income offsets only income not already reflected in those withdrawals, during the selected years; any excess is invested. The engine retains its legacy `spending` key for saved-plan compatibility. Dollar inputs display thousands separators while retaining numeric values for calculations.

Risk FI and Traditional FI annual withdrawals are always visible as separate inputs. Traditional FI withdrawals divided by the FI rate determine the target; Risk FI withdrawals drive projected cash flows and cash runway. A custom target overrides both. Older linked plans initialize the Traditional FI input from their Risk FI amount, preserving the entered target.

## Percentage withdrawals

Risk FI withdrawals can be entered in dollars or as a percentage. Percentage defaults to starting investments: the initial dollar amount stays constant in real terms. The alternate annual basis applies the rate to each year's opening investment balance, before additional income, cash allocation, and guardrails. Partial years prorate withdrawals. Traditional FI targets remain independent, and cash-years reserves use the initial withdrawal amount. All primary solvers and Monte Carlo support both percentage bases; withdrawal rate searches cover 0–100%. Annual check-in accepts current withdrawals in dollars. Dollar entries, percentage entries, and the selected basis are preserved independently.

## Guardrail simulator files

`guardrails.js` is the pure simulation engine; `guardrails-worker.js` runs it off the main thread; `guardrails-ui.js` renders controls, metrics and charts. `guardrail-history.js` bundles documented numeric source facts. `scripts/extract-guardrail-history.py` reproduces the data extract from the source workbook. Guardrail assumptions are saved separately from the existing calculator. The cash, timing and probability conventions for this tab are documented in [GUARDRAIL_METHOD.md](GUARDRAIL_METHOD.md).

## Finding the tools

- **Your plan:** solve a planning question; compare return scenarios or open the advanced variable-return simulator.
- **Withdrawal rules:** compare probability-based withdrawal strategies. Use **Use my plan** to copy solved amounts explicitly; cash is included in the comparison's starting balance. The transfer explains unsupported plan features.
- **Help:** brief explanations first; full methodology remains available in expandable sections.

Existing browser storage keys and entered numbers are retained. The current guardrail check runs independently of the full outer simulation comparison.

## Validation review

Run `npm run validate:guardrails` for the independent cash/inflation ledger and paired five-year sequence sensitivity study. See [results and limitations](validation/guardrails-review.md). The normal regression suite remains `npm test`.

## Simplified main form

Choose years from now or target age (with current age). Enter return before inflation and inflation separately. Cash reserve settings are visible in the form. FI withdrawals divided by the FI rate define the target; there is no custom target, additional-income schedule or withdrawal-timing control. Withdrawals occur at year-end. `plan-settings.js` converts saved real returns and custom goals without changing their equivalent values, and disables retired income/timing settings. Saved historical baselines retain their original assumptions.

### Main calculator, October 14 update
Inputs and FI targets are in today’s dollars. Display projections in today’s or future dollars without changing calculations. FI uses investments plus cash. Dollar withdrawals can rise with inflation or remain fixed in nominal dollars; annual-portfolio percentages follow opening investments. The lifetime projection switches to Traditional FI withdrawals at FI and continues for the chosen extension (100-year cap). Return scenarios retain Risk FI withdrawals throughout for comparison. The separate guardrail model is unchanged and still uses its documented investment-based target; its next update is deferred.

### Connected guardrails (20261014-6)
Your plan and Risk-Based Guardrails now share solved inputs automatically. Guardrails supports reaching FI by a deadline or funding retirement with a minimum ending balance, confidence ramps, historical block sampling and real/nominal projections. See [methodology](GUARDRAIL_METHOD.md) for precise goal definitions, cash-policy differences and model limitations. Run `node scripts/validate-connected-guardrails.mjs` for the connected-model validation fixtures.

The current-position withdrawal check is removed from the interface (20261014-8), including its cards in comparison results. Internal numerical helpers remain for regression testing.

### Two-step guardrails (20261014-25)
Starting withdrawals are solved from confidence targets, preserving entered assets and cash. Unattainable targets remain explicit. Simulations start at those calculated amounts and summarize observed success, withdrawals, cut likelihood/severity and zero-withdrawal periods, with fixed/zero references on the same paths. Custom historical volatility is a calibrated positive-gross-return transformation, not unchanged historical data. All data is U.S. stock/inflation history; model probabilities are not guarantees.

### Calculator routes

Calculator pages live under `purpose-fi/`, including `your-numbers/`, `risk-fi/`, `gap-fi/`, `ramp-fi/`, `coast-fi/`, `traditional-fi/`, `compare-paths/` and `help/`. Legacy calculator.html hash links are upgraded in the browser. Risk-Based Guardrails is unlisted at `purpose-fi/risk-based-guardrails/`; its implementation is retained.

After editing calculator.html, run `node scripts/generate-routes.mjs` (also run by `npm run build`) and commit the generated route shells. GitHub Pages serves these files from the repository root, so direct visits and refreshes do not depend on server rewrites.

## iOS app

Purpose Fi also has a Capacitor iOS project using the same calculator source.
Run `npm run ios:sync`, then `npm run ios:open`. See [iOS build and testing](mobile/README.md)
for local storage, simulator setup, release boundaries and later Android support.

## Profiles

The website and app share automatically saved profiles. Create or select a name,
then edit normally. Manage profiles contains Rename, Reset this profile, Delete
this profile, and Delete all profiles and data. Reset and both deletion actions
require confirmation. Browser and app profiles are independent; there is no sync.
For a static build without refreshing the unrelated podcast snapshot, use
`PURPOSE_FI_SKIP_FEED_REFRESH=1 npm run build`.
