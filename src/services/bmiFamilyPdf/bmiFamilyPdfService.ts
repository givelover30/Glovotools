import type { GeneratedBmiFamilyPdf, BmiFamilyToolId } from './bmiFamilyPdfTypes.ts';
import { generateAdultBmiPdf, type AdultBmiPdfInput } from './reports/adultBmiPdf.ts';
import { generateChildTeenBmiPdf, type ChildTeenBmiPdfInput } from './reports/childTeenBmiPdf.ts';
import { generatePregnancyWeightGainPdf, type PregnancyWeightGainPdfInput } from './reports/pregnancyWeightGainPdf.ts';
import { generateSeniorBmiPdf, type SeniorBmiPdfInput } from './reports/seniorBmiPdf.ts';
import { generateSharedAthleteBmiPdf } from './reports/athleteBmiPdf.ts';
import type { AthleteBmiPdfInput } from '../athleteBmiPdfService.ts';
import { generateBmiPrimePdf, type BmiPrimePdfInput } from './reports/bmiPrimePdf.ts';
import { generatePonderalIndexPdf, type PonderalIndexPdfInput } from './reports/ponderalIndexPdf.ts';

export const BmiFamilyPdfService = {
  generateAdultBmi(input: AdultBmiPdfInput): GeneratedBmiFamilyPdf {
    return generateAdultBmiPdf(input);
  },

  generateChildTeenBmi(input: ChildTeenBmiPdfInput): GeneratedBmiFamilyPdf {
    return generateChildTeenBmiPdf(input);
  },

  generatePregnancyWeightGain(input: PregnancyWeightGainPdfInput): GeneratedBmiFamilyPdf {
    return generatePregnancyWeightGainPdf(input);
  },

  generateSeniorBmi(input: SeniorBmiPdfInput): GeneratedBmiFamilyPdf {
    return generateSeniorBmiPdf(input);
  },

  generateAthleteBmi(input: AthleteBmiPdfInput): GeneratedBmiFamilyPdf {
    return generateSharedAthleteBmiPdf(input);
  },

  generateBmiPrime(input: BmiPrimePdfInput): GeneratedBmiFamilyPdf {
    return generateBmiPrimePdf(input);
  },

  generatePonderalIndex(input: PonderalIndexPdfInput): GeneratedBmiFamilyPdf {
    return generatePonderalIndexPdf(input);
  },

  downloadReport(generated: GeneratedBmiFamilyPdf): { filename: string; byteLength: number } {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob([new Uint8Array(generated.bytes)], { type: 'application/pdf' });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = generated.filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 5000);
    }

    return {
      filename: generated.filename,
      byteLength: generated.bytes.byteLength
    };
  }
};
