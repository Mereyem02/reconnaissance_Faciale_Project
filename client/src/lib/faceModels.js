import * as faceapi from 'face-api.js';

let loading = null;

/** Loads the face-api.js networks once (weights are served from /public/models). */
export function loadFaceModels() {
  if (!loading) {
    const url = '/models';
    loading = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(url),
      faceapi.nets.faceLandmark68Net.loadFromUri(url),
      faceapi.nets.faceRecognitionNet.loadFromUri(url),
      faceapi.nets.faceExpressionNet.loadFromUri(url),
    ]).catch((err) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

export const detectorOptions = (inputSize = 320) => new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.5 });

/** Builds a FaceMatcher from the gallery returned by GET /employees/descriptors. */
export function buildMatcher(gallery, threshold = 0.5) {
  const labeled = gallery
    .filter((p) => p.descriptors?.length)
    .map((p) => new faceapi.LabeledFaceDescriptors(String(p.id), p.descriptors.map((d) => new Float32Array(d))));
  return labeled.length ? new faceapi.FaceMatcher(labeled, threshold) : null;
}

/** Small JPEG of the current video frame, attached to alerts as evidence. */
export function snapshot(video, width = 240) {
  if (!video?.videoWidth) return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.6);
}

export { faceapi };
