// ── Utilities ─────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const numVal = id => parseFloat($(id)?.value) || 0;
const strVal = id => $(id)?.value || '';

// Global store for cross-tool pre-fill
const _state = {};

// Debounced auto-calc for TDEE
let _tdeeTimer;
function scheduleTDEE() {
  clearTimeout(_tdeeTimer);
  _tdeeTimer = setTimeout(() => {
    const imperial = document.querySelector('.tdee-imperial').style.display !== 'none';
    const age = numVal('tdee-age');
    const wt = imperial ? numVal('tdee-weight-lb') : numVal('tdee-weight-kg');
    const ht = imperial ? numVal('tdee-height-ft') : numVal('tdee-height-cm');
    if (age >= 15 && wt > 0 && ht > 0) calcTDEE();
  }, 450);
}

function setUnit(prefix, mode, btn) {
  btn.parentElement.querySelectorAll('.unit-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  btn.parentElement.dataset.unit = mode;
  document.querySelectorAll(`.${prefix}-imperial`).forEach(el => el.style.display = mode === 'imperial' ? '' : 'none');
  document.querySelectorAll(`.${prefix}-metric`).forEach(el => el.style.display = mode === 'metric' ? '' : 'none');
}

function showResults(id) {
  const el = $(id);
  el.classList.add('show');
  el.style.display = 'block';
}

// ── TDEE ──────────────────────────────────────────────────────
function calcTDEE() {
  const age = numVal('tdee-age');
  const sex = strVal('tdee-sex');
  const act = parseFloat(strVal('tdee-activity'));

  // detect unit mode
  const imperial = document.querySelector('.tdee-imperial').style.display !== 'none';
  let weightKg, heightCm;
  if (imperial) {
    weightKg = numVal('tdee-weight-lb') * 0.453592;
    heightCm = numVal('tdee-height-ft') * 30.48;
  } else {
    weightKg = numVal('tdee-weight-kg');
    heightCm = numVal('tdee-height-cm');
  }

  if (!age || !weightKg || !heightCm) return;

  // Mifflin-St Jeor
  const bmrMS = sex === 'male'
    ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
    : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;

  // Harris-Benedict (revised Roza & Shizgal 1984)
  const bmrHB = sex === 'male'
    ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age
    : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.330 * age;

  const tdee = Math.round(bmrMS * act);

  $('r-bmr').textContent   = Math.round(bmrMS);
  $('r-tdee').textContent  = tdee;
  $('r-mild').textContent  = tdee - 250;
  $('r-mod').textContent   = tdee - 500;
  $('r-agg').textContent   = tdee - 750;
  $('r-max').textContent   = tdee - 1000;

  // Both formulas
  const bf = document.getElementById('both-formulas');
  bf.innerHTML = `
    <div class="result-box"><span class="result-label">Mifflin-St Jeor TDEE</span><div class="result-value">${Math.round(bmrMS * act)}</div><div class="result-unit">recommended formula</div></div>
    <div class="result-box"><span class="result-label">Harris-Benedict TDEE</span><div class="result-value">${Math.round(bmrHB * act)}</div><div class="result-unit">classic formula</div></div>
    <div class="result-box"><span class="result-label">Average</span><div class="result-value">${Math.round(((bmrMS + bmrHB) / 2) * act)}</div><div class="result-unit">±5% individual variance</div></div>
  `;

  // Insight
  const minSafe = sex === 'male' ? 1500 : 1200;
  let insight = '';
  if (tdee - 500 < minSafe) {
    insight = `<strong>⚠️ Warning:</strong> A 500-calorie deficit drops you below ${minSafe} cal/day, which is the minimum recommended for your sex. Stick to a mild 250-calorie deficit to stay safe.`;
    $('tdee-insight').className = 'insight warn';
  } else if (act == 1.2) {
    insight = `<strong>💡 Tip:</strong> You're sedentary. Even a 20-min daily walk (adding ~150 cal burn) would meaningfully speed up your results without changing your diet.`;
    $('tdee-insight').className = 'insight';
  } else {
    insight = `<strong>✓ Recommended:</strong> A ${tdee - 500}-calorie daily target (500 deficit) should result in ~1 lb/week fat loss. Track for 2–3 weeks and adjust if needed.`;
    $('tdee-insight').className = 'insight success';
  }
  $('tdee-insight').innerHTML = insight;

  // Store for cross-tool pre-fill
  _state.tdeeCal = tdee;
  _state.metric = !imperial;
  _state.deficitMod = 500;
  _state.weightKg = weightKg;
  _state.heightCm = heightCm;
  if (imperial) {
    _state.weightLb = numVal('tdee-weight-lb');
    _state.heightFt = numVal('tdee-height-ft');
  } else {
    delete _state.weightLb;
    delete _state.heightFt;
  }

  showResults('tdee-results');
  $('tdee-next-steps').style.display = 'block';
}

// ── BMI ──────────────────────────────────────────────────────
function calcBMI() {
  const imperial = document.querySelector('.bmi-imperial').style.display !== 'none';
  let weightKg, heightM, weightLb;
  if (imperial) {
    weightLb = numVal('bmi-weight-lb');
    weightKg = weightLb * 0.453592;
    heightM = numVal('bmi-height-ft') * 0.3048;
  } else {
    weightKg = numVal('bmi-weight-kg');
    weightLb = weightKg * 2.20462;
    heightM = numVal('bmi-height-cm') / 100;
  }

  if (!weightKg || !heightM) { alert('Please fill in all fields.'); return; }

  const bmi = weightKg / (heightM * heightM);
  const bmiR = Math.round(bmi * 10) / 10;

  // Healthy weight range
  const loKg = 18.5 * heightM * heightM;
  const hiKg = 24.9 * heightM * heightM;
  const loLb = loKg * 2.20462;
  const hiLb = hiKg * 2.20462;

  let cat, color;
  if (bmi < 18.5)      { cat = 'Underweight'; color = '#1565c0'; }
  else if (bmi < 25)   { cat = 'Normal Weight ✓'; color = '#2e7d32'; }
  else if (bmi < 30)   { cat = 'Overweight'; color = '#f57c00'; }
  else if (bmi < 35)   { cat = 'Obese (Class I)'; color = '#e53935'; }
  else if (bmi < 40)   { cat = 'Obese (Class II)'; color = '#c62828'; }
  else                  { cat = 'Obese (Class III)'; color = '#b71c1c'; }

  $('r-bmi').textContent = bmiR;
  $('r-bmi-cat').textContent = cat;
  $('r-bmi-cat').style.color = color;

  if (imperial) {
    $('r-bmi-range').textContent = `${loLb.toFixed(1)} – ${hiLb.toFixed(1)}`;
    $('r-bmi-range-unit').textContent = 'lbs (healthy range)';
    const diff = weightLb - (loLb + hiLb) / 2;
    $('r-bmi-diff').textContent = Math.abs(diff).toFixed(1);
    $('r-bmi-diff-unit').textContent = diff > 0 ? 'lbs above midpoint' : 'lbs below midpoint';
  } else {
    $('r-bmi-range').textContent = `${loKg.toFixed(1)} – ${hiKg.toFixed(1)}`;
    $('r-bmi-range-unit').textContent = 'kg (healthy range)';
    const diff = weightKg - (loKg + hiKg) / 2;
    $('r-bmi-diff').textContent = Math.abs(diff).toFixed(1);
    $('r-bmi-diff-unit').textContent = diff > 0 ? 'kg above midpoint' : 'kg below midpoint';
  }

  // Gauge: BMI 10–50 → 0–100%
  const pct = Math.min(100, Math.max(0, (bmi - 10) / 40 * 100));
  $('bmi-marker').style.left = pct + '%';
  $('bmi-cat-text').textContent = cat;
  $('bmi-cat-text').style.color = color;

  // Insight
  const age = numVal('bmi-age');
  const sex = strVal('bmi-sex');
  let insight = '';
  if (bmi < 18.5) {
    insight = `<strong>⚠️ Underweight:</strong> Gaining weight healthily means focusing on protein-rich foods and strength training, not just eating more calories.`;
    $('bmi-insight').className = 'insight warn';
  } else if (bmi < 25) {
    insight = `<strong>✅ Healthy Range:</strong> Your BMI is within the healthy range. Maintain with regular activity and a balanced diet.`;
    $('bmi-insight').className = 'insight success';
  } else {
    const toLose = imperial ? (weightLb - hiLb).toFixed(1) + ' lbs' : (weightKg - hiKg).toFixed(1) + ' kg';
    insight = `<strong>Reference range:</strong> Your entered weight is about <strong>${toLose}</strong> above the upper weight at the BMI reference cutoff for this height. See the <a href="/weight-loss-timeline-calculator/">weight loss timeline calculator</a> to model a scenario.`;
    $('bmi-insight').className = 'insight';
  }
  $('bmi-insight').innerHTML = insight;

  showResults('bmi-results');
}

// ── TIMELINE ─────────────────────────────────────────────────
let tlChart = null;
function calcTimeline() {
  const current = numVal('tl-current');
  const goal = numVal('tl-goal');
  const deficit = numVal('tl-deficit');
  const plateau = strVal('tl-plateau');
  const isMetric = document.querySelector('#timeline .unit-toggle').dataset.unit === 'metric';

  if (!current || !goal || !deficit) { alert('Please fill all fields.'); return; }
  if (goal >= current) { alert('Goal weight must be less than current weight.'); return; }

  const unit = isMetric ? 'kg' : 'lbs';
  const calPerUnit = isMetric ? 7700 : 3500; // calories per kg vs per lb
  const totalToLose = current - goal;
  const simpleWeeks = (totalToLose * calPerUnit) / (deficit * 7);

  // Build weekly projection with optional plateau modeling
  let labels = [], weights = [], weeks = 0;
  let w = current;
  const plateauFactor = plateau === 'yes' ? 0.88 : 1; // metabolic adaptation ~12% slowdown over time

  while (w > goal && weeks < 300) {
    labels.push(`Wk ${weeks}`);
    weights.push(parseFloat(w.toFixed(1)));
    const adaptation = plateau === 'yes' ? Math.max(0.7, plateauFactor - weeks * 0.001) : 1;
    const weeklyLoss = (deficit * 7 * adaptation) / calPerUnit;
    w = Math.max(goal, w - weeklyLoss);
    weeks++;
  }
  labels.push(`Wk ${weeks}`);
  weights.push(goal);

  $('r-tl-weeks').textContent = weeks;
  $('r-tl-total').textContent = totalToLose.toFixed(1);
  $('r-tl-unit').textContent = unit;
  $('r-tl-rate').textContent = (totalToLose / weeks).toFixed(2);
  $('r-tl-rate-unit').textContent = unit + '/week';

  // Goal date
  const goalDate = new Date();
  goalDate.setDate(goalDate.getDate() + weeks * 7);
  $('r-tl-date').textContent = goalDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  // Insight
  let insight = '';
  if (deficit > 1000) {
    insight = `<strong>⚠️ Very aggressive deficit:</strong> A ${deficit}-cal/day deficit may cause muscle loss and fatigue. Consider 500–750 cal/day for sustainable results.`;
    $('tl-insight').className = 'insight warn';
  } else if (weeks < 4) {
    insight = `<strong>✅ Quick goal!</strong> You're close to your target. Consistency is key — even 2–3 weeks of tracking makes a huge difference.`;
    $('tl-insight').className = 'insight success';
  } else {
    const simpleMonths = (simpleWeeks / 4.33).toFixed(1);
    const realisticExtra = plateau === 'yes' ? ` With plateau modeling, add ~${Math.round(weeks - simpleWeeks)} extra weeks.` : '';
    insight = `<strong>📅 Realistic timeline:</strong> Simple math predicts ${simpleMonths} months.${realisticExtra} Remember: some weeks you'll lose more, others less. Zoom out and trust the trend, not daily fluctuations.`;
    $('tl-insight').className = 'insight';
  }
  $('tl-insight').innerHTML = insight;

  // Chart
  if (tlChart) tlChart.destroy();
  const canvas = $('tl-chart');
  // Sample every N weeks to keep chart readable
  const step = Math.max(1, Math.floor(weeks / 52));
  const sampLabels = labels.filter((_, i) => i % step === 0);
  const sampWeights = weights.filter((_, i) => i % step === 0);

  tlChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: sampLabels,
      datasets: [{
        label: `Weight (${unit})`,
        data: sampWeights,
        borderColor: '#2e7d32',
        backgroundColor: 'rgba(46,125,50,.08)',
        borderWidth: 2.5,
        pointRadius: 0,
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => `${ctx.parsed.y.toFixed(1)} ${unit}` } } },
      scales: {
        y: { title: { display: true, text: `Weight (${unit})` }, reverse: false },
        x: { title: { display: true, text: 'Timeline' }, ticks: { maxTicksLimit: 12 } }
      }
    }
  });

  showResults('tl-results');
}

