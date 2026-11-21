import { supabase } from 'shared/index';

const deleteOldAvatar = async (currentUrl: string | null) => {
  if (!currentUrl) return;

  try {
    const marker = '/storage/v1/object/public/avatars/';
    const idx = currentUrl.indexOf(marker);
    if (idx === -1) return;

    const rawPath = currentUrl.slice(idx + marker.length);
    const filePath = decodeURIComponent(rawPath.split('?')[0]);

    const { error } = await supabase.storage.from('avatars').remove([filePath]);
    if (error) console.error('Failed to delete old avatar:', error.message);
  } catch (e) {
    console.error('Failed to delete old avatar:', e);
  }
};

export const uploadAvatar = async (userId: string, file: File): Promise<string> => {
  // 1. Достаём текущий URL до записи нового
  const { data: profile } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', userId)
    .single();

  const fileExt = file.name.split('.').pop() || 'png';
  const filePath = `${userId}-${Date.now()}.${fileExt}`;

  // 2. Загружаем новый файл
  const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, file);

  if (uploadError) {
    console.error('Upload failed:', uploadError);
    throw new Error(`Failed to upload avatar: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error('Public URL not generated');
  }

  // 3. Обновляем профиль
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: data.publicUrl })
    .eq('id', userId);

  if (updateError) throw updateError;

  // 4. Только после успешной записи — удаляем старый файл
  await deleteOldAvatar(profile?.avatar_url ?? null);

  return data.publicUrl;
};
