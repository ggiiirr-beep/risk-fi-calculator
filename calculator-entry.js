import {startCalculator} from './calculator-start.js?v=20261127-ramp-input';
import {browserProfileIO} from './profiles.js';
await startCalculator(browserProfileIO(localStorage));
