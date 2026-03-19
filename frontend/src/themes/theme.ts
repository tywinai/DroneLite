export const theme = {
  colors: {
    primary: {
      main: '#1f6eb4',
      light: '#4d93d2',
      dark: '#174f81',
      50: '#eef5fb',
      100: '#dceaf6',
      500: '#1f6eb4',
      600: '#174f81',
      700: '#123e64',
      800: '#102f4b',
      900: '#0d2439',
    },
    secondary: {
      main: '#bd8b3f',
      light: '#dfb464',
      dark: '#8f6625',
    },
    success: {
      main: '#1b8a66',
      light: '#31b888',
      dark: '#166b4b',
    },
    warning: {
      main: '#b67b22',
      light: '#e0ab46',
      dark: '#8c6114',
    },
    error: {
      main: '#b44747',
      light: '#de7575',
      dark: '#913636',
    },
    background: {
      primary: '#edf3f7',
      secondary: '#ffffff',
    },
    text: {
      primary: '#10263a',
      secondary: '#5d7588',
    },
    border: {
      primary: 'rgba(16, 38, 58, 0.12)',
      secondary: 'rgba(16, 38, 58, 0.2)',
    },
  },
  shadows: {
    sm: '0 8px 16px rgba(17, 36, 54, 0.08)',
    md: '0 16px 28px rgba(17, 36, 54, 0.12)',
    lg: '0 24px 42px rgba(6, 18, 29, 0.18)',
  },
  borderRadius: {
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '28px',
    full: '9999px',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
  transitions: {
    fast: '160ms ease',
    normal: '220ms ease',
    slow: '320ms ease',
  },
  typography: {
    font: {
      display: '"Segoe UI Variable Display", "Bahnschrift", "Segoe UI", sans-serif',
      mono: '"Bahnschrift", "Consolas", monospace',
    },
    fontSize: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '18px',
      xl: '20px',
      '2xl': '24px',
      '3xl': '30px',
    },
    fontWeight: {
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeight: {
      tight: 1.2,
      normal: 1.5,
      relaxed: 1.7,
    },
  },
  zIndex: {
    dropdown: 1000,
    sticky: 1020,
    modal: 1040,
    popover: 1060,
    tooltip: 1080,
  },
};

export const darkTheme = {
  ...theme,
  colors: {
    ...theme.colors,
    background: {
      primary: '#091826',
      secondary: '#10253a',
    },
    text: {
      primary: '#edf4f7',
      secondary: '#c8d7e2',
    },
    border: {
      primary: 'rgba(200, 215, 226, 0.14)',
      secondary: 'rgba(200, 215, 226, 0.2)',
    },
  },
};
