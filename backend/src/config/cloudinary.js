import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';
import https from 'https';

let cloudinaryConfigured = false;
let cloudinaryOverride = null;

/**
 * Configure Cloudinary SDK
 */
export function initCloudinary() {
  if (cloudinaryConfigured) return cloudinary;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    cloudinaryConfigured = true;
    console.log(`[Cloudinary] Configured successfully for cloud: ${cloudName}`);
  } else {
    console.warn('[Cloudinary] Warning: Cloudinary environment variables are missing.');
  }

  return cloudinary;
}

/**
 * For testing purposes: allows injecting a mock Cloudinary service
 * @param {object|null} mock 
 */
export function setCloudinaryOverride(mock) {
  cloudinaryOverride = mock;
}

/**
 * Upload a buffer directly to Cloudinary using upload_stream
 * @param {Buffer} buffer 
 * @param {object} options 
 * @returns {Promise<object>}
 */
export async function uploadToCloudinary(buffer, options = {}) {
  if (cloudinaryOverride?.uploadToCloudinary) {
    return await cloudinaryOverride.uploadToCloudinary(buffer, options);
  }

  initCloudinary();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        // publicId already contains the full folder path; setting `folder` too
        // made Cloudinary store files under "home-management/home-management/...".
        ...(options.publicId
          ? { public_id: options.publicId }
          : { folder: options.folder || process.env.CLOUDINARY_FOLDER || 'home-management' }),
        type: options.type || 'authenticated', // Secure/authenticated storage
        resource_type: 'image',
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        resolve(result);
      }
    );

    const readable = new Readable();
    readable.push(buffer);
    readable.push(null);
    readable.pipe(uploadStream);
  });
}

/**
 * Generate a short-lived signed URL for an authenticated or private asset
 * @param {string} publicId 
 * @param {object} [options] 
 * @returns {string} Signed URL with expiration
 */
export function getSignedDownloadUrl(publicId, options = {}) {
  if (cloudinaryOverride?.getSignedDownloadUrl) {
    return cloudinaryOverride.getSignedDownloadUrl(publicId, options);
  }

  initCloudinary();

  const expiresAt = Math.floor(Date.now() / 1000) + (options.expiresInSeconds || 300); // 5 minutes default

  return cloudinary.utils.private_download_url(publicId, options.format || 'jpg', {
    resource_type: 'image',
    type: options.type || 'authenticated',
    expires_at: expiresAt,
  });
}

/**
 * Stream an authenticated or private image directly from Cloudinary to an Express response
 * @param {string} publicId 
 * @param {object} [options] 
 * @param {import('express').Response} res 
 */
export async function streamCloudinaryImage(publicId, options = {}, res) {
  if (cloudinaryOverride?.streamCloudinaryImage) {
    return await cloudinaryOverride.streamCloudinaryImage(publicId, options, res);
  }

  const signedUrl = getSignedDownloadUrl(publicId, options);

  return new Promise((resolve, reject) => {
    https.get(signedUrl, (streamRes) => {
      if (streamRes.statusCode >= 400) {
        streamRes.resume(); // free the socket
        return reject(new Error(`Failed to retrieve image from Cloudinary (Status: ${streamRes.statusCode})`));
      }

      if (options.mimeType) {
        res.setHeader('Content-Type', options.mimeType);
      }
      res.setHeader('Cache-Control', 'private, max-age=300');

      streamRes.pipe(res);
      streamRes.on('end', resolve);
      streamRes.on('error', reject);
    }).on('error', reject);
  });
}

export default cloudinary;
