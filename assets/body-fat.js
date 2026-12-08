const bodyFatForm = document.getElementById('body-fat-form');
const measurementInputs = Array.from(bodyFatForm.querySelectorAll('[data-measure]'));
const bodyFatError = document.getElementById('bf-error');
const bodyFatResults = document.getElementById('bf-results');
const heightHelp = document.getElementById('bf-height-help');
const waistHelp = document.getElementById('bf-waist-help');
const hipGroup = document.getElementById('bf-hip-group');
const convertedValues = new WeakMap();
const poundsToKilograms = 0.45359237;
const inchesToCentimeters = 2.54;
const examples = {
  in: { height: '5′7″', neck: 15, waist: 34, hip: 40, weight: 160 },
  cm: { height: 170, neck: 38, waist: 86, hip: 102, weight: 73 },
};
let inputUnit = bodyFatForm.elements.unit.value;

function imperialLengthInInches(value) {
  const text = value.trim();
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
  return input.type === 'text' ? imperialLengthInInches(input.value) : input.valueAsNumber;
}

function updateBodyFatFields() {
  const female = bodyFatForm.elements.sex.value === 'female';
  hipGroup.hidden = !female;
  bodyFatForm.elements.hip.disabled = !female;
  bodyFatForm.elements.hip.required = female;
  waistHelp.textContent = female ? 'Measure around your natural waist.' : 'Measure around your navel.';
}

function updateBodyFatUnits(nextUnit) {
  const useMetric = nextUnit === 'cm';
  for (const input of measurementInputs) {
    const value = measurementValue(input);
    const isLength = input.dataset.measure === 'length';
    if (isLength) {
      input.type = useMetric ? 'number' : 'text';
      input.inputMode = useMetric ? 'decimal' : 'text';
      if (useMetric) input.step = 'any';
      else input.removeAttribute('step');
    }
    if (Number.isFinite(value)) {
      const factor = isLength ? inchesToCentimeters : poundsToKilograms;
      const converted = useMetric ? value * factor : value / factor;
      input.value = Number(converted.toFixed(2));
      convertedValues.set(input, { displayed: input.value, exact: converted });
    }
    input.placeholder = 'e.g. ' + examples[nextUnit][input.name];
  }
  for (const label of bodyFatForm.querySelectorAll('[data-length-unit]')) {
    label.textContent = nextUnit;
  }
  bodyFatForm.querySelector('[data-height-unit]').textContent = useMetric ? 'cm' : 'ft/in';
  heightHelp.hidden = useMetric;
  if (useMetric) bodyFatForm.elements.height.removeAttribute('aria-describedby');
  else bodyFatForm.elements.height.setAttribute('aria-describedby', heightHelp.id);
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

  const { height, neck, waist, hip, sex, weight } = bodyFatForm.elements;
  const female = sex.value === 'female';
  const invalid = measurementInputs.find(input => {
    if (input.disabled || (!input.required && !input.value && !input.validity.badInput)) return false;
    const value = measurementValue(input);
    return !Number.isFinite(value) || value <= 0;
  });
  if (invalid) {
    const message = invalid === height && inputUnit === 'in'
      ? 'Enter a positive height such as 5′7″ or 67 inches.'
      : 'Enter a positive measurement for ' + invalid.name + '.';
    reportBodyFatError(message, invalid);
    return;
  }

  const circumference = measurementValue(waist) - measurementValue(neck) + (female ? measurementValue(hip) : 0);
  if (circumference <= 0) {
    const message = female
      ? 'Your waist and hip measurements must add up to more than your neck measurement.'
      : 'Your waist measurement must be larger than your neck measurement.';
    reportBodyFatError(message, waist);
    return;
  }

  const lengthScale = inputUnit === 'in' ? inchesToCentimeters : 1;
  const heightLog = Math.log10(measurementValue(height) * lengthScale);
  const circumferenceLog = Math.log10(circumference * lengthScale);
  // Hodgdon and Beckett circumference equations use centimeters.
  const density = female
    ? 1.29579 - 0.35004 * circumferenceLog + 0.22100 * heightLog
    : 1.0324 - 0.19077 * circumferenceLog + 0.15456 * heightLog;
  const percentage = 495 / density - 450;

  if (!Number.isFinite(percentage) || percentage <= 0 || percentage >= 100) {
    reportBodyFatError('These measurements produced an out-of-range estimate. Check the units and measurements.', waist);
    return;
  }

  const percentageMarkup = `<div class="result-box highlight"><span class="result-label">Estimated body fat</span><div id="r-bf" class="result-value">${percentage.toFixed(1)}%</div></div>`;
  const mass = measurementValue(weight);
  const weightUnit = inputUnit === 'in' ? 'lb' : 'kg';
  const fatMass = mass * percentage / 100;
  const massMarkup = Number.isFinite(mass) ? `
    <div class="result-box"><span class="result-label">Estimated fat mass</span><div id="r-bf-fat" class="result-value">${fatMass.toFixed(1)} ${weightUnit}</div></div>
    <div class="result-box"><span class="result-label">Estimated fat-free mass</span><div id="r-bf-lean" class="result-value">${(mass - fatMass).toFixed(1)} ${weightUnit}</div></div>` : '';
  bodyFatResults.innerHTML = `<div class="results-grid">${percentageMarkup}${massMarkup}</div>`;
  bodyFatResults.classList.add('show');
});

updateBodyFatFields();
