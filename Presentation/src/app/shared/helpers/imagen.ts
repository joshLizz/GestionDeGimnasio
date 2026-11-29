const TIPOS_PERMITIDOS = ['image/png', 'image/jpeg', 'image/webp'];
const MAXIMO_BYTES = 2 * 1024 * 1024;

// Convierte la foto elegida o tomada con la cámara en un data URL JPEG que la API acepta
// (PNG, JPEG o WEBP de 2 MB como máximo). Las fotos de celular pesan varios MB,
// por eso se reduce el lado mayor a 800 px antes de enviarla.
export async function fotoComoDataUrl(archivo: File, ladoMaximo = 800): Promise<string> {
  if (!TIPOS_PERMITIDOS.includes(archivo.type)) {
    throw new Error('La foto debe ser una imagen PNG, JPEG o WEBP.');
  }

  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const contexto = lienzo.getContext('2d');
  if (!contexto) {
    throw new Error('El dispositivo no permite procesar la imagen.');
  }
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();

  const dataUrl = lienzo.toDataURL('image/jpeg', 0.85);
  // El base64 ocupa 4/3 del tamaño real del archivo.
  const bytes = Math.ceil(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
  if (bytes > MAXIMO_BYTES) {
    throw new Error('La foto supera los 2 MB permitidos.');
  }
  return dataUrl;
}
