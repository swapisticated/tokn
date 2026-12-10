import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { getBackendDevicesInfo, NativeBackendDeviceInfo } from 'llama.rn';
import { useState, useEffect } from 'react';
import { checkModel } from './src/model/modelLifecycle';

export default function App() {

  const [devices, setDevices] = useState<NativeBackendDeviceInfo[] | null>(null)
  const [model, setModel] = useState<{ path: string; exists: boolean; size: number } | null>(null)
  useEffect(() => {
    async function load() {
      const result = await getBackendDevicesInfo()
      setDevices(result)
      const loadModel = await checkModel()
      setModel(loadModel)

      console.log(result)
            console.log(model)


    } load()
  }, [])

  return (
    <View style={styles.container}>
      {/* <Text>Open up App.tsx to start working on your app!</Text> */}
      <StatusBar style="auto" />
      <Text>{JSON.stringify(devices, null, 2)}</Text>
      <Text>{JSON.stringify(model, null, 2)}</Text>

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
