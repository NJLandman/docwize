/**
 * Public surface for fill-and-sign screens.
 * Import create / pick / place helpers from here.
 *
 * Example:
 *   import { Sign, useSavedSignatures, useSignaturePlacement } from '@editor/components/tools/sign/public';
 *
 * - Sign: the stamp tool itself (draw / type / upload / saved).
 * - useSavedSignatures: local library (max 10), add / remove / rename.
 * - useSignaturePlacement: arm a signature for placement on the page.
 */
export { default as Sign } from '@editor/tools/Sign';
export { useSavedSignatures } from '@editor/hooks/tools/sign/useSavedSignatures';
export { useSignaturePlacement } from '@editor/components/tools/sign/wallet/useSignaturePlacement';
export type { SavedSignature, SavedSignaturePayload } from '@editor/types/signature';
