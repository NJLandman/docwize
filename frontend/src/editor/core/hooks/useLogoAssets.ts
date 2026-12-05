import { useMemo } from "react";
import { BASE_PATH } from "@editor/constants/app";

const LOGO_FOLDER = "modern-logo";

export function useLogoAssets() {
  return useMemo(() => {
    const folderPath = `${BASE_PATH}/${LOGO_FOLDER}`;

    return {
      folderPath,
      getAssetPath: (name: string) => `${folderPath}/${name}`,
      wordmark: {
        black: `${folderPath}/docwize-wordmark-black.svg`,
        grey: `${folderPath}/docwize-wordmark-grey.svg`,
        white: `${folderPath}/docwize-wordmark-white.svg`,
      },
      tooltipLogo: `${folderPath}/nj-landman-mark-light.svg`,
      firstPage: `${folderPath}/Firstpage.png`,
      favicon: `${folderPath}/favicon.ico`,
      logo192: `${folderPath}/logo192.png`,
      logo512: `${folderPath}/logo512.png`,
      manifestHref: `${BASE_PATH}/manifest.json`,
    };
  }, []);
}
