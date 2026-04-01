import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function calculateBMR(weight: number, height: number, age: number): number {
  // Mifflin-St Jeor: (10 × weight) + (6.25 × height) – (5 × age) + 5
  return (10 * weight) + (6.25 * height) - (5 * age) + 5;
}

export function calculateTDEE(bmr: number, lifestyle: string, activityHours: number): number {
  const lifestyleFactors: Record<string, number> = {
    'Sedentary': 1.2,
    'Lightly Active': 1.3,
    'Active': 1.45,
    'Very Active': 1.6
  };
  
  const baseFactor = lifestyleFactors[lifestyle] || 1.2;
  // Each hour of intentional exercise per week adds approx 0.04 to the factor
  // (Assuming 1 hour of exercise is ~300-400 kcal, which is roughly 0.2-0.3 of a typical BMR)
  const trainingBonus = (activityHours / 7) * 0.3; 
  const activityLevel = Math.min(1.9, baseFactor + trainingBonus);
  
  return bmr * activityLevel;
}

export function getActivityMultiplier(lifestyle: string, activityHours: number): number {
  const lifestyleFactors: Record<string, number> = {
    'Sedentary': 1.2,
    'Lightly Active': 1.3,
    'Active': 1.45,
    'Very Active': 1.6
  };
  
  const baseFactor = lifestyleFactors[lifestyle] || 1.2;
  const trainingBonus = (activityHours / 7) * 0.3; 
  return Math.min(1.9, baseFactor + trainingBonus);
}

export function getAge(birthYear: number): number {
  return new Date().getFullYear() - birthYear;
}

export function lbsToKg(lbs: number): number {
  return lbs * 0.453592;
}

export function kgToLbs(kg: number): number {
  return kg / 0.453592;
}

export function ftInToCm(ft: number, inch: number): number {
  return (ft * 30.48) + (inch * 2.54);
}

export function cmToFtIn(cm: number): { ft: number; in: number } {
  const totalInches = cm / 2.54;
  let ft = Math.floor(totalInches / 12);
  let inch = Math.round(totalInches % 12);
  if (inch === 12) {
    ft += 1;
    inch = 0;
  }
  return { ft, in: inch };
}

export const compressImage = (base64: string, maxWidth = 800, maxHeight = 800, quality = 0.7): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
  });
};