// ── MACROS ────────────────────────────────────────────────────
let macroChart = null;
const DIETS = {
  standard:    { p: 0.30, c: 0.40, f: 0.30 },
  highprotein: { p: 0.40, c: 0.20, f: 0.40 },
  lowcarb:     { p: 0.40, c: 0.10, f: 0.50 },
  keto:        { p: 0.30, c: 0.05, f: 0.65 },
  lowfat:      { p: 0.35, c: 0.50, f: 0.15 },
};

function calcMacros() {
  const cals = numVal('macro-cals');
  const weight = numVal('macro-weight');
  const diet = strVal('macro-diet');
  if (!cals) { alert('Enter your daily calorie target.'); return; }

  const split = DIETS[diet];
  const proteinCal = cals * split.p;
  const carbCal    = cals * split.c;
  const fatCal     = cals * split.f;
  const proteinG   = Math.round(proteinCal / 4);
  const carbG      = Math.round(carbCal / 4);
  const fatG       = Math.round(fatCal / 9);

  // Protein floor check
  const minProtein = weight ? Math.round(weight * 0.7) : null;
  const proteinOK = !minProtein || proteinG >= minProtein;

  // Legend
  const legend = $('macro-legend');
  legend.innerHTML = `
    <div class="macro-item"><div class="macro-dot" style="background:#2e7d32"></div><div><div class="macro-name">Protein</div><div class="macro-sub">${proteinG}g · ${Math.round(proteinCal)} cal · ${Math.round(split.p*100)}%</div></div></div>
    <div class="macro-item"><div class="macro-dot" style="background:#42a5f5"></div><div><div class="macro-name">Carbs</div><div class="macro-sub">${carbG}g · ${Math.round(carbCal)} cal · ${Math.round(split.c*100)}%</div></div></div>
    <div class="macro-item"><div class="macro-dot" style="background:#ffca28"></div><div><div class="macro-name">Fat</div><div class="macro-sub">${fatG}g · ${Math.round(fatCal)} cal · ${Math.round(split.f*100)}%</div></div></div>
  `;

  // Boxes
  $('macro-boxes').innerHTML = `
    <div class="result-box highlight"><span class="result-label">Protein</span><div class="result-value">${proteinG}g</div><div class="result-unit">${Math.round(proteinCal)} cal</div></div>
    <div class="result-box"><span class="result-label">Carbs</span><div class="result-value">${carbG}g</div><div class="result-unit">${Math.round(carbCal)} cal</div></div>
    <div class="result-box"><span class="result-label">Fat</span><div class="result-value">${fatG}g</div><div class="result-unit">${Math.round(fatCal)} cal</div></div>
  `;

  // Insight
  let insight = '';
  if (!proteinOK) {
    insight = `<strong>⚠️ Low Protein Warning:</strong> Your current split gives ${proteinG}g protein, but we recommend at least ${minProtein}g (0.7g × ${weight}lbs) to preserve muscle during a deficit. Consider the "High Protein" diet preset.`;
    $('macro-insight').className = 'insight warn';
  } else if (diet === 'keto') {
    insight = `<strong>🥑 Keto mode:</strong> Under 50g carbs triggers ketosis. Give it 2–4 weeks for adaptation. Monitor electrolytes (sodium, potassium, magnesium).`;
    $('macro-insight').className = 'insight';
  } else {
    insight = `<strong>✅ Good split:</strong> ${proteinG}g protein${minProtein ? ` exceeds your ${minProtein}g floor` : ''} — muscle preservation is covered. Adjust carbs/fats based on energy and satiety.`;
    $('macro-insight').className = 'insight success';
  }
  $('macro-insight').innerHTML = insight;

  // Donut chart
  if (macroChart) macroChart.destroy();
  macroChart = new Chart($('macro-chart'), {
    type: 'doughnut',
    data: {
      labels: ['Protein', 'Carbs', 'Fat'],
      datasets: [{ data: [proteinCal, carbCal, fatCal], backgroundColor: ['#2e7d32','#42a5f5','#ffca28'], borderWidth: 2 }]
    },
    options: { plugins: { legend: { display: false } }, cutout: '65%', responsive: true, maintainAspectRatio: true }
  });

  showResults('macro-results');
}

