export type MeasurementSystem = 'metric' | 'imperial';

export interface PonderalIndexInput {
  age: number;
  height: number; // cm or inches
  weight: number; // kg or lbs
  system: MeasurementSystem;
  sex?: 'male' | 'female' | 'other';
  prevWeight?: number; // kg or lbs
}

export interface PonderalIndexResult {
  isValid: boolean;
  isEligible: boolean;
  errors: string[];
  age: number;
  heightCm: number;
  heightInches: number;
  heightMeters: number;
  weightKg: number;
  weightLbs: number;
  ponderalIndex: number; // kg/m³
  bmi: number; // kg/m²
  prevWeightSupplied: boolean;
  prevWeightKg?: number;
  prevWeightLbs?: number;
  weightChangeKg?: number;
  weightChangeLbs?: number;
  weightChangePercent?: number;
}

export function calculatePonderalIndex(input: PonderalIndexInput): PonderalIndexResult {
  const errors: string[] = [];

  const age = Number(input.age);
  const height = Number(input.height);
  const weight = Number(input.weight);
  const prevWeight = input.prevWeight !== undefined && input.prevWeight !== null && !isNaN(Number(input.prevWeight)) ? Number(input.prevWeight) : undefined;

  if (isNaN(age) || age <= 0 || age > 120) {
    errors.push('Age must be a valid number between 1 and 120.');
  }
  if (isNaN(height) || height <= 0) {
    errors.push('Height must be a positive number.');
  }
  if (isNaN(weight) || weight <= 0) {
    errors.push('Weight must be a positive number.');
  }
  if (prevWeight !== undefined && prevWeight <= 0) {
    errors.push('Previous weight must be a positive number.');
  }

  const isEligible = !isNaN(age) && age >= 20;

  let heightCm = 0;
  let heightInches = 0;
  let heightMeters = 0;
  let weightKg = 0;
  let weightLbs = 0;

  if (input.system === 'metric') {
    heightCm = height;
    heightInches = height / 2.54;
    heightMeters = height / 100;
    weightKg = weight;
    weightLbs = weight * 2.20462262;

    if (heightCm < 50 || heightCm > 250) {
      errors.push('Height is outside plausible limits (50–250 cm).');
    }
    if (weightKg < 20 || weightKg > 400) {
      errors.push('Weight is outside plausible limits (20–400 kg).');
    }
  } else {
    heightInches = height;
    heightCm = height * 2.54;
    heightMeters = height * 0.0254;
    weightLbs = weight;
    weightKg = weight * 0.45359237;

    if (heightInches < 20 || heightInches > 100) {
      errors.push('Height is outside plausible limits (20–100 inches).');
    }
    if (weightLbs < 44 || weightLbs > 880) {
      errors.push('Weight is outside plausible limits (44–880 lbs).');
    }
  }

  const isValid = errors.length === 0;

  let ponderalIndex = 0;
  let bmi = 0;

  if (isValid && heightMeters > 0) {
    ponderalIndex = weightKg / (heightMeters * heightMeters * heightMeters);
    bmi = weightKg / (heightMeters * heightMeters);
  }

  // Weight Change
  let prevWeightSupplied = false;
  let prevWeightKgVal: number | undefined;
  let prevWeightLbsVal: number | undefined;
  let weightChangeKg: number | undefined;
  let weightChangeLbs: number | undefined;
  let weightChangePercent: number | undefined;

  if (prevWeight !== undefined) {
    prevWeightSupplied = true;
    if (input.system === 'metric') {
      prevWeightKgVal = prevWeight;
      prevWeightLbsVal = prevWeight * 2.20462262;
    } else {
      prevWeightLbsVal = prevWeight;
      prevWeightKgVal = prevWeight * 0.45359237;
    }
    weightChangeKg = weightKg - prevWeightKgVal;
    weightChangeLbs = weightLbs - prevWeightLbsVal;
    weightChangePercent = (weightChangeKg / prevWeightKgVal) * 100;
  }

  return {
    isValid,
    isEligible,
    errors,
    age,
    heightCm,
    heightInches,
    heightMeters,
    weightKg,
    weightLbs,
    ponderalIndex: Math.round(ponderalIndex * 10000) / 10000,
    bmi: Math.round(bmi * 100) / 100,
    prevWeightSupplied,
    prevWeightKg: prevWeightKgVal !== undefined ? Math.round(prevWeightKgVal * 10) / 10 : undefined,
    prevWeightLbs: prevWeightLbsVal !== undefined ? Math.round(prevWeightLbsVal * 10) / 10 : undefined,
    weightChangeKg: weightChangeKg !== undefined ? Math.round(weightChangeKg * 10) / 10 : undefined,
    weightChangeLbs: weightChangeLbs !== undefined ? Math.round(weightChangeLbs * 10) / 10 : undefined,
    weightChangePercent: weightChangePercent !== undefined ? Math.round(weightChangePercent * 100) / 100 : undefined
  };
}
