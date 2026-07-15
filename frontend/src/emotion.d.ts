import '@emotion/react';
import type { AppTheme } from '@/themes/theme';

declare module '@emotion/react' {
  export interface Theme extends AppTheme {}
}