// ── IDEAL WEIGHT ─────────────────────────────────────────────
function calcIdealWeight() {
  const sex = strVal('iw-sex');
  const metric = document.querySelector('#idealweight .unit-btn.active')?.textContent?.includes('Metric');
  let heightCm;
  if (!metric) {
    heightCm = numVal('iw-height-ft') * 30.48;
  } else {
    heightCm = numVal('iw-height-cm');
  }
  const current = numVal('iw-current');

  if (!heightCm) { alert('Enter your height.'); return; }

  const heightIn = heightCm / 2.54;
  const inchOver5ft = Math.max(0, heightIn - 60);

  // All formulas in kg
  const formulas = {
    'Devine (1974)':   sex === 'male' ? 50   + 2.3  * inchOver5ft : 45.5 + 2.3  * inchOver5ft,
    'Robinson (1983)': sex === 'male' ? 52   + 1.9  * inchOver5ft : 49   + 1.7  * inchOver5ft,
    'Miller (1983)':   sex === 'male' ? 56.2 + 1.41 * inchOver5ft : 53.1 + 1.36 * inchOver5ft,
    'Hamwi (1964)':    sex === 'male' ? 48   + 2.7  * inchOver5ft : 45.4 + 2.27 * inchOver5ft,
  };

  const vals = Object.values(formulas);
  const avg = vals.reduce((a,b)=>a+b,0) / vals.length;

  const toDisplay = kg => metric ? kg.toFixed(1) + ' kg' : (kg * 2.20462).toFixed(1) + ' lbs';

  let html = '';
  Object.entries(formulas).forEach(([name, kg]) => {
    html += `<div class="result-box"><span class="result-label">${name}</span><div class="result-value" style="font-size:1.15rem">${toDisplay(kg)}</div></div>`;
  });
  html += `<div class="result-box highlight"><span class="result-label">Average</span><div class="result-value">${toDisplay(avg)}</div></div>`;
  $('iw-boxes').innerHTML = html;

  let insight = '';
  if (current) {
    const currentKg = metric ? current : current * 0.453592;
    const diffKg = currentKg - avg;
    const diffStr = metric ? Math.abs(diffKg).toFixed(1) + ' kg' : (Math.abs(diffKg) * 2.20462).toFixed(1) + ' lbs';
    if (Math.abs(diffKg) < 2) {
      insight = `<strong>✅ Great news!</strong> You're very close to your ideal weight average. Focus on body composition (muscle vs. fat) rather than the number.`;
      $('iw-insight').className = 'insight success';
    } else if (diffKg > 0) {
      insight = `<strong>Target:</strong> You're approximately <strong>${diffStr}</strong> above the formula average. These are estimates — real ideal weight depends on your muscle mass and bone structure.`;
      $('iw-insight').className = 'insight';
    } else {
      insight = `<strong>Note:</strong> You're <strong>${diffStr}</strong> below the formula average. These formulas don't account for modern body composition standards — consult a healthcare provider.`;
      $('iw-insight').className = 'insight warn';
    }
  } else {
    insight = `<strong>💡 Note:</strong> These formulas are based on height alone and don't account for muscle mass. They're best used as a general reference, not a strict target.`;
    $('iw-insight').className = 'insight';
  }
  $('iw-insight').innerHTML = insight;

  showResults('iw-results');
}

