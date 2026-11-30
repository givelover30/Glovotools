export type MeasurementSystem = 'metric' | 'imperial';
export type BmiCategory = 'Underweight' | 'Healthy weight' | 'Overweight' | 'Obesity';
export type BmiPrimeInterpretation = 'Below the BMI 25 reference threshold' | 'At the BMI 25 reference threshold' | 'Above the BMI 25 reference threshold';

export interface BmiPrimeInput {
  height: number; // cm or inches
  weight: number; // kg or lbs
  system: MeasurementSystem;
  age?: number;
  sex?: 'male' | 'female' | 'other';
}

export interface BmiPrimeResult {
  isValid: boolean;
  errors: string[];
  heightCm: number;
  heightInches: number;
  weightKg: number;
  weightLbs: number;
  bmi: number;
  bmiPrime: number;
  bmiCategory: BmiCategory;
  interpretation: BmiPrimeInterpretation;
  percentageDifference: number; // e.g. -20 for 20% below, +10 for 10% above
  healthyWeightMinKg: number;
  healthyWeightMaxKg: number;
  healthyWeightMinLbs: number;
  healthyWeightMaxLbs: number;
}

export function calculateBmiPrime(input: BmiPrimeInput): BmiPrimeResult {
  const errors: string[] = [];

  const height = Number(input.height);
  const weight = Number(input.weight);

  if (isNaN(height) || height <= 0) {
    errors.push('Height must be a positive number.');
  }
  if (isNaN(weight) || weight <= 0) {
    errors.push('Weight must be a positive number.');
  }

  let heightCm = 0;
  let heightInches = 0;
  let weightKg = 0;
  let weightLbs = 0;

  if (input.system === 'metric') {
    heightCm = height;
    heightInches = height / 2.54;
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
    weightLbs = weight;
    weightKg = weight / 2.20462262;

    if (heightInches < 20 || heightInches > 100) {
      errors.push('Height is outside plausible limits (20–100 inches).');
    }
    if (weightLbs < 44 || weightLbs > 880) {
      errors.push('Weight is outside plausible limits (44–880 lbs).');
    }
  }

  const isValid = errors.length === 0;

  const heightM = heightCm / 100;
  let bmi = 0;
  if (heightM > 0) {
    bmi = weightKg / (heightM * heightM);
  }

  const bmiPrime = bmi / 25;
  const percentageDifference = (bmiPrime - 1) * 100;

  let bmiCategory: BmiCategory = 'Healthy weight';
  if (bmi < 18.5) {
    bmiCategory = 'Underweight';
  } else if (bmi < 25.0) {
    bmiCategory = 'Healthy weight';
  } else if (bmi < 30.0) {
    bmiCategory = 'Overweight';
  } else {
    bmiCategory = 'Obesity';
  }

  let interpretation: BmiPrimeInterpretation = 'At the BMI 25 reference threshold';
  if (bmiPrime < 0.9995) {
    interpretation = 'Below the BMI 25 reference threshold';
  } else if (bmiPrime > 1.0005) {
    interpretation = 'Above the BMI 25 reference threshold';
  }

  // Healthy-weight reference range (BMI 18.5 to 24.99)
  const healthyWeightMinKg = 18.5 * (heightM * heightM);
  const healthyWeightMaxKg = 24.99 * (heightM * heightM);
  const healthyWeightMinLbs = healthyWeightMinKg * 2.20462262;
  const healthyWeightMaxLbs = healthyWeightMaxKg * 2.20462262;

  return {
    isValid,
    errors,
    heightCm,
    heightInches,
    weightKg,
    weightLbs,
    bmi: Math.round(bmi * 100) / 100,
    bmiPrime: Math.round(bmiPrime * 1000) / 1000,
    bmiCategory,
    interpretation,
    percentageDifference: Math.round(percentageDifference * 10) / 10,
    healthyWeightMinKg: Math.round(healthyWeightMinKg * 10) / 10,
    healthyWeightMaxKg: Math.round(healthyWeightMaxKg * 10) / 10,
    healthyWeightMinLbs: Math.round(healthyWeightMinLbs * 10) / 10,
    healthyWeightMaxLbs: Math.round(healthyWeightMaxLbs * 10) / 10
  };
}
