/**
 * Склоняет русские слова в зависимости от числа.
 * pluralize(1, ['матч', 'матча', 'матчей']) -> '1 матч'
 */
export const pluralize = (count: number, forms: [string, string, string]): string => {
  const rule = new Intl.PluralRules('ru-RU').select(count);

  let form = forms[2]; // матчей (для 5, 6, 7...)
  if (rule === 'one')
    form = forms[0]; // матч (для 1, 21, 31...)
  else if (rule === 'few') form = forms[1]; // матча (для 2, 3, 4, 22...)

  return `${count} ${form}`;
};