// ── EXERCISE ─────────────────────────────────────────────────
const EXERCISES = [
  { name: 'Running (5 mph)',       met: 8.3,  cat: 'Cardio' },
  { name: 'Running (7 mph)',       met: 11.5, cat: 'Cardio' },
  { name: 'Running (9 mph)',       met: 14.5, cat: 'Cardio' },
  { name: 'Walking (3 mph)',       met: 3.5,  cat: 'Low Impact' },
  { name: 'Walking (4 mph, brisk)',met: 4.3,  cat: 'Low Impact' },
  { name: 'Cycling (moderate)',    met: 8.0,  cat: 'Cardio' },
  { name: 'Cycling (vigorous)',    met: 12.0, cat: 'Cardio' },
  { name: 'Swimming (freestyle)',  met: 8.3,  cat: 'Cardio' },
  { name: 'Elliptical',           met: 5.0,  cat: 'Cardio' },
  { name: 'Rowing (vigorous)',     met: 8.5,  cat: 'Cardio' },
  { name: 'Jump rope',            met: 11.8, cat: 'Cardio' },
  { name: 'HIIT',                 met: 10.0, cat: 'High Intensity' },
  { name: 'Weight Lifting',       met: 5.0,  cat: 'Strength' },
  { name: 'Yoga',                 met: 2.5,  cat: 'Flexibility' },
  { name: 'Pilates',              met: 3.0,  cat: 'Flexibility' },
  { name: 'Basketball',           met: 8.0,  cat: 'Sport' },
  { name: 'Soccer',               met: 10.0, cat: 'Sport' },
  { name: 'Tennis',               met: 7.3,  cat: 'Sport' },
  { name: 'Dancing',              met: 4.8,  cat: 'Fun' },
  { name: 'Hiking',               met: 6.0,  cat: 'Outdoor' },
];

