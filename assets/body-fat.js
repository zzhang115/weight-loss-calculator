const bodyFatForm = document.getElementById('body-fat-form');
const measurementInputs = Array.from(bodyFatForm.querySelectorAll('[data-measure]'));
const bodyFatError = document.getElementById('bf-error');
const bodyFatResults = document.getElementById('bf-results');
const loadExample = document.getElementById('bf-load-example');
const imperialHeightGroup = document.getElementById('bf-height-imperial');
const metricHeightGroup = document.getElementById('bf-height-metric');
const { height, heightFeet, heightInches } = bodyFatForm.elements;
const waistHelp = document.getElementById('bf-waist-help');
const hipGroup = document.getElementById('bf-hip-group');
const convertedValues = new WeakMap();
const poundsToKilograms = 0.45359237;
const inchesToCentimeters = 2.54;
const copyElement = document.getElementById('bf-copy');
const copy = copyElement ? JSON.parse(copyElement.textContent) : {
  example: 'e.g.',
  waistFemale: 'Measure around your natural waist.',
  waistMale: 'Measure around your navel.',
  heightImperial: 'Enter a positive height. With feet filled in, use fewer than 12 inches.',
  heightMetric: 'Enter a positive height in centimeters.',
  measurement: 'Enter a positive measurement for {field}.',
  fields: { neck: 'neck', waist: 'waist', hip: 'hip', weight: 'weight' },
  circumferenceFemale: 'Your waist and hip measurements must add up to more than your neck measurement.',
  circumferenceMale: 'Your waist measurement must be larger than your neck measurement.',
  outOfRange: 'These measurements produced an out-of-range estimate. Check the units and measurements.',
  bodyFat: 'Estimated body fat',
  fatMass: 'Estimated fat mass',
  leanMass: 'Estimated fat-free mass',
};
const decimalOptions = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const decimalFormat = new Intl.NumberFormat(document.documentElement.lang, decimalOptions);
const inputFormat = new Intl.NumberFormat(document.documentElement.lang, {
  maximumFractionDigits: 2,
  useGrouping: false,
});
const percentageFormat = new Intl.NumberFormat(document.documentElement.lang, {
  ...decimalOptions,
  style: 'percent',
});
const examples = {
  in: { neck: 15, waist: 34, hip: 40, weight: 160 },
  cm: { neck: 38, waist: 86, hip: 102, weight: 73 },
};
let inputUnit = bodyFatForm.elements.unit.value;
let exactImperialHeight;

