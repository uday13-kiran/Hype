/**
 * Environment configuration loaded statically from root `.env` via Expo's
 * built-in `EXPO_PUBLIC_` environment variable inlining.
 *
 * IMPORTANT:
 * - Never reference `process.env[dynamicKey]` because Metro replaces
 *   `process.env.EXPO_PUBLIC_*` statically at bundle time.
 * - Never add private secrets (e.g. CLOUDINARY_API_SECRET) here.
 */

export interface AppEnvConfig {
  firebase: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    messagingSenderId: string;
    appId: string;
  };
  cloudinary: {
    cloudName: string;
    uploadPreset: string;
  };
}

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    trimmed.startsWith('your_') ||
    trimmed === 'hype_unsigned_preset' ||
    trimmed.includes('your_project_id')
  ) {
    return trimmed;
  }
  return trimmed;
}

function isPlaceholder(value: string): boolean {
  return (
    !value ||
    value.startsWith('your_') ||
    value.includes('your_project_id') ||
    value.includes('example')
  );
}

export const envConfig: AppEnvConfig = {
  firebase: {
    apiKey: cleanEnvValue(process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
    authDomain: cleanEnvValue(process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
    projectId: cleanEnvValue(process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
    messagingSenderId: cleanEnvValue(process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
    appId: cleanEnvValue(process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
  },
  cloudinary: {
    cloudName: cleanEnvValue(process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME),
    uploadPreset: cleanEnvValue(process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET),
  },
};

export function getMissingFirebaseEnvKeys(): string[] {
  const missing: string[] = [];
  if (isPlaceholder(envConfig.firebase.apiKey)) missing.push('EXPO_PUBLIC_FIREBASE_API_KEY');
  if (isPlaceholder(envConfig.firebase.authDomain)) missing.push('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN');
  if (isPlaceholder(envConfig.firebase.projectId)) missing.push('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  if (isPlaceholder(envConfig.firebase.messagingSenderId)) {
    missing.push('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID');
  }
  if (isPlaceholder(envConfig.firebase.appId)) missing.push('EXPO_PUBLIC_FIREBASE_APP_ID');
  return missing;
}

export function getMissingCloudinaryEnvKeys(): string[] {
  const missing: string[] = [];
  if (isPlaceholder(envConfig.cloudinary.cloudName)) {
    missing.push('EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME');
  }
  if (isPlaceholder(envConfig.cloudinary.uploadPreset)) {
    missing.push('EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET');
  }
  return missing;
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvKeys().length === 0;
}

export function isCloudinaryConfigured(): boolean {
  return getMissingCloudinaryEnvKeys().length === 0;
}
