import type { SavedSignature } from "@editor/types/signature";

export type StorageType = "backend" | "localStorage";

interface SignatureStorageCapabilities {
  supportsBackend: boolean;
  storageType: StorageType;
}

/**
 * Service to handle signature storage with adaptive backend/localStorage fallback
 */
class SignatureStorageService {
  private capabilities: SignatureStorageCapabilities | null = null;
  private detectionPromise: Promise<SignatureStorageCapabilities> | null = null;

  /**
   * Detect if backend supports signature storage API
   */
  async detectCapabilities(): Promise<SignatureStorageCapabilities> {
    // Return cached result if already detected
    if (this.capabilities) {
      return this.capabilities;
    }

    // Return in-flight detection if already running
    if (this.detectionPromise) {
      return this.detectionPromise;
    }

    // Start new detection
    this.detectionPromise = this._performDetection();
    this.capabilities = await this.detectionPromise;
    this.detectionPromise = null;

    return this.capabilities;
  }

  private async _performDetection(): Promise<SignatureStorageCapabilities> {
    // DocWize: saved signatures live only on this computer (browser storage),
    // so there is no server signature store to probe.
    return { supportsBackend: false, storageType: "localStorage" };
  }

  /**
   * Get current storage type
   */
  async getStorageType(): Promise<StorageType> {
    const capabilities = await this.detectCapabilities();
    return capabilities.storageType;
  }

  /**
   * Load all signatures
   */
  async loadSignatures(): Promise<SavedSignature[]> {
    return this._loadFromLocalStorage();
  }

  /**
   * Save a signature
   */
  async saveSignature(signature: SavedSignature): Promise<void> {
    // Force scope to localStorage for browser storage
    signature.scope = "localStorage";
    this._saveToLocalStorage(signature);
  }

  /**
   * Delete a signature
   */
  async deleteSignature(id: string): Promise<void> {
    this._deleteFromLocalStorage(id);
  }

  /**
   * Update signature label
   */
  async updateSignatureLabel(id: string, label: string): Promise<void> {
    this._updateLabelInLocalStorage(id, label);
  }

  // LocalStorage methods
  private readonly STORAGE_KEY = "stirling:saved-signatures:v1";

  private _loadFromLocalStorage(): SavedSignature[] {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return [];
      const signatures = JSON.parse(raw);
      // Ensure all localStorage signatures have the correct scope
      return signatures.map((sig: SavedSignature) => ({
        ...sig,
        scope: "localStorage" as const,
      }));
    } catch {
      return [];
    }
  }

  private _saveToLocalStorage(signature: SavedSignature): void {
    const signatures = this._loadFromLocalStorage();
    const index = signatures.findIndex((s) => s.id === signature.id);

    if (index >= 0) {
      signatures[index] = signature;
    } else {
      signatures.unshift(signature);
    }

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(signatures));
  }

  private _deleteFromLocalStorage(id: string): void {
    const signatures = this._loadFromLocalStorage();
    const filtered = signatures.filter((s) => s.id !== id);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
  }

  private _updateLabelInLocalStorage(id: string, label: string): void {
    const signatures = this._loadFromLocalStorage();
    const signature = signatures.find((s) => s.id === id);
    if (signature) {
      signature.label = label;
      signature.updatedAt = Date.now();
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(signatures));
    }
  }

  /**
   * Backend migration is disabled for DocWize. Signatures stay local only.
   */
  async migrateToBackend(): Promise<{ migrated: number; failed: number }> {
    return { migrated: 0, failed: 0 };
  }
}

export const signatureStorageService = new SignatureStorageService();
