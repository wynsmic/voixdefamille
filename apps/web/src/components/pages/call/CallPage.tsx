import React, { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";

const CallPage = () => {
  const [searchParams] = useSearchParams();
  const isInitiator = searchParams.get("initiator") === "true";

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const initCall = async () => {
      // Get user media (camera + mic)
      throw new Error("Not implemented"); //
    };

    let subscription: any;

    initCall().then((channel) => {
      subscription = channel;
    });

    return () => {
      if (subscription) {
        throw new Error("Not implemented"); //
      }
    };
  }, []);

  return (
    <div className="flex flex-col items-center">
      <h2 className="text-xl mb-2">
        {isInitiator ? "Calling..." : "Incoming Call..."}
      </h2>
      <div className="flex gap-4">
        <video ref={localVideoRef} autoPlay muted className="w-1/3 border" />
        <video ref={remoteVideoRef} autoPlay className="w-1/3 border" />
      </div>
    </div>
  );
};

export default CallPage;
