# Appointment App

A role-based mobile appointment booking app built with Expo, React Native, TypeScript, Expo Router, and Firebase.

The app supports three user roles:

- `Patient`
- `Doctor`
- `Admin`

Patients can register, log in, browse doctors, book appointments, and view booking history. Admin users can manage doctors and appointments. Doctors can view assigned appointments and update appointment status.

## Features

### Patient

- Register and log in with Firebase Authentication
- View available doctors
- Book `In-Clinic` or `Virtual` appointments
- Select date, time, and booking mode
- View appointment history

### Admin

- View dashboard metrics
- Add doctor accounts
- View, edit, and delete doctor profiles
- View all appointments
- Update appointment status

### Doctor

- Log in to the doctor dashboard
- View assigned appointments
- Mark appointments as `completed` or `cancelled`

## Tech Stack

- Expo
- React Native
- TypeScript
- Expo Router
- Firebase Authentication
- Cloud Firestore
- Firebase Cloud Functions
- Expo Image Picker
- Expo Image

## Project Structure

```text
appointmentApp/
  app/
    (tabs)/index.tsx              Landing / onboarding screen
    _layout.tsx                   Root navigation layout
    login.tsx                     Login screen
    register.tsx                  Patient registration
    admin.tsx                     Admin dashboard
    admin-add-doctor.tsx          Add doctor screen
    admin-edit-doctor.tsx         Edit doctor screen
    admin-view-doctors.tsx        View/manage doctors
    admin-view-appointments.tsx   View/manage all appointments
    patient.tsx                   Patient dashboard
    patient-book-appointments.tsx Patient appointment booking
    patient-booking-history.tsx   Patient booking history
    doctor.tsx                    Doctor dashboard
  components/
    AdminTopBar.tsx               Shared dashboard top bar
    DoctorForm.tsx                Reusable doctor form
  lib/
    firebase.ts                   Firebase app/auth/db/functions/storage setup
    imageUpload.ts                Image conversion helper
  assets/
    images/                       App images and logo
  functions/
    index.js                      Firebase callable functions
  scripts/
    reset-project.js              Optional Expo starter reset helper
```

## Getting Started

### Requirements

- Node.js
- npm
- Expo tooling
- Android Studio or a physical Android device
- Xcode / iOS Simulator for iOS testing on macOS
- A Firebase project

### Install Dependencies

```bash
npm install
```

Cloud Functions have their own dependencies:

```bash
cd functions
npm install
```

### Environment Variables

Create a local `.env` file in the project root by copying `.env.example`:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Then fill in the Firebase values:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=your-firebase-api-key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-app-id
```

The app reads these values in `lib/firebase.ts`.



### Start the App

```bash
npm run start
```

### Run on Android

```bash
npm run android
```

### Run on iOS

```bash
npm run ios
```

### Run Lint

```bash
npm run lint
```

## Firebase Setup

Enable these Firebase services:

- Authentication
- Cloud Firestore
- Cloud Functions

Authentication provider required:

- Email/Password

Main Firestore collections:

- `users`
- `appointments`

### `users` Collection

Typical fields:

- `uid`
- `fullName`
- `email`
- `authEmail`
- `role`
- `photoUri`
- `specialization`
- `experience`
- `department`
- `qualification`
- `licenseNo`
- `hospital`
- `contactNumber`
- `consultationFee`
- `createdAt`

### `appointments` Collection

Typical fields:

- `patientId`
- `patientEmail`
- `doctorId`
- `doctorEmail`
- `date`
- `time`
- `mode`
- `status`
- `createdAt`

Appointment statuses used by the app:

- `pending`
- `upcoming`
- `approved`
- `completed`
- `cancelled`

## Admin Account

The app expects admin users to have a Firestore profile in the `users` collection with:

```js
role: 'admin'
```

Doctor and patient routing also depends on the `role` value stored in Firestore.

## Cloud Functions

Firebase callable functions are defined in `functions/index.js`.

Current functions:

- `deleteDoctorAccount`
- `uploadDoctorPhoto`

The app currently uses `deleteDoctorAccount` when deleting doctors from the admin panel.

If using `ADMIN_EMAIL` for extra admin validation, configure it in the Firebase Functions environment before deployment.



## Image Handling

Images are selected with Expo Image Picker. The current client helper stores selected images as inline data URLs with a size guard.

For a larger production app, Firebase Storage is the preferred long-term approach for profile and doctor images.

## Useful Files

- `app/login.tsx`
- `app/register.tsx`
- `app/admin.tsx`
- `app/admin-view-doctors.tsx`
- `app/patient-book-appointments.tsx`
- `app/doctor.tsx`
- `components/AdminTopBar.tsx`
- `components/DoctorForm.tsx`
- `lib/firebase.ts`
- `lib/imageUpload.ts`
- `functions/index.js`

## Version

App version: `1.0.0`

