import {startCalculator} from './calculator-start.js?v=20261127-half-percent';
import {browserProfileIO} from './profiles.js';
await startCalculator(browserProfileIO(localStorage));
