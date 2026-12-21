import type { Persistence } from 'firebase/auth';

export interface ReactNativeAsyncStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * `@firebase/auth` provides `getReactNativePersistence` via its `"react-native"`
 * export condition at Metro bundle time, while its default `"types"` entrypoint
 * precedes `"react-native"` in `package.json`. This declaration aligns TS types
 * with the React Native runtime export.
 */
declare module 'firebase/auth' {
  export function getReactNativePersistence(
    storage: ReactNativeAsyncStorageLike
  ): Persistence;
}
