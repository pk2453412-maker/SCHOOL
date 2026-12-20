import { useNetInfo } from "@react-native-community/netinfo";

export function useLibraryOffline() {
  return useNetInfo().isConnected === false;
}
