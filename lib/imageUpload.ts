import * as FileSystem from 'expo-file-system/legacy';

function getFileExtension(uri: string) {
  const cleanUri = uri.split('?')[0] ?? uri;
  const parts = cleanUri.split('.');
  const extension = parts[parts.length - 1];

  return extension && extension !== cleanUri ? extension.toLowerCase() : 'jpg';
}

function getContentType(extension: string) {
  switch (extension) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    default:
      return 'image/jpeg';
  }
}

async function uriToBase64(uri: string) {
  try {
    return await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch {
    throw new Error('Unable to read the selected image file.');
  }
}

export async function uploadImageFromUri(
  uri: string,
  _pathPrefix: string,
  _fileId: string
) {
  if (!uri) {
    throw new Error('No image was provided.');
  }

  if (uri.startsWith('https://') || uri.startsWith('http://')) {
    return uri;
  }

  const extension = getFileExtension(uri);
  const base64Image = await uriToBase64(uri);
  const contentType = getContentType(extension);

  // This app stores images inline as data URLs, so we guard against Firestore document size limits here.
  if (base64Image.length > 700000) {
    throw new Error('Selected image is too large. Please choose a smaller photo.');
  }

  return `data:${contentType};base64,${base64Image}`;
}
