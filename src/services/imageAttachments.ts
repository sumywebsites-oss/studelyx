const MAX_IMAGE_SIDE = 1280;
const MAX_IMAGE_BYTES = 700_000;

export async function prepareAttachedImage(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Выберите изображение");
  if (file.size > 12 * 1024 * 1024) throw new Error("Изображение больше 12 МБ");

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Не удалось подготовить изображение");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let quality = 0.82;
  let result = canvas.toDataURL("image/jpeg", quality);
  while (dataUrlBytes(result) > MAX_IMAGE_BYTES && quality > 0.46) {
    quality -= 0.1;
    result = canvas.toDataURL("image/jpeg", quality);
  }
  if (dataUrlBytes(result) > MAX_IMAGE_BYTES) throw new Error("Не удалось уменьшить фото. Выберите другое изображение");
  return result;
}

function dataUrlBytes(value: string) {
  const comma = value.indexOf(",");
  return Math.ceil(((comma >= 0 ? value.length - comma - 1 : value.length) * 3) / 4);
}
