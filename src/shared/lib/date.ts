import dayjs from 'dayjs';
import 'dayjs/locale/ru';

// Устанавливаем русскую локаль глобально
dayjs.locale('ru');

/**
 * Форматирует дату для отображения в интерфейсе.
 * Пример: "Вторник, 10 ноября"
 */
export const formatDate = (date: string | Date | null | undefined): string => {
  if (!date) return '';

  // Форматируем и делаем первую букву заглавной (в ру-локали dayjs возвращает строчные)
  const formatted = dayjs(date).format('dddd, D MMMM');
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
};

/**
 * Возвращает текущую дату в формате YYYY-MM-DD (для input type="date" и Supabase)
 */
export const getTodayISO = (): string => {
  return dayjs().format('YYYY-MM-DD');
};

/**
 * Возвращает дату завтрашнего дня в формате YYYY-MM-DD
 */
export const getTomorrowISO = (): string => {
  return dayjs().add(1, 'day').format('YYYY-MM-DD');
};

/**
 * Проверяет, является ли дата прошедшей
 */
export const isPastDate = (date: string | Date): boolean => {
  return dayjs(date).isBefore(dayjs(), 'day');
};
