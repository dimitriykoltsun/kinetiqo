import { AssetType, defineAssets } from '@iwsdk/core';
import {
  createStage,
  createStudioFloor,
} from './scene-assets/studio.scene-asset.js';

const publicAssetUrl = (filePath: string): string =>
  `${import.meta.env.BASE_URL}${filePath.replace(/^\/+/u, '')}`;
const uikitml = (fileName: string, name: string) => ({
  url: publicAssetUrl(`ui/${fileName}`),
  type: AssetType.UIKitML,
  name,
});

export default defineAssets({
  'studio-floor': createStudioFloor(),
  stage: createStage(),
  'calibration-panel': uikitml('calibration.uikitml', 'Calibration Panel'),
  'debug-panel': uikitml('debug.uikitml', 'Debug Panel'),
});
