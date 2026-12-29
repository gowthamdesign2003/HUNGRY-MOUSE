import { commands, type Classifier } from "./listener";
export async function loadCNN(model: Uint8Array): Promise<Classifier> {
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ["wasm"],
  });
  return async (sample) => {
    const { scores } = await session.run({
      audio: new ort.Tensor(
        "float32",
        Float32Array.from(sample),
        [1, 1, 32, 32],
      ),
    });
    const probs = Array.from(scores.data as Float32Array);
    const best = Math.max(...probs);
    return best > 0.85 ? commands[probs.indexOf(best)] : undefined;
  };
}
