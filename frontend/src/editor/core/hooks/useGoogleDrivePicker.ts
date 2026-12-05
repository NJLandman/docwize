/** DocWize: no Google Drive. The picker always reports "off". */
interface UseGoogleDrivePickerReturn {
  isEnabled: boolean;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  openPicker: (options?: {
    multiple?: boolean;
    mimeTypes?: string;
  }) => Promise<File[]>;
}

const OFF: UseGoogleDrivePickerReturn = {
  isEnabled: false,
  isLoading: false,
  error: null,
  clearError: () => {},
  openPicker: async () => [],
};

export function useGoogleDrivePicker(): UseGoogleDrivePickerReturn {
  return OFF;
}
