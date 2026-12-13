import { AppLanguage } from '../i18n/types';
import { WordContextExplanation } from '../types';

export interface WordContextDisplayModel {
  inContextPrimary: string;
  inContextSecondary: string;
  isMissingEnglishGloss: boolean;
  unavailableMessage: string;
  generalMeaning: string;
  exampleMeaning: string;
}

/**
 * Resolve localized display strings for WordContextModal without ever falling back
 * to Vietnamese `.vi` / unverified `original_term` fields in English mode.
 */
export function resolveWordContextDisplay(
  data: Pick<
    WordContextExplanation,
    | 'vi_in_context'
    | 'en_in_context'
    | 'general_meaning'
    | 'general_meaning_vi'
    | 'general_meaning_en'
    | 'example_vi'
    | 'example_en'
    | 'is_local'
  >,
  appLanguage: AppLanguage,
  noEnglishFallback: string
): WordContextDisplayModel {
  if (appLanguage === 'en') {
    const enInContext = (data.en_in_context || '').trim();
    const generalMeaningEn =
      (data.general_meaning_en || '').trim() ||
      (!data.is_local ? (data.general_meaning || '').trim() : '');
    const exampleEn = (data.example_en || '').trim();

    return {
      inContextPrimary: enInContext,
      inContextSecondary: '',
      isMissingEnglishGloss: !enInContext,
      unavailableMessage: !enInContext ? noEnglishFallback : '',
      generalMeaning: generalMeaningEn,
      exampleMeaning: exampleEn,
    };
  }

  const viInContext = (data.vi_in_context || '').trim();
  const enInContext = (data.en_in_context || '').trim();
  const generalMeaningVi =
    (data.general_meaning_vi || '').trim() || (data.general_meaning || '').trim();
  const exampleVi = (data.example_vi || '').trim();

  return {
    inContextPrimary: viInContext,
    inContextSecondary: enInContext && enInContext !== viInContext ? enInContext : '',
    isMissingEnglishGloss: false,
    unavailableMessage: '',
    generalMeaning: generalMeaningVi,
    exampleMeaning: exampleVi,
  };
}
