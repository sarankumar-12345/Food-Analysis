export interface SampleDish {
  id: string;
  label: string;
  subtitle: string;
  imageUrl: string;
  suggestedPortion: string;
}

export const SAMPLE_DISHES: SampleDish[] = [
  {
    id: 'salmon-bowl',
    label: 'Salmon Grain Bowl',
    subtitle: 'Quinoa · Avocado · Edamame',
    imageUrl: '/src/assets/images/sample_salmon_bowl_1797828420956.jpg',
    suggestedPortion: '1 medium bowl (~380 g)',
  },
  {
    id: 'mediterranean-salad',
    label: 'Chickpea Salad',
    subtitle: 'Feta · Tomato · Herbs',
    imageUrl: '/src/assets/images/sample_mediterranean_salad_1797828420935.jpg',
    suggestedPortion: '1 large salad bowl (~300 g)',
  },
  {
    id: 'avocado-toast',
    label: 'Avocado Egg Toast',
    subtitle: 'Sourdough · Poached eggs',
    imageUrl: '/src/assets/images/sample_avocado_toast_1797828422934.jpg',
    suggestedPortion: '1 thick slice with 2 eggs',
  },
  {
    id: 'berry-oatmeal',
    label: 'Berry Oatmeal',
    subtitle: 'Blueberries · Walnuts · Chia',
    imageUrl: '/src/assets/images/sample_berry_oatmeal_1797828421951.jpg',
    suggestedPortion: '1 warm bowl (~280 g)',
  },
];

export async function urlToCompressedDataUrl(
  url: string,
  maxDimension = 1024,
  quality = 0.82
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load sample image.');
  }
  const blob = await response.blob();
  return blobToCompressedDataUrl(blob, maxDimension, quality);
}

export async function blobToCompressedDataUrl(
  blob: Blob,
  maxDimension = 1024,
  quality = 0.82
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not decode image file.'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas is unavailable for image processing.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    return { dataUrl, base64, mimeType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function createThumbnailDataUrl(dataUrl: string, maxDimension = 360): Promise<string> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image thumbnail failed.'));
      image.src = dataUrl;
    });
    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return dataUrl;
  }
}
