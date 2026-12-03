import { type ParamListBase, useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect } from 'react';
import { Platform, StatusBar } from 'react-native';

/**
 * A page drawn over a map under the phone's own bar keeps the clock and battery white while it is in
 * front, whatever the app's theme: the map's soft shade sits under them, so dark marks would vanish.
 * Off again as soon as another page comes in front: that page's marks follow the theme (Android:
 * `AppearanceHost`; iOS: the page's own default).
 *
 * On iOS the page says so as its own option: iOS asks the page in front for its marks, and asks
 * again each time the phone changes between light and dark. A style sent once is drawn over with
 * the theme's marks at that change, and nothing sends it again.
 */
export function useLightBarOverMap(on: boolean) {
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    navigation.setOptions({ statusBarStyle: on ? 'light' : 'auto' });
  }, [navigation, on]);
  useFocusEffect(
    useCallback(() => {
      if (!on || Platform.OS !== 'android') return undefined;
      const entry = StatusBar.pushStackEntry({ barStyle: 'light-content', animated: true });
      return () => StatusBar.popStackEntry(entry);
    }, [on]),
  );
}
