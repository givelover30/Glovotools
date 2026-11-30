export type MeasurementSystem = 'metric' | 'imperial';
export type PregnancyType = 'singleton' | 'twins' | 'triplets';
export type BmiCategory = 'Underweight' | 'Normal weight' | 'Overweight' | 'Obese';
export type ProgressStatus = 'Below recommended range' | 'Within recommended range' | 'Above recommended range';

export interface PregnancyInput {
  height: number; // cm or inches
  prePregnancyWeight: number; // kg or lbs
  currentWeight: number; // kg or lbs
  gestationalWeeks: number; // 0 - 42
  gestationalDays: number; // 0 - 6
  system: MeasurementSystem;
  pregnancyType: PregnancyType;
}

export interface WeeklyRateInfo {
  meanKg: number;
  minKg: number;
  maxKg: number;
  meanLbs: number;
  minLbs: number;
  maxLbs: number;
}

export interface PregnancyResult {
  isValid: boolean;
  errors: string[];
  heightCm: number;
  heightInches: number;
  preWeightKg: number;
  preWeightLbs: number;
  currentWeightKg: number;
  currentWeightLbs: number;
  gestationalTotalDays: number;
  gestationalFormatted: string;
  prePregnancyBmi: number;
  bmiCategory: BmiCategory;
  pregnancyType: PregnancyType;
  isTripletsOrMore: boolean;
  minGainKg: number;
  maxGainKg: number;
  minGainLbs: number;
  maxGainLbs: number;
  actualGainKg: number;
  actualGainLbs: number;
  status: ProgressStatus;
  remainingToMinKg: number;
  remainingToMinLbs: number;
  remainingToMaxKg: number;
  remainingToMaxLbs: number;
  weeklyRate?: WeeklyRateInfo;
}