function calcExercise() {
  const weightLb = numVal('ex-weight');
  const mins = numVal('ex-duration');
  if (!weightLb || !mins) { alert('Enter your weight and duration.'); return; }

  const weightKg = weightLb * 0.453592;
  let rows = '';
  EXERCISES.forEach(e => {
    const cal = Math.round(e.met * weightKg * mins / 60);
    rows += `<tr><td>${e.name}</td><td>${e.cat}</td><td class="cal">${cal} cal</td></tr>`;
  });
  $('ex-body').innerHTML = rows;
  showResults('ex-results');
}

// ── PLATEAU ───────────────────────────────────────────────────
function calcPlateau() {
  const weeks = numVal('p-weeks');
  const lost  = numVal('p-lost');
  const intake = numVal('p-intake');
  const original = numVal('p-original');

  if (!weeks || !intake) { alert('Fill in at least weeks and current intake.'); return; }

  let score = 0;
  let advice = '';

  // Risk factors
  if (weeks >= 8)   score += 3;
  else if (weeks >= 4) score += 1;

  const pctLost = original ? (lost / original * 100) : 0;
  if (pctLost >= 10) score += 2;
  else if (pctLost >= 5) score += 1;

  if (intake < 1400) score += 3;
  else if (intake < 1600) score += 1;

  const expectedLoss = weeks * (intake > 0 ? 0.5 : 0); // rough
  if (lost < expectedLoss * 0.6) score += 2;

  let risk, cls;
  if (score >= 6)      { risk = 'High — Likely Plateau'; cls = 'danger'; }
  else if (score >= 3) { risk = 'Moderate — Watch Closely'; cls = 'warning'; }
  else                 { risk = 'Low — Keep Going'; cls = ''; }

  $('r-p-score').textContent = risk;
  $('p-score-box').className = 'result-box ' + cls;

  let html = '';
  if (score >= 4) {
    html += `<div class="insight warn"><strong>🚨 You're likely hitting a wall.</strong> After ${weeks} weeks, metabolic adaptation is real. Here's your action plan:</div>`;
    html += `<div class="insight success" style="margin-top:10px"><strong>Immediate action:</strong> Take a 1–2 week "diet break" at maintenance calories. Studies show this restores leptin sensitivity and often kickstarts loss again.</div>`;
    html += `<div class="insight" style="margin-top:10px"><strong>Recalculate your TDEE:</strong> Use your current weight in the <a href="/tdee-calculator/">TDEE calculator</a> to get a fresh estimate.</div>`;
  } else if (score >= 2) {
    html += `<div class="insight"><strong>📊 Moderate risk.</strong> Make sure you're tracking accurately — food scale, not measuring cups. Even small measurement errors compound over weeks.</div>`;
  } else {
    html += `<div class="insight success"><strong>✅ Looking good.</strong> Stay consistent. Weight loss isn't linear — week-to-week variation of ±2 lbs is completely normal (water, glycogen, hormones).</div>`;
  }

  $('p-advice').innerHTML = html;
  showResults('p-results');
}

// ── TRACKER ───────────────────────────────────────────────────
let trChart = null;
const LS_KEY = 'wlc_log';

function getLog() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch { return []; }
}
function saveLog(log) { localStorage.setItem(LS_KEY, JSON.stringify(log)); }

// Set default date to today
(function() {
  const d = new Date();
  const fmt = d.toISOString().split('T')[0];
  const el = $('tr-date');
  if (el) el.value = fmt;
})();

function addLog() {
  const date = $('tr-date')?.value;
  const weight = numVal('tr-weight');
  const note = $('tr-note')?.value?.trim() || '';
  if (!date || !weight) { alert('Enter a date and weight.'); return; }

  const log = getLog();
  const existing = log.findIndex(e => e.date === date);
  const entry = { date, weight, note };
  if (existing >= 0) { log[existing] = entry; } else { log.push(entry); }
  log.sort((a,b) => a.date.localeCompare(b.date));
  saveLog(log);
  $('tr-weight').value = '';
  $('tr-note').value = '';
  renderTracker();
}

function deleteLog(date) {
  const log = getLog().filter(e => e.date !== date);
  saveLog(log);
  renderTracker();
}

function clearLog() {
  if (confirm('Delete all logged entries? This cannot be undone.')) {
    localStorage.removeItem(LS_KEY);
    renderTracker();
  }
}

function exportCSV() {
  const log = getLog();
  if (!log.length) return;
  const rows = [['Date','Weight','Note'], ...log.map(e => [e.date, e.weight, e.note])];
  const csv = rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv,' + encodeURIComponent(csv);
  a.download = 'weight-log.csv';
  a.click();
}

