// Resize a selected photo before storing it with the profile.
export async function prepareProfilePhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPEG, PNG or WebP image.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Choose an image smaller than 8 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("This image could not be opened.");
    });
    if (image.naturalWidth * image.naturalHeight > 40_000_000)
      throw new Error("Choose an image smaller than 40 megapixels.");
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error("This image has no usable dimensions.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo editing is unavailable in this browser.");
    context.fillStyle = "white"; // a JPEG has no transparency: transparent areas become white
    context.fillRect(0, 0, 256, 256);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    const photo = canvas.toDataURL("image/jpeg", 0.76);
    if (!photo.startsWith("data:image/jpeg;base64,") || photo.length > 65536)
      throw new Error("The photo could not be resized. Try a smaller image.");
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
