import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { getBackendDevicesInfo, NativeBackendDeviceInfo } from 'llama.rn';
import { useState, useEffect } from 'react';
import { checkModel } from './src/model/modelLifecycle';
import { loadModel, testCompletion } from './src/model/llm'

export default function App() {

  const [devices, setDevices] = useState<NativeBackendDeviceInfo[] | null>(null)
  const [model, setModel] = useState<{ path: string; exists: boolean; size: number } | null>(null)
  const [reply, setReply]  = useState('')
  useEffect(() => {
    async function load() {
      const result = await getBackendDevicesInfo()
      setDevices(result)
      const found = await checkModel()
      setModel(found) 

      console.log(result)
      console.log(found)

      const context = await loadModel(found.path)          // NEW: load the model from that path
      const answer = await testCompletion(context, 'hi, who are you?',(token) => setReply(prev => prev + token))   // NEW: ask it something
      console.log(answer)                                  // NEW: print the answer

    } load()
  }, [])

  return (
    <View style={styles.container}>
      {/* <Text>Open up App.tsx to start working on your app!</Text> */}
      <StatusBar style="auto" />
      <Text>{JSON.stringify(devices, null, 2)}</Text>
      <Text>{JSON.stringify(model, null, 2)}</Text>
      <Text>{reply}</Text>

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
