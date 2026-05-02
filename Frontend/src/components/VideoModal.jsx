import { X, Loader2, AlertCircle } from "lucide-react";
import { useState, useEffect } from "react";

export function VideoModal({ isOpen, onClose, videoSrc, title }) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      setError(null);
      console.log("Modal opened with video source:", videoSrc);
    }
  }, [isOpen, videoSrc]);

  if (!isOpen) return null;

  const handleLoadedData = () => {
    console.log("Video loaded successfully");
    setIsLoading(false);
    setError(null);
  };

  const handleError = (e) => {
    console.error("Video error:", e);
    console.error("Video source that failed:", videoSrc);
    setIsLoading(false);
    setError("Failed to load video. Please check the video source.");
  };

  const handleLoadStart = () => {
    console.log("Video loading started");
    setIsLoading(true);
  };

  const handleCanPlay = () => {
    console.log("Video can play");
    setIsLoading(false);
  };

  const handleClose = () => {
    setIsLoading(true);
    setError(null);
    onClose();
  };

  if (!videoSrc) {
    console.error("No video source provided");
  }

  return (
    <div
      className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-lg shadow-2xl w-[60%]  relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 ">
          <h2 className="text-xl font-semibold text-gray-800">
            {title} 
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-500 hover:text-gray-700 transition"
            aria-label="Close modal"
          >
            <X size={24} />
          </button>
        </div>

        <div className="px-6 relative  flex items-center justify-center bg-gray-50">
          {isLoading && !error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-100 rounded-lg z-10">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
              <p className="text-gray-600 font-medium">Loading video...</p>
              <p className="text-gray-500 text-sm mt-2">This may take a moment for large files</p>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50 rounded-lg z-10 px-6 text-center">
              <div className="bg-orange-100 p-4 rounded-full mb-4">
                <AlertCircle className="w-8 h-8 text-orange-600" />
              </div>
              <p className="text-gray-800 font-bold text-lg mb-2">Help Video Unavailable</p>
              <p className="text-gray-600 text-[0.85vw]">
                This help video is not currently available on the server. 
                Please contact support or check back later.
              </p>
              <button
                onClick={handleClose}
                className="mt-6 px-6 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-900 transition font-medium"
              >
                Go Back
              </button>
            </div>
          )}

          {!videoSrc && !error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-yellow-50 rounded-lg z-10">
              <AlertCircle className="w-12 h-12 text-yellow-600 mb-4" />
              <p className="text-yellow-600 font-medium">No video source provided</p>
              <p className="text-yellow-500 text-sm mt-2">Please check your video configuration</p>
            </div>
          )}

          {videoSrc && (
            <video
              className={`w-full rounded-lg shadow-md ${isLoading ? 'invisible' : 'visible'} transition-opacity duration-300`}
              controls
              controlsList="nodownload"
              preload="metadata"
              key={videoSrc}
              onLoadedData={handleLoadedData}
              onError={handleError}
              onLoadStart={handleLoadStart}
              onCanPlay={handleCanPlay}
            >
              <source src={videoSrc} type="video/mp4" />
              <source src={videoSrc} type="video/webm" />
              <source src={videoSrc} type="video/ogg" />
              Your browser does not support the video tag.
            </video>
          )}
        </div>

        <div className="flex justify-end p-4 ">
          <button
            onClick={handleClose}
            className="px-[1vw] py-[0.45vw] bg-blue-600 text-white rounded-md hover:bg-blue-700 transition duration-200 cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}