"use client";

import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

export default function HandTracker() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isBlurring, setIsBlurring] = useState(false);
  const [blurText, setBlurText] = useState("");
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);

  // Load Model
  useEffect(() => {
    async function loadModel() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 2,
        });
        handLandmarkerRef.current = handLandmarker;
        setIsModelLoaded(true);
      } catch (error) {
        console.error("Error loading MediaPipe model:", error);
      }
    }
    loadModel();
  }, []);

  // Setup Camera & Predict
  useEffect(() => {
    if (!isModelLoaded || !videoRef.current || !canvasRef.current) return;

    let stream: MediaStream | null = null;
    let animationFrameId: number;
    let lastVideoTime = -1;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 1280, height: 720 },
        });
        video.srcObject = stream;
        video.addEventListener("loadeddata", () => {
          // Sesuaikan ukuran canvas dengan video
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          predictWebcam();
        });
      } catch (error) {
        console.error("Error accessing camera:", error);
      }
    }

    async function predictWebcam() {
      if (!handLandmarkerRef.current || !video || !ctx) return;

      const startTimeMs = performance.now();

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);

        let peaceHandsCount = 0;
        let fistHandsCount = 0;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (results.landmarks) {
          for (const landmarks of results.landmarks) {
            // Gambar titik-titik di ujung jari (opsional untuk visual feedback)
            ctx.fillStyle = "#00ffcc";
            for (const point of landmarks) {
              ctx.beginPath();
              ctx.arc(point.x * canvas.width, point.y * canvas.height, 4, 0, 2 * Math.PI);
              ctx.fill();
            }

            // Indeks: Terangkat / Ditekuk
            const isIndexOpen =
              landmarks[8].y < landmarks[6].y && landmarks[8].y < landmarks[5].y;
            const isIndexClosed = 
              landmarks[8].y > landmarks[6].y && landmarks[8].y > landmarks[5].y;
              
            // Tengah: Terangkat / Ditekuk
            const isMiddleOpen =
              landmarks[12].y < landmarks[10].y && landmarks[12].y < landmarks[9].y;
            const isMiddleClosed =
              landmarks[12].y > landmarks[10].y && landmarks[12].y > landmarks[9].y;

            // Manis: Ditekuk (Nilai Y lebih besar/di bawah ruas jarinya)
            const isRingClosed =
              landmarks[16].y > landmarks[14].y && landmarks[16].y > landmarks[13].y;
              
            // Kelingking: Ditekuk
            const isPinkyClosed =
              landmarks[20].y > landmarks[18].y && landmarks[20].y > landmarks[17].y;

            // Logika Deteksi Tanda Peace (✌️)
            if (isIndexOpen && isMiddleOpen && isRingClosed && isPinkyClosed) {
              peaceHandsCount++;
            }
            
            // Logika Deteksi Mengepal (✊)
            if (isIndexClosed && isMiddleClosed && isRingClosed && isPinkyClosed) {
              fistHandsCount++;
            }
          }
        }

        if (fistHandsCount >= 1) {
          setIsBlurring(true);
          setBlurText(" HIDUP JOKOWIII");
        } else if (peaceHandsCount >= 1) {
          setIsBlurring(true);
          setBlurText("FOTO KITA BLUR");
        } else {
          setIsBlurring(false);
          setBlurText("");
        }
      }

      animationFrameId = requestAnimationFrame(predictWebcam);
    }

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [isModelLoaded]);

  return (
    <div className="relative w-full aspect-video bg-black overflow-hidden rounded-2xl transition-all duration-500 shadow-inner">
      {/* Loading Overlay */}
      {!isModelLoaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-950/90 z-20 backdrop-blur-md">
          <svg className="animate-spin h-10 w-10 text-teal-400 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <div className="text-teal-400 text-lg font-light tracking-wide animate-pulse">
            Inisialisasi Model AI...
          </div>
        </div>
      )}



      {/* Video Container (Bisa di-blur) */}
      <div 
        className={`absolute inset-0 w-full h-full transition-all duration-700 ease-out ${
          isBlurring ? "blur-md scale-105 opacity-90" : "blur-0 scale-100 opacity-100"
        }`}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover transform -scale-x-100"
        ></video>
      </div>

      {/* Canvas for Landmarks (Tampil di atas video, tersembunyi saat di-blur) */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full object-cover transform -scale-x-100 pointer-events-none transition-opacity duration-500 ${
          isBlurring ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Blur Text Indicator */}
      <div 
        className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-500 z-10 ${
          isBlurring ? "opacity-100" : "opacity-0"
        }`}
      >
        <h2 className="text-red-600 font-extrabold text-5xl md:text-7xl tracking-wider drop-shadow-lg text-center">
          {blurText}
        </h2>
      </div>
    </div>
  );
}