function renderTracker() {
  const log = getLog();
  const statsEl = $('tr-stats');
  const emptyEl = $('tr-empty');

  if (!log.length) {
    statsEl.style.display = 'none';
    emptyEl.style.display = 'block';
    return;
  }

  statsEl.style.display = 'block';
  emptyEl.style.display = 'none';

  const first = log[0].weight;
  const last  = log[log.length-1].weight;
  const min   = Math.min(...log.map(e=>e.weight));
  const max   = Math.max(...log.map(e=>e.weight));
  const total = first - last;
  const avg7  = log.length >= 7 ? (log.slice(-7).reduce((s,e)=>s+e.weight,0)/7).toFixed(1) : '—';

  $('tr-stat-boxes').innerHTML = `
    <div class="result-box highlight"><span class="result-label">Total Lost</span><div class="result-value">${total.toFixed(1)}</div><div class="result-unit">${total >= 0 ? 'lbs lost 🎉' : 'lbs gained'}</div></div>
    <div class="result-box"><span class="result-label">Starting Weight</span><div class="result-value" style="font-size:1.2rem">${first}</div></div>
    <div class="result-box"><span class="result-label">Current Weight</span><div class="result-value" style="font-size:1.2rem">${last}</div></div>
    <div class="result-box"><span class="result-label">7-Day Average</span><div class="result-value" style="font-size:1.2rem">${avg7}</div></div>
    <div class="result-box"><span class="result-label">Lowest</span><div class="result-value" style="font-size:1.2rem">${min}</div></div>
    <div class="result-box"><span class="result-label">Entries</span><div class="result-value" style="font-size:1.2rem">${log.length}</div></div>
  `;

  // Chart
  if (trChart) trChart.destroy();
  trChart = new Chart($('tr-chart'), {
    type: 'line',
    data: {
      labels: log.map(e => e.date),
      datasets: [
        {
          label: 'Weight',
          data: log.map(e => e.weight),
          borderColor: '#2e7d32',
          backgroundColor: 'rgba(46,125,50,.08)',
          borderWidth: 2.5,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.3
        },
        {
          label: '7-day avg',
          data: log.map((_, i, arr) => {
            const window = arr.slice(Math.max(0, i-6), i+1);
            return window.reduce((s,e)=>s+e.weight,0) / window.length;
          }),
          borderColor: '#f57c00',
          borderWidth: 1.5,
          borderDash: [5,4],
          pointRadius: 0,
          fill: false,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: true } },
      scales: { y: { title: { display: true, text: 'Weight' } }, x: { ticks: { maxTicksLimit: 10 } } }
    }
  });

  // Log entries
  let logHtml = '';
  const reversed = [...log].reverse();
  reversed.forEach((e, i) => {
    const prev = i < reversed.length-1 ? reversed[i+1] : null;
    const diff = prev ? e.weight - prev.weight : 0;
    let changeHtml = '';
    if (prev) {
      const sign = diff < 0 ? '▼' : (diff > 0 ? '▲' : '—');
      const cls = diff < 0 ? 'neg' : (diff > 0 ? 'pos' : 'zero');
      changeHtml = `<span class="log-change ${cls}">${sign} ${Math.abs(diff).toFixed(1)}</span>`;
    }
    logHtml += `<div class="log-entry">
      <span class="log-date">${e.date}</span>
      <span class="log-weight">${e.weight} lbs</span>
      ${changeHtml}
      <span class="log-note"></span>
      <button class="log-del" onclick="deleteLog('${e.date}')" title="Delete">✕</button>
    </div>`;
  });
  $('tr-log').innerHTML = logHtml;
  $('tr-log').querySelectorAll('.log-note').forEach((note, index) => {
    note.textContent = reversed[index].note;
  });
}

// Init tracker
if ($('tracker')) renderTracker();

// ── WATER INTAKE ─────────────────────────────────────────────
function calcWater() {
  const imperial = document.querySelector('.water-imperial').style.display !== 'none';
  let weightLb;
  if (imperial) {
    weightLb = numVal('water-weight-lb');
  } else {
    weightLb = numVal('water-weight-kg') * 2.20462;
  }
  if (!weightLb) { alert('Enter your body weight.'); return; }

  const actFactor = parseFloat(strVal('water-activity'));
  const climateFactor = parseFloat(strVal('water-climate'));
  const goalFactor = parseFloat(strVal('water-goal'));

  // Base: 0.5 oz per lb of body weight (Institute of Medicine guideline)
  const baseOz = weightLb * 0.5;
  const totalOz = Math.round(baseOz * actFactor * climateFactor * goalFactor);
  const totalL = (totalOz * 0.0295735).toFixed(1);
  const totalCups = Math.round(totalOz / 8);
  const totalBottles = (totalOz / 16.9).toFixed(1);

  $('r-water-oz').textContent = totalOz;
  $('r-water-l').textContent = totalL;
  $('r-water-cups').textContent = totalCups;
  $('r-water-bottles').textContent = totalBottles;

  // Drinking schedule
  const hoursAwake = 16;
  const ozPerHour = (totalOz / hoursAwake).toFixed(1);
  $('water-schedule').className = 'insight success';
  $('water-schedule').innerHTML = `<strong>💧 Hydration Schedule:</strong> Drink approximately <strong>${ozPerHour} oz (${Math.round(ozPerHour * 29.57)} ml) per hour</strong> across ${hoursAwake} waking hours. Start with 16 oz first thing in the morning, and drink 8–16 oz 30 minutes before each meal.`;

  const goal = strVal('water-goal');
  let insight = '';
  if (goal === 'loss') {
    insight = `<strong>Weight Loss Tip:</strong> Drink 16 oz (2 cups) of water 20–30 minutes before each meal. A 2010 randomized controlled trial showed this alone increases weight loss by 44% compared to dieting without pre-meal water.`;
    $('water-insight').className = 'insight';
  } else if (goal === 'performance') {
    insight = `<strong>Performance Tip:</strong> Pre-hydrate with 17 oz 2 hours before exercise. Drink 6–8 oz every 15–20 minutes during workouts. Even 2% dehydration reduces strength output by 10–15%.`;
    $('water-insight').className = 'insight';
  } else {
    insight = `<strong>Hydration Check:</strong> Your urine color is the easiest indicator — aim for pale yellow. Clear means overhydrated (diluting electrolytes); dark yellow means you need more water immediately.`;
    $('water-insight').className = 'insight';
  }
  $('water-insight').innerHTML = insight;

  showResults('water-results');
}

