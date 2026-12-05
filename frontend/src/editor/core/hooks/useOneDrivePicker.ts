/** DocWize: no OneDrive. The picker always reports "off". */
interface UseOneDrivePickerReturn {
  isEnabled: boolean;
  isLoading: boolean;
  error: string | null;
  reconnectNeeded: boolean;
  clearError: () => void;
  openPicker: (options?: {
    multiple?: boolean;
    accept?: string;
  }) => Promise<File[]>;
}

const OFF: UseOneDrivePickerReturn = {
  isEnabled: false,
  isLoading: false,
  error: null,
  reconnectNeeded: false,
  clearError: () => {},
  openPicker: async () => [],
};

export function useOneDrivePicker(): UseOneDrivePickerReturn {
  return OFF;
}
