export type MeasurementSystem = 'metric' | 'imperial';
export type BmiCategory = 'Underweight' | 'Healthy weight' | 'Overweight' | 'Obesity';
export type WhtrInterpretation = 'Lower central-adiposity screening range' | 'Increased central-adiposity screening range' | 'Higher central-adiposity screening range';
export type SportType = 'strength' | 'powerlifting' | 'weightlifting' | 'football' | 'basketball' | 'running' | 'cycling' | 'swimming' | 'combat' | 'tennis' | 'crossfit' | 'other';
export type TrainingLevel = 'recreational' | 'amateur' | 'competitive' | 'professional';

export interface AthleteBmiInput {
  age: number;
  height: number; // cm or inches
  weight: number; // kg or lbs
  system: MeasurementSystem;
  sportType?: SportType;
  trainingLevel?: TrainingLevel;
  waist?: number; // cm or inches
  bodyFat?: number; // percentage (0 - 100)
  prevWeight?: number; // kg or lbs
}

export interface AthleteBmiResult {
  isValid: boolean;
  isEligibleForAthlete: boolean;
  errors: string[];
  age: number;
  heightCm: number;
  heightInches: number;
  weightKg: number;
  weightLbs: number;
  bmi: number;
  bmiCategory: BmiCategory;
  healthyWeightMinKg: number;
  healthyWeightMaxKg: number;
  healthyWeightMinLbs: number;
  healthyWeightMaxLbs: number;
  waistSupplied: boolean;
  waistValue?: number;
  whtr?: number;
  whtrInterpretation?: WhtrInterpretation;
  bodyFatSupplied: boolean;
  bodyFatPercentage?: number;
  prevWeightSupplied: boolean;
  prevWeightKg?: number;
  prevWeightLbs?: number;
  weightChangeKg?: number;
  weightChangeLbs?: number;
  weightChangePercent?: number;
  sportType?: SportType;
  trainingLevel?: TrainingLevel;
}

export function calculateAthleteBmi(input: AthleteBmiInput): AthleteBmiResult {
  const errors: string[] = [];

  const age = Number(input.age);
  const height = Number(input.height);
  const weight = Number(input.weight);
  const waist = input.waist !== undefined && input.waist !== null && !isNaN(Number(input.waist)) ? Number(input.waist) : undefined;
  const bodyFat = input.bodyFat !== undefined && input.bodyFat !== null && !isNaN(Number(input.bodyFat)) ? Number(input.bodyFat) : undefined;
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
  if (waist !== undefined && waist <= 0) {
    errors.push('Waist circumference must be a positive number.');
  }
  if (bodyFat !== undefined && (bodyFat <= 0 || bodyFat >= 100)) {
    errors.push('Body fat percentage must be greater than 0 and less than 100.');
  }
  if (prevWeight !== undefined && prevWeight <= 0) {
    errors.push('Previous weight must be a positive number.');
  }

  const isEligibleForAthlete = !isNaN(age) && age >= 20;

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
    if (weightKg < 30 || weightKg > 350) {
      errors.push('Weight is outside plausible limits (30–350 kg).');
    }
    if (waist !== undefined && (waist < 30 || waist > 250)) {
      errors.push('Waist circumference is outside plausible limits (30–250 cm).');
    }
  } else {
    heightInches = height;
    heightCm = height * 2.54;
    weightLbs = weight;
    weightKg = weight / 2.20462262;

    if (heightInches < 20 || heightInches > 100) {
      errors.push('Height is outside plausible limits (20–100 inches).');
    }
    if (weightLbs < 66 || weightLbs > 770) {
      errors.push('Weight is outside plausible limits (66–770 lbs).');
    }
    if (waist !== undefined && (waist < 12 || waist > 100)) {
      errors.push('Waist circumference is outside plausible limits (12–100 inches).');
    }
  }

  const isValid = errors.length === 0;

  const heightM = heightCm / 100;
  let bmi = 0;
  if (heightM > 0) {
    bmi = weightKg / (heightM * heightM);
  }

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

  // Healthy-weight reference range (BMI 18.5 to 24.99)
  const healthyWeightMinKg = 18.5 * (heightM * heightM);
  const healthyWeightMaxKg = 24.99 * (heightM * heightM);
  const healthyWeightMinLbs = healthyWeightMinKg * 2.20462262;
  const healthyWeightMaxLbs = healthyWeightMaxKg * 2.20462262;

  // Waist-to-Height Ratio
  let waistSupplied = false;
  let whtr: number | undefined;
  let whtrInterpretation: WhtrInterpretation | undefined;

  if (waist !== undefined) {
    waistSupplied = true;
    whtr = waist / height;
    if (whtr < 0.5) {
      whtrInterpretation = 'Lower central-adiposity screening range';
    } else if (whtr < 0.6) {
      whtrInterpretation = 'Increased central-adiposity screening range';
    } else {
      whtrInterpretation = 'Higher central-adiposity screening range';
    }
  }

  // Body Fat
  const bodyFatSupplied = bodyFat !== undefined;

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
      prevWeightKgVal = prevWeight / 2.20462262;
    }
    weightChangeKg = weightKg - prevWeightKgVal;
    weightChangeLbs = weightLbs - prevWeightLbsVal;
    weightChangePercent = (weightChangeKg / prevWeightKgVal) * 100;
  }

  return {
    isValid,
    isEligibleForAthlete,
    errors,
    age,
    heightCm,
    heightInches,
    weightKg,
    weightLbs,
    bmi: Math.round(bmi * 100) / 100,
    bmiCategory,
    healthyWeightMinKg: Math.round(healthyWeightMinKg * 10) / 10,
    healthyWeightMaxKg: Math.round(healthyWeightMaxKg * 10) / 10,
    healthyWeightMinLbs: Math.round(healthyWeightMinLbs * 10) / 10,
    healthyWeightMaxLbs: Math.round(healthyWeightMaxLbs * 10) / 10,
    waistSupplied,
    waistValue: waist,
    whtr: whtr !== undefined ? Math.round(whtr * 1000) / 1000 : undefined,
    whtrInterpretation,
    bodyFatSupplied,
    bodyFatPercentage: bodyFat,
    prevWeightSupplied,
    prevWeightKg: prevWeightKgVal !== undefined ? Math.round(prevWeightKgVal * 10) / 10 : undefined,
    prevWeightLbs: prevWeightLbsVal !== undefined ? Math.round(prevWeightLbsVal * 10) / 10 : undefined,
    weightChangeKg: weightChangeKg !== undefined ? Math.round(weightChangeKg * 10) / 10 : undefined,
    weightChangeLbs: weightChangeLbs !== undefined ? Math.round(weightChangeLbs * 10) / 10 : undefined,
    weightChangePercent: weightChangePercent !== undefined ? Math.round(weightChangePercent * 100) / 100 : undefined,
    sportType: input.sportType,
    trainingLevel: input.trainingLevel
  };
}
