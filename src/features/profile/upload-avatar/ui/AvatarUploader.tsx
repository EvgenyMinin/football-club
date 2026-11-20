import { useRef, useState } from 'react';

import { createPortal } from 'react-dom';
import Cropper, { type Area } from 'react-easy-crop';

import { useQueryClient } from '@tanstack/react-query';

import 'react-easy-crop/react-easy-crop.css';

import { uploadAvatar } from 'entities/group';

import { Button } from 'shared/ui';

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener('load', () => resolve(img));
    img.addEventListener('error', () => reject(new Error('Не удалось загрузить изображение')));
    img.src = url;
  });

// Обрезаем область на canvas и превращаем в File
async function getCroppedFile(imageSrc: string, cropArea: Area): Promise<File> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) throw new Error('Canvas 2d недоступен');

  // можно задать целевой размер аватарки, например 512×512
  const size = Math.min(cropArea.width, cropArea.height, 512);
  canvas.width = size;
  canvas.height = size;

  ctx.drawImage(image, cropArea.x, cropArea.y, cropArea.width, cropArea.height, 0, 0, size, size);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Не удалось создать файл'));
        resolve(new File([blob], 'avatar.png', { type: 'image/png' }));
      },
      'image/png',
      0.9,
    );
  });
}

export const AvatarUploader = ({
  userId,
  onSuccess,
}: {
  userId: string;
  onSuccess?: () => void;
}) => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const url = URL.createObjectURL(e.target.files[0]);
      setImageSrc(url);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    }
  };

  // вызывается на каждое изменение выделения — просто сохраняем координаты
  const handleCropComplete = (_croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  const handleSave = async () => {
    if (!imageSrc || !croppedAreaPixels) return;

    setIsUploading(true);
    setError(null);
    try {
      const file = await getCroppedFile(imageSrc, croppedAreaPixels);
      await uploadAvatar(userId, file);

      queryClient.invalidateQueries({ queryKey: ['group'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });

      setImageSrc(null);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Ошибка загрузки');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileChange}
      />

      <Button
        variant="secondary"
        onClick={() => fileInputRef.current?.click()}
        isLoading={isUploading}
      >
        Загрузить фото
      </Button>

      {error && <div className="mt-2 text-xs text-red-400">{error}</div>}

      {imageSrc &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm">
            <div className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
              <h3 className="mb-4 text-center text-lg font-bold text-slate-100">Обрежьте фото</h3>

              <div className="relative h-72 w-full">
                <Cropper
                  image={imageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={handleCropComplete}
                />
              </div>

              <label className="mt-4 block text-xs text-slate-400">
                Масштаб
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="mt-2 w-full accent-sky-500"
                />
              </label>

              <div className="mt-6 flex gap-3">
                <Button
                  variant="secondary"
                  onClick={() => setImageSrc(null)}
                  className="flex-1"
                  disabled={isUploading}
                >
                  Отмена
                </Button>
                <Button onClick={handleSave} isLoading={isUploading} className="flex-1">
                  Сохранить
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
