// The safe-area provider waits for native insets that never arrive under Jest;
// the package's own mock reports a 320 x 640 window with no insets.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
