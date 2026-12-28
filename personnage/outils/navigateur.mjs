// The browser that takes the pictures. On Windows, the installed Chrome and the graphics card; elsewhere, or
// without Chrome, the Chromium of Playwright (npx playwright install chromium), which draws by itself: slower, same picture.
import { chromium } from '@playwright/test';
const seul = () => chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
export const ouvrir = () => (process.platform === 'win32' ? chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }).catch(seul) : seul());