// ── ONE REP MAX ───────────────────────────────────────────────
function calcORM() {
  const weight = numVal('orm-weight');
  const reps = numVal('orm-reps');
  const unit = strVal('orm-unit');
  const exercise = strVal('orm-exercise');

  if (!weight || !reps) { alert('Enter weight lifted and reps completed.'); return; }
  if (reps < 1 || reps > 30) { alert('Reps should be between 1 and 30 for accurate results.'); return; }

  // Four 1RM formulas
  const epley    = reps === 1 ? weight : weight * (1 + reps / 30);
  const brzycki  = reps === 1 ? weight : weight * (36 / (37 - reps));
  const lombardi = weight * Math.pow(reps, 0.10);
  const mayhew   = (100 * weight) / (52.2 + 41.9 * Math.exp(-0.055 * reps));

  const avg = (epley + brzycki + lombardi + mayhew) / 4;
  const avgR = Math.round(avg);

  $('orm-formula-boxes').innerHTML = `
    <div class="result-box highlight"><span class="result-label">Estimated 1RM</span><div class="result-value">${avgR}</div><div class="result-unit">${unit} (4-formula avg)</div></div>
    <div class="result-box"><span class="result-label">Epley</span><div class="result-value" style="font-size:1.1rem">${Math.round(epley)}</div><div class="result-unit">${unit}</div></div>
    <div class="result-box"><span class="result-label">Brzycki</span><div class="result-value" style="font-size:1.1rem">${Math.round(brzycki)}</div><div class="result-unit">${unit}</div></div>
    <div class="result-box"><span class="result-label">Mayhew</span><div class="result-value" style="font-size:1.1rem">${Math.round(mayhew)}</div><div class="result-unit">${unit}</div></div>
  `;

  // Training table
  const zones = [
    { pct: 50,  rep: '12–15+', zone: 'Muscular Endurance' },
    { pct: 60,  rep: '10–12',  zone: 'Hypertrophy (Endurance)' },
    { pct: 70,  rep: '8–10',   zone: 'Hypertrophy (Size)' },
    { pct: 75,  rep: '6–8',    zone: 'Hypertrophy (Strength-Size)' },
    { pct: 80,  rep: '4–6',    zone: 'Strength' },
    { pct: 85,  rep: '3–5',    zone: 'Max Strength' },
    { pct: 90,  rep: '2–3',    zone: 'Near-Maximal Strength' },
    { pct: 95,  rep: '1–2',    zone: 'Power / Peaking' },
    { pct: 100, rep: '1',      zone: 'True Max Effort' },
  ];

  let rows = '';
  zones.forEach(z => {
    const w = Math.round(avg * z.pct / 100);
    const highlight = z.pct >= 70 && z.pct <= 85 ? ' style="font-weight:600;color:var(--green)"' : '';
    rows += `<tr><td${highlight}>${z.pct}%</td><td${highlight}>${w} ${unit}</td><td${highlight}>${z.rep}</td><td${highlight}>${z.zone}</td></tr>`;
  });
  $('orm-table-body').innerHTML = rows;

  const accuracy = reps <= 5 ? 'very accurate (±2%)' : reps <= 10 ? 'reasonably accurate (±5%)' : 'approximate (higher rep ranges reduce precision)';
  $('orm-insight').className = 'insight success';
  $('orm-insight').innerHTML = `<strong>${exercise} — ${reps} reps @ ${weight} ${unit}:</strong> Your estimated 1RM is <strong>${avgR} ${unit}</strong>. At ${reps} reps this estimate is ${accuracy}. For weight loss + muscle retention, train in the <strong>70–85% zone</strong> (${Math.round(avg*0.70)}–${Math.round(avg*0.85)} ${unit}).`;

  showResults('orm-results');
}

// ── INTERMITTENT FASTING ─────────────────────────────────────
function updateIFProtocol() {
  const protocol = strVal('if-protocol');
  const wakeGroup = $('if-wake-group');
  const startGroup = $('if-start-group');
  if (protocol === '5:2') {
    wakeGroup.style.display = 'none';
    startGroup.style.display = 'none';
  } else {
    wakeGroup.style.display = '';
    startGroup.style.display = '';
  }
}

