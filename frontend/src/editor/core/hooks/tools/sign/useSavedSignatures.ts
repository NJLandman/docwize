import { useCallback, useEffect, useMemo, useState } from "react";
import i18n from "i18next";
import { generateId } from "@editor/utils/generateId";
import {
  signatureStorageService,
  type StorageType,
} from "@editor/services/signatureStorageService";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import type {
  SavedSignature,
  SavedSignaturePayload,
  SavedSignatureType,
  SignatureScope,
} from "@editor/types/signature";

export const MAX_SAVED_SIGNATURES_LOCALSTORAGE = 10; // Local only, hard cap

export type {
  SavedSignature,
  SavedSignaturePayload,
  SavedSignatureType,
  SignatureScope,
};

export type AddSignatureResult =
  | { success: true; signature: SavedSignature }
  | { success: false; reason: "limit" | "invalid" };

const isSupportedEnvironment = () =>
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

export const useSavedSignatures = () => {
  const [savedSignatures, setSavedSignatures] = useState<SavedSignature[]>([]);
  const [storageType, setStorageType] = useState<StorageType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { config } = useAppConfig();
  const isAdmin = config?.isAdmin ?? false;

  // Force local storage only. Backend path is not used in DocWize.
  useEffect(() => {
    const loadSignatures = async () => {
      try {
        const signatures = await signatureStorageService.loadSignatures();
        setSavedSignatures(signatures);
        setStorageType("localStorage");
      } catch (error) {
        console.error("[useSavedSignatures] Failed to load signatures:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadSignatures();
  }, []);

  // Listen for storage events (for localStorage only)
  useEffect(() => {
    if (!isSupportedEnvironment() || storageType !== "localStorage") {
      return;
    }

    const syncFromStorage = () => {
      signatureStorageService.loadSignatures().then(setSavedSignatures);
    };

    window.addEventListener("storage", syncFromStorage);
    return () => window.removeEventListener("storage", syncFromStorage);
  }, [storageType]);

  // Local storage only, hard cap of 10.
  const maxLimit = MAX_SAVED_SIGNATURES_LOCALSTORAGE;
  const ownCount = savedSignatures.filter(
    (entry) => entry.scope !== "shared",
  ).length;
  const isAtCapacity = ownCount >= maxLimit;

  const addSignature = useCallback(
    async (
      payload: SavedSignaturePayload,
      label?: string,
      scope?: SignatureScope,
    ): Promise<AddSignatureResult> => {
      if (
        (payload.type === "text" && !payload.signerName.trim()) ||
        ((payload.type === "canvas" || payload.type === "image") &&
          !payload.dataUrl)
      ) {
        return { success: false, reason: "invalid" };
      }

      if (isAtCapacity && scope !== "shared") {
        return { success: false, reason: "limit" };
      }

      const timestamp = Date.now();
      const newSignature: SavedSignature = {
        ...payload,
        id: generateId(),
        label:
          (label || "").trim() ||
          i18n.t("sign.saved.defaultLabel", "Signature"),
        scope: scope || "localStorage",
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      try {
        await signatureStorageService.saveSignature(newSignature);
        setSavedSignatures((prev) => [newSignature, ...prev]);
        return { success: true, signature: newSignature };
      } catch (error) {
        console.error("[useSavedSignatures] Failed to save signature:", error);
        return { success: false, reason: "invalid" };
      }
    },
    [isAtCapacity, storageType],
  );

  const removeSignature = useCallback(async (id: string): Promise<boolean> => {
    try {
      await signatureStorageService.deleteSignature(id);
      setSavedSignatures((prev) => prev.filter((entry) => entry.id !== id));
      return true;
    } catch (error) {
      console.error("[useSavedSignatures] Failed to delete signature:", error);
      return false;
    }
  }, []);

  const updateSignatureLabel = useCallback(
    async (id: string, nextLabel: string) => {
      try {
        await signatureStorageService.updateSignatureLabel(id, nextLabel);
        // Local storage only — update in place.
        setSavedSignatures((prev) =>
          prev.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  label:
                    nextLabel.trim() ||
                    entry.label ||
                    i18n.t("sign.saved.defaultLabel", "Signature"),
                  updatedAt: Date.now(),
                }
              : entry,
          ),
        );
        return true;
      } catch (error) {
        console.error(
          "[useSavedSignatures] Failed to update signature label:",
          error,
        );
        return false;
      }
    },
    [],
  );

  const replaceSignature = useCallback(
    async (id: string, payload: SavedSignaturePayload) => {
      const existing = savedSignatures.find((s) => s.id === id);
      if (!existing) return;

      const updated: SavedSignature = {
        ...existing,
        ...payload,
        updatedAt: Date.now(),
      };

      try {
        await signatureStorageService.saveSignature(updated);
        setSavedSignatures((prev) =>
          prev.map((entry) => (entry.id === id ? updated : entry)),
        );
      } catch (error) {
        console.error(
          "[useSavedSignatures] Failed to replace signature:",
          error,
        );
      }
    },
    [savedSignatures],
  );

  const clearSignatures = useCallback(async () => {
    try {
      await Promise.all(
        savedSignatures.map((sig) =>
          signatureStorageService.deleteSignature(sig.id),
        ),
      );
      setSavedSignatures([]);
    } catch (error) {
      console.error("[useSavedSignatures] Failed to clear signatures:", error);
    }
  }, [savedSignatures]);

  const byTypeCounts = useMemo(() => {
    return savedSignatures.reduce<Record<SavedSignatureType, number>>(
      (acc, entry) => {
        acc[entry.type] += 1;
        return acc;
      },
      { canvas: 0, image: 0, text: 0 },
    );
  }, [savedSignatures]);

  return {
    savedSignatures,
    ownCount,
    isAtCapacity,
    maxLimit,
    addSignature,
    removeSignature,
    updateSignatureLabel,
    replaceSignature,
    clearSignatures,
    byTypeCounts,
    storageType,
    isLoading,
    isAdmin,
  };
};

export type UseSavedSignaturesReturn = ReturnType<typeof useSavedSignatures>;