function imperialLengthInInches(value) {
  const text = value.trim().replace(',', '.');
  const feetAndInches = text.match(/^(\d+)\s*(?:['‘’′]|ft)\s*(?:(\d+(?:\.\d+)?|\.\d+)\s*(?:["“”″]|in)?)?$/i);
  if (feetAndInches) {
    const inches = Number(feetAndInches[2] ?? 0);
    return inches < 12 ? Number(feetAndInches[1]) * 12 + inches : NaN;
  }
  const totalInches = text.match(/^(-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*(?:["“”″]|in)?$/i);
  return totalInches ? Number(totalInches[1]) : NaN;
}

function measurementValue(input) {
  const converted = convertedValues.get(input);
  if (converted?.displayed === input.value) return converted.exact;
  if (input.type === 'number') return input.valueAsNumber;

  const value = input.value.trim().replace(',', '.');
  return /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ? Number(value) : NaN;
}

function setConvertedValue(input, value) {
  if (!Number.isFinite(value)) {
    input.value = '';
    convertedValues.delete(input);
    return;
  }
  input.value = input.type === 'text' ? inputFormat.format(value) : Number(value.toFixed(2));
  convertedValues.set(input, { displayed: input.value, exact: value });
}

function readImperialHeight() {
  if (exactImperialHeight !== undefined) return exactImperialHeight;
  if ((!heightFeet.value && !heightInches.value) || heightFeet.validity.badInput || heightInches.validity.badInput) return NaN;

  const feet = heightFeet.value ? heightFeet.valueAsNumber : 0;
  const inches = heightInches.value ? measurementValue(heightInches) : 0;
  if (!Number.isInteger(feet) || feet < 0 || !Number.isFinite(inches) || inches < 0 || (heightFeet.value && inches >= 12)) return NaN;
  return feet * 12 + inches;
}

function setImperialHeight(inches) {
  if (!Number.isFinite(inches) || inches < 0) {
    heightFeet.value = '';
    heightInches.value = '';
    exactImperialHeight = undefined;
    return;
  }
  const displayed = Number(inches.toFixed(2));
  heightFeet.value = Math.floor(displayed / 12);
  const remainingInches = Number((displayed % 12).toFixed(2));
  heightInches.value = heightInches.type === 'text' ? inputFormat.format(remainingInches) : remainingInches;
  exactImperialHeight = inches;
}

function updateBodyFatFields() {
  const female = bodyFatForm.elements.sex.value === 'female';
  hipGroup.hidden = !female;
  bodyFatForm.elements.hip.disabled = !female;
  bodyFatForm.elements.hip.required = female;
  waistHelp.textContent = female ? copy.waistFemale : copy.waistMale;
}

function updateBodyFatUnits(nextUnit) {
  const useMetric = nextUnit === 'cm';
  if (useMetric) setConvertedValue(height, readImperialHeight() * inchesToCentimeters);
  else setImperialHeight(measurementValue(height) / inchesToCentimeters);
  metricHeightGroup.hidden = !useMetric;
  height.disabled = !useMetric;
  imperialHeightGroup.hidden = useMetric;
  imperialHeightGroup.disabled = useMetric;

  for (const input of measurementInputs) {
    const value = measurementValue(input);
    if (Number.isFinite(value)) {
      const factor = input.dataset.measure === 'length' ? inchesToCentimeters : poundsToKilograms;
      setConvertedValue(input, useMetric ? value * factor : value / factor);
    }
    input.placeholder = copy.example + ' ' + examples[nextUnit][input.name];
  }
  for (const label of bodyFatForm.querySelectorAll('[data-length-unit]')) {
    label.textContent = nextUnit;
  }
  for (const suffix of bodyFatForm.querySelectorAll('[data-inch-symbol]')) {
    suffix.hidden = useMetric;
  }
  bodyFatForm.querySelector('[data-weight-unit]').textContent = useMetric ? 'kg' : 'lb';
  inputUnit = nextUnit;
}

function clearBodyFatOutput() {
  bodyFatError.hidden = true;
  bodyFatResults.classList.remove('show');
  bodyFatResults.replaceChildren();
}

function reportBodyFatError(message, input) {
  bodyFatError.textContent = message;
  bodyFatError.hidden = false;
  input.focus();
}

bodyFatForm.addEventListener('input', event => {
  convertedValues.delete(event.target);
  if (event.target === heightFeet || event.target === heightInches) exactImperialHeight = undefined;
  clearBodyFatOutput();
});

bodyFatForm.addEventListener('paste', event => {
  const input = event.target;
  const imperialHeight = input === heightFeet || input === heightInches;
  if (inputUnit !== 'in' || (!imperialHeight && input.dataset.measure !== 'length')) return;
  const text = event.clipboardData?.getData('text/plain') ?? '';
  if (!/['‘’′"“”″]|(?:ft|in)\b/i.test(text)) return;

  const inches = imperialLengthInInches(text);
  if (!Number.isFinite(inches) || inches < 0) return;
  event.preventDefault();
  if (imperialHeight) setImperialHeight(inches);
  else {
    input.value = input.type === 'text' ? String(inches).replace('.', ',') : inches;
    convertedValues.delete(input);
  }
  clearBodyFatOutput();
});

bodyFatForm.addEventListener('change', event => {
  if (event.target.name === 'unit' && event.target.value !== inputUnit) {
    updateBodyFatUnits(event.target.value);
  }
  if (event.target.name === 'sex') updateBodyFatFields();
});

bodyFatForm.addEventListener('submit', event => {
  event.preventDefault();
  clearBodyFatOutput();

  const { neck, waist, hip, sex, weight } = bodyFatForm.elements;
  const imperial = inputUnit === 'in';
  const heightValue = imperial ? readImperialHeight() : measurementValue(height);
  if (!Number.isFinite(heightValue) || heightValue <= 0) {
    const message = imperial ? copy.heightImperial : copy.heightMetric;
    reportBodyFatError(message, imperial ? heightFeet : height);
    return;
  }

  const female = sex.value === 'female';
  const invalid = measurementInputs.find(input => {
    if (input.disabled || (!input.required && !input.value && !input.validity.badInput)) return false;
    const value = measurementValue(input);
    return !Number.isFinite(value) || value <= 0;
  });
  if (invalid) {
    reportBodyFatError(copy.measurement.replace('{field}', copy.fields[invalid.name]), invalid);
    return;
  }

  const circumference = measurementValue(waist) - measurementValue(neck) + (female ? measurementValue(hip) : 0);
  if (circumference <= 0) {
    const message = female ? copy.circumferenceFemale : copy.circumferenceMale;
    reportBodyFatError(message, waist);
    return;
  }

  const lengthScale = imperial ? inchesToCentimeters : 1;
  const heightLog = Math.log10(heightValue * lengthScale);
  const circumferenceLog = Math.log10(circumference * lengthScale);
  // Hodgdon and Beckett circumference equations use centimeters.
  const density = female
    ? 1.29579 - 0.35004 * circumferenceLog + 0.22100 * heightLog
    : 1.0324 - 0.19077 * circumferenceLog + 0.15456 * heightLog;
  const percentage = 495 / density - 450;

  if (!Number.isFinite(percentage) || percentage <= 0 || percentage >= 100) {
    reportBodyFatError(copy.outOfRange, waist);
    return;
  }

  const percentageMarkup = `<div class="result-box highlight"><span class="result-label">${copy.bodyFat}</span><div id="r-bf" class="result-value">${percentageFormat.format(percentage / 100)}</div></div>`;
  const mass = measurementValue(weight);
  const weightUnit = inputUnit === 'in' ? 'lb' : 'kg';
  const fatMass = mass * percentage / 100;
  const massMarkup = Number.isFinite(mass) ? `
    <div class="result-box"><span class="result-label">${copy.fatMass}</span><div id="r-bf-fat" class="result-value">${decimalFormat.format(fatMass)} ${weightUnit}</div></div>
    <div class="result-box"><span class="result-label">${copy.leanMass}</span><div id="r-bf-lean" class="result-value">${decimalFormat.format(mass - fatMass)} ${weightUnit}</div></div>` : '';
  bodyFatResults.innerHTML = `<div class="results-grid">${percentageMarkup}${massMarkup}</div>`;
  bodyFatResults.classList.add('show');
});

updateBodyFatFields();

if (loadExample) {
  loadExample.addEventListener('click', () => {
    const { neck, waist, sex, weight } = bodyFatForm.elements;
    const imperial = inputUnit === 'in';
    const scale = imperial ? 1 : inchesToCentimeters;
    const exampleHeightInches = 5 * 12 + 7;

    if (imperial) setImperialHeight(exampleHeightInches);
    else setConvertedValue(height, exampleHeightInches * scale);
    setConvertedValue(neck, 15 * scale);
    setConvertedValue(waist, 34 * scale);
    weight.value = '';
    convertedValues.delete(weight);
    sex.value = 'male';
    updateBodyFatFields();

    bodyFatForm.requestSubmit();
    bodyFatResults.focus({ preventScroll: true });
    bodyFatResults.scrollIntoView({ block: 'center' });
  });
  loadExample.hidden = false;
}