export function calculatePregnancyWeightGain(input: PregnancyInput): PregnancyResult {
  const errors: string[] = [];

  const height = Number(input.height);
  const preWeight = Number(input.prePregnancyWeight);
  const currWeight = Number(input.currentWeight);
  const weeks = Number(input.gestationalWeeks);
  const days = Number(input.gestationalDays);

  if (isNaN(height) || height <= 0) {
    errors.push('Height must be a positive number.');
  }
  if (isNaN(preWeight) || preWeight <= 0) {
    errors.push('Pre-pregnancy weight must be a positive number.');
  }
  if (isNaN(currWeight) || currWeight < 0) {
    errors.push('Current pregnancy weight must be valid and non-negative.');
  }
  if (isNaN(weeks) || weeks < 0 || weeks > 45) {
    errors.push('Gestational weeks must be between 0 and 45.');
  }
  if (isNaN(days) || days < 0 || days > 6) {
    errors.push('Gestational days must be between 0 and 6.');
  }

  // Convert to internal metric values for calculation
  let heightCm = 0;
  let heightInches = 0;
  let preWeightKg = 0;
  let preWeightLbs = 0;
  let currentWeightKg = 0;
  let currentWeightLbs = 0;

  if (input.system === 'metric') {
    heightCm = height;
    heightInches = height / 2.54;
    preWeightKg = preWeight;
    preWeightLbs = preWeight * 2.20462262;
    currentWeightKg = currWeight;
    currentWeightLbs = currWeight * 2.20462262;

    if (heightCm < 50 || heightCm > 250) {
      errors.push('Height is outside plausible human measurement limits (50–250 cm).');
    }
    if (preWeightKg < 30 || preWeightKg > 300) {
      errors.push('Pre-pregnancy weight is outside plausible limits (30–300 kg).');
    }
    if (currentWeightKg < 20 || currentWeightKg > 400) {
      errors.push('Current weight is outside plausible limits (20–400 kg).');
    }
  } else {
    heightInches = height;
    heightCm = height * 2.54;
    preWeightLbs = preWeight;
    preWeightKg = preWeight / 2.20462262;
    currentWeightLbs = currWeight;
    currentWeightKg = currWeight / 2.20462262;

    if (heightInches < 20 || heightInches > 100) {
      errors.push('Height is outside plausible human measurement limits (20–100 inches).');
    }
    if (preWeightLbs < 66 || preWeightLbs > 660) {
      errors.push('Pre-pregnancy weight is outside plausible limits (66–660 lbs).');
    }
    if (currentWeightLbs < 44 || currentWeightLbs > 880) {
      errors.push('Current weight is outside plausible limits (44–880 lbs).');
    }
  }

  const isValid = errors.length === 0;

  // Pre-pregnancy BMI
  const heightM = heightCm / 100;
  let bmi = 0;
  if (heightM > 0) {
    bmi = preWeightKg / (heightM * heightM);
  }

  let bmiCategory: BmiCategory = 'Normal weight';
  if (bmi < 18.5) {
    bmiCategory = 'Underweight';
  } else if (bmi < 25) {
    bmiCategory = 'Normal weight';
  } else if (bmi < 30) {
    bmiCategory = 'Overweight';
  } else {
    bmiCategory = 'Obese';
  }

  const isTripletsOrMore = input.pregnancyType === 'triplets';

  // Total gain recommendations (min/max in kg and lbs)
  let minGainKg = 0;
  let maxGainKg = 0;
  let minGainLbs = 0;
  let maxGainLbs = 0;

  if (input.pregnancyType === 'singleton') {
    switch (bmiCategory) {
      case 'Underweight':
        minGainKg = 12.5; maxGainKg = 18.0;
        minGainLbs = 28.0; maxGainLbs = 40.0;
        break;
      case 'Normal weight':
        minGainKg = 11.5; maxGainKg = 16.0;
        minGainLbs = 25.0; maxGainLbs = 35.0;
        break;
      case 'Overweight':
        minGainKg = 7.0; maxGainKg = 11.5;
        minGainLbs = 15.0; maxGainLbs = 25.0;
        break;
      case 'Obese':
        minGainKg = 5.0; maxGainKg = 9.0;
        minGainLbs = 11.0; maxGainLbs = 20.0;
        break;
    }
  } else if (input.pregnancyType === 'twins') {
    switch (bmiCategory) {
      case 'Underweight':
        minGainLbs = 50.0; maxGainLbs = 62.0;
        break;
      case 'Normal weight':
        minGainLbs = 37.0; maxGainLbs = 54.0;
        break;
      case 'Overweight':
        minGainLbs = 31.0; maxGainLbs = 50.0;
        break;
      case 'Obese':
        minGainLbs = 25.0; maxGainLbs = 42.0;
        break;
    }
    minGainKg = minGainLbs / 2.20462262;
    maxGainKg = maxGainLbs / 2.20462262;
  } else {
    minGainKg = 0; maxGainKg = 0;
    minGainLbs = 0; maxGainLbs = 0;
  }

  const actualGainKg = currentWeightKg - preWeightKg;
  const actualGainLbs = currentWeightLbs - preWeightLbs;

  // Weekly rates for singleton 2nd/3rd trimester
  let weeklyRate: WeeklyRateInfo | undefined;
  if (input.pregnancyType === 'singleton') {
    switch (bmiCategory) {
      case 'Underweight':
        weeklyRate = { meanKg: 0.51, minKg: 0.44, maxKg: 0.58, meanLbs: 1.0, minLbs: 1.0, maxLbs: 1.3 };
        break;
      case 'Normal weight':
        weeklyRate = { meanKg: 0.42, minKg: 0.35, maxKg: 0.50, meanLbs: 1.0, minLbs: 0.8, maxLbs: 1.0 };
        break;
      case 'Overweight':
        weeklyRate = { meanKg: 0.28, minKg: 0.23, maxKg: 0.33, meanLbs: 0.6, minLbs: 0.5, maxLbs: 0.7 };
        break;
      case 'Obese':
        weeklyRate = { meanKg: 0.22, minKg: 0.17, maxKg: 0.27, meanLbs: 0.5, minLbs: 0.4, maxLbs: 0.6 };
        break;
    }
  }

  let expectedMinGainKg = 0;
  let expectedMaxGainKg = 0;
  if (input.pregnancyType === 'singleton') {
    const weeklyMin = weeklyRate ? weeklyRate.minKg : 0.35;
    const weeklyMax = weeklyRate ? weeklyRate.maxKg : 0.50;
    if (weeks <= 13) {
      const frac = weeks / 13;
      expectedMinGainKg = frac * 0.5;
      expectedMaxGainKg = frac * 2.0;
    } else {
      expectedMinGainKg = 0.5 + (weeks - 13) * weeklyMin;
      expectedMaxGainKg = 2.0 + (weeks - 13) * weeklyMax;
    }
  } else {
    const frac = Math.min(1, weeks / 40);
    expectedMinGainKg = frac * minGainKg;
    expectedMaxGainKg = frac * maxGainKg;
  }

  let status: ProgressStatus = 'Within recommended range';
  if (isTripletsOrMore) {
    status = 'Within recommended range';
  } else if (actualGainKg < expectedMinGainKg - 0.5) {
    status = 'Below recommended range';
  } else if (actualGainKg > expectedMaxGainKg + 0.5) {
    status = 'Above recommended range';
  }

  const remainingToMinKg = Math.max(0, minGainKg - actualGainKg);
  const remainingToMinLbs = Math.max(0, minGainLbs - actualGainLbs);
  const remainingToMaxKg = maxGainKg - actualGainKg;
  const remainingToMaxLbs = maxGainLbs - actualGainLbs;



  const gestationalTotalDays = weeks * 7 + days;

  return {
    isValid,
    errors,
    heightCm,
    heightInches,
    preWeightKg,
    preWeightLbs,
    currentWeightKg,
    currentWeightLbs,
    gestationalTotalDays,
    gestationalFormatted: `${weeks} weeks${days > 0 ? `, ${days} days` : ''}`,
    prePregnancyBmi: Math.round(bmi * 100) / 100,
    bmiCategory,
    pregnancyType: input.pregnancyType,
    isTripletsOrMore,
    minGainKg: Math.round(minGainKg * 10) / 10,
    maxGainKg: Math.round(maxGainKg * 10) / 10,
    minGainLbs: Math.round(minGainLbs * 10) / 10,
    maxGainLbs: Math.round(maxGainLbs * 10) / 10,
    actualGainKg: Math.round(actualGainKg * 100) / 100,
    actualGainLbs: Math.round(actualGainLbs * 100) / 100,
    status,
    remainingToMinKg: Math.round(remainingToMinKg * 100) / 100,
    remainingToMinLbs: Math.round(remainingToMinLbs * 100) / 100,
    remainingToMaxKg: Math.round(remainingToMaxKg * 100) / 100,
    remainingToMaxLbs: Math.round(remainingToMaxLbs * 100) / 100,
    weeklyRate
  };
}
