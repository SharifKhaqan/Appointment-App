const admin = require('firebase-admin');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { randomUUID } = require('crypto');

admin.initializeApp();

const db = admin.firestore();
const auth = admin.auth();
const storage = admin.storage();
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';

exports.deleteDoctorAccount = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be signed in to perform this action.');
  }

  const callerUid = request.auth.uid;
  const callerEmail = request.auth.token.email;
  const doctorId = request.data?.doctorId;

  if (typeof doctorId !== 'string' || doctorId.trim().length === 0) {
    throw new HttpsError('invalid-argument', 'A valid doctor id is required.');
  }

  let isAdmin = typeof callerEmail === 'string' && callerEmail.toLowerCase() === ADMIN_EMAIL;

  if (!isAdmin) {
    const callerDoc = await db.collection('users').doc(callerUid).get();
    isAdmin = callerDoc.exists && callerDoc.data()?.role === 'admin';
  }

  if (!isAdmin) {
    throw new HttpsError('permission-denied', 'Only admins can delete doctor accounts.');
  }

  const doctorRef = db.collection('users').doc(doctorId);
  const doctorSnap = await doctorRef.get();

  if (!doctorSnap.exists) {
    throw new HttpsError('not-found', 'Doctor profile was not found.');
  }

  if (doctorSnap.data()?.role !== 'doctor') {
    throw new HttpsError('failed-precondition', 'This account is not a doctor profile.');
  }

  try {
    await auth.deleteUser(doctorId);
  } catch (error) {
    if (error?.code !== 'auth/user-not-found') {
      throw new HttpsError('internal', 'Unable to delete the doctor auth account.');
    }
  }

  await doctorRef.delete();

  return { success: true };
});

exports.uploadDoctorPhoto = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be signed in to upload a doctor photo.');
  }

  const base64 = request.data?.base64;
  const contentType = request.data?.contentType;
  const fileId = request.data?.fileId;
  const pathPrefix = request.data?.pathPrefix;

  if (typeof base64 !== 'string' || base64.trim().length === 0) {
    throw new HttpsError('invalid-argument', 'A valid base64 image is required.');
  }

  if (typeof contentType !== 'string' || contentType.trim().length === 0) {
    throw new HttpsError('invalid-argument', 'A valid image content type is required.');
  }

  if (typeof fileId !== 'string' || fileId.trim().length === 0) {
    throw new HttpsError('invalid-argument', 'A valid file id is required.');
  }

  if (typeof pathPrefix !== 'string' || pathPrefix.trim().length === 0) {
    throw new HttpsError('invalid-argument', 'A valid storage path is required.');
  }

  try {
    const bucket = storage.bucket();
    const extension = contentType.split('/')[1]?.toLowerCase() || 'jpg';
    const objectPath = `${pathPrefix}/${fileId}.${extension}`;
    const token = randomUUID();
    const file = bucket.file(objectPath);

    await file.save(Buffer.from(base64, 'base64'), {
      metadata: {
        contentType,
        metadata: {
          firebaseStorageDownloadTokens: token,
        },
      },
      resumable: false,
    });

    const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(objectPath)}?alt=media&token=${token}`;

    return { downloadUrl };
  } catch (error) {
    console.error('uploadDoctorPhoto failed', error);
    throw new HttpsError('internal', 'Unable to upload the doctor photo right now.');
  }
});