function fmtTime(totalMins) {
  const h = Math.floor(((totalMins % 1440) + 1440) % 1440 / 60);
  const m = ((totalMins % 1440) + 1440) % 1440 % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2,'0')} ${period}`;
}

function timeToMins(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function calcFasting() {
  const protocol = strVal('if-protocol');
  const goal = strVal('if-goal');

  if (protocol === '5:2') {
    $('r-if-fast').textContent = '2 days/week';
    $('r-if-eat').textContent = '500–600 cal';
    $('r-if-break').textContent = 'Normal eating';
    $('r-if-stop').textContent = '5 normal days';
    $('if-body-events').innerHTML = `
      <div class="insight" style="margin-bottom:8px"><strong>Fast Days (Mon + Thu recommended):</strong> Limit to 500 cal (women) or 600 cal (men). Choose low-calorie, high-protein foods to minimize hunger.</div>
      <div class="insight success"><strong>Normal Days:</strong> Eat your regular TDEE — do not try to compensate by over-eating. The 5:2 works purely through weekly calorie deficit.</div>
    `;
    $('if-insight').className = 'insight success';
    $('if-insight').innerHTML = `<strong>5:2 Method:</strong> Research by Dr. Michael Mosley shows this produces similar weight loss to daily calorie restriction, but with better compliance for many people. Fast on non-consecutive days (e.g., Monday + Thursday).`;
    showResults('if-results');
    return;
  }

  let fastHours, eatHours;
  if (protocol === 'OMAD') { fastHours = 23; eatHours = 1; }
  else {
    [fastHours, eatHours] = protocol.split(':').map(Number);
  }

  const startMins = timeToMins($('if-start').value || '12:00');
  const stopMins = startMins + eatHours * 60;
  const fastStartMins = stopMins;
  const fastEndMins = stopMins + fastHours * 60;

  $('r-if-fast').textContent = `${fastHours} hours`;
  $('r-if-eat').textContent = `${eatHours} hour${eatHours > 1 ? 's' : ''}`;
  $('r-if-break').textContent = fmtTime(startMins);
  $('r-if-stop').textContent = fmtTime(stopMins);

  // Body events timeline based on fast start
  const events = [
    { hour: 0,  icon: '🍽️', text: 'Last meal eaten. Digestion begins. Insulin peaks, fat burning suppressed.' },
    { hour: 3,  icon: '⚡', text: 'Digestion complete. Blood glucose normalizing. Insulin falling.' },
    { hour: 8,  icon: '🔥', text: 'Liver glycogen begins depleting. Body starts transitioning to fat oxidation.' },
    { hour: 12, icon: '💪', text: 'Fat burning accelerating. Growth hormone rising (muscle protection). Ketones beginning.' },
    { hour: 16, icon: '🧬', text: 'Autophagy (cellular cleanup) activating. Norepinephrine elevated — metabolism boosted.' },
    { hour: 18, icon: '✨', text: 'Deep fat oxidation. GH may be 5× baseline. Significant anti-inflammatory effects.' },
  ];

  let eventsHtml = '';
  events.forEach(e => {
    if (e.hour <= fastHours) {
      const eventTime = fmtTime(fastStartMins + e.hour * 60);
      eventsHtml += `<div style="display:flex;gap:12px;margin-bottom:10px;align-items:flex-start">
        <span style="font-size:1.4rem;line-height:1">${e.icon}</span>
        <div><strong style="font-size:.85rem;color:var(--gray3)">${eventTime} (Hour ${e.hour})</strong><br><span style="font-size:.9rem;color:var(--gray2)">${e.text}</span></div>
      </div>`;
    }
  });
  $('if-body-events').innerHTML = eventsHtml;

  let insight = '';
  if (goal === 'loss') {
    insight = `<strong>Weight Loss Strategy:</strong> Eat your full calorie target (TDEE − deficit) within your ${eatHours}-hour window. IF works by reducing snacking opportunities and improving insulin sensitivity — not by magic. Hit your protein target (0.7–1g/lb) to preserve muscle.`;
  } else if (goal === 'autophagy') {
    insight = `<strong>Autophagy Optimization:</strong> Autophagy peaks at 16–18+ hours of fasting and is blocked by protein and calories. For maximum autophagy, avoid BCAAs and protein supplements during the fast. Plain black coffee and water only.`;
  } else if (goal === 'muscle') {
    insight = `<strong>Recomposition Tip:</strong> For muscle building during IF, front-load your eating window with a large protein meal (40–60g) within 2 hours of your workout. Casein protein before your last meal helps with overnight muscle protein synthesis.`;
  } else {
    insight = `<strong>Metabolic Health:</strong> Studies show IF improves insulin sensitivity, reduces triglycerides, and lowers blood pressure independently of weight loss. Even 2–3 weeks of 16:8 can show measurable improvements in fasting glucose.`;
  }
  $('if-insight').className = 'insight success';
  $('if-insight').innerHTML = insight;

  showResults('if-results');
}

// Transfer values only when the user follows a TDEE result link.
const handoffKey = 'healthmetrichub-tool-handoff';
for (const link of document.querySelectorAll('[data-tdee-handoff]')) {
  link.addEventListener('click', () => {
    try {
      sessionStorage.setItem(handoffKey, JSON.stringify({
        destination: link.dataset.tdeeHandoff,
        ..._state,
      }));
    } catch {
      // The link works even when storage is unavailable.
    }
  });
}

function applyTdeeHandoff() {
  const destination = document.body.dataset.tool;
  if (!['timeline', 'macros', 'bmi'].includes(destination)) return;

  let values;
  try {
    values = JSON.parse(sessionStorage.getItem(handoffKey));
    if (values?.destination !== destination) return;
    sessionStorage.removeItem(handoffKey);
  } catch {
    return;
  }

  if (destination === 'macros') {
    if (values.tdeeCal > values.deficitMod) $('macro-cals').value = values.tdeeCal - values.deficitMod;
    return;
  }

  if (destination === 'timeline') {
    if (values.metric) setUnit('tl', 'metric', document.querySelector('#timeline .unit-btn:nth-child(2)'));
    if (values.weightKg > 0) {
      $('tl-current').value = Math.round(values.metric ? values.weightKg : values.weightLb);
    }
    if (values.deficitMod > 0) {
      $('tl-deficit').value = values.deficitMod;
      $('tl-deficit-val').textContent = $('tl-deficit').value;
    }
    return;
  }

  if (values.metric) {
    setUnit('bmi', 'metric', document.querySelector('#bmi .unit-btn:nth-child(2)'));
    if (values.weightKg > 0) $('bmi-weight-kg').value = Math.round(values.weightKg);
    if (values.heightCm > 0) $('bmi-height-cm').value = values.heightCm;
  } else {
    if (values.weightLb > 0) $('bmi-weight-lb').value = Math.round(values.weightLb);
    if (values.heightFt > 0) $('bmi-height-ft').value = values.heightFt;
  }
}

applyTdeeHandoff();
