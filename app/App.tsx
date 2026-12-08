import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { getBackendDevicesInfo, NativeBackendDeviceInfo } from 'llama.rn';
import { useState, useEffect } from 'react';

export default function App() {

  const [devices, setDevices] = useState<NativeBackendDeviceInfo[] | null>(null)
  useEffect(() => {
    async function load() {
      const result = await getBackendDevicesInfo()
      setDevices(result)
      console.log(result)

    } load()
  }, [])

  return (
    <View style={styles.container}>
      {/* <Text>Open up App.tsx to start working on your app!</Text> */}
      <StatusBar style="auto" />
      <Text>{JSON.stringify(devices, null, 2)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
