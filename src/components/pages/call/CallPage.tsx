import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL!,
  process.env.REACT_APP_SUPABASE_ANON_KEY!
);

const iceServers = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

const CallPage = () => {
  const [searchParams] = useSearchParams();
  const isInitiator = searchParams.get("initiator") === "true";

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  useEffect(() => {
    const initCall = async () => {
      // Get user media (camera + mic)
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setStream(mediaStream);
      if (localVideoRef.current) localVideoRef.current.srcObject = mediaStream;

      // Create WebRTC peer connection
      peerRef.current = new RTCPeerConnection(iceServers);
      mediaStream
        .getTracks()
        .forEach((track) => peerRef.current!.addTrack(track, mediaStream));

      // Handle remote stream
      peerRef.current.ontrack = (event) => {
        if (remoteVideoRef.current)
          remoteVideoRef.current.srcObject = event.streams[0];
      };

      // Handle ICE candidates
      peerRef.current.onicecandidate = async (event) => {
        if (event.candidate) {
          await supabase
            .from("webrtc_signaling")
            .insert({
              type: "candidate",
              candidate: JSON.stringify(event.candidate),
            });
        }
      };

      if (isInitiator) {
        await createOffer();
      }

      // Subscribe to Supabase for real-time signaling updates
      const channel = supabase
        .channel("webrtc-signaling")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "webrtc_signaling" },
          handleIncomingMessage
        )
        .subscribe();

      return channel;
    };

    let subscription: any;

    initCall().then((channel) => {
      subscription = channel;
    });

    return () => {
      if (subscription) {
        supabase.removeChannel(subscription);
      }
    };
  }, []);

  const createOffer = async () => {
    if (!peerRef.current) return;
    const offer = await peerRef.current.createOffer();
    await peerRef.current.setLocalDescription(offer);
    await supabase
      .from("webrtc_signaling")
      .insert({ type: "offer", offer: JSON.stringify(offer) });
  };

  const handleIncomingMessage = async (payload: any) => {
    const message = payload.new;

    if (!peerRef.current) return;

    if (message.type === "offer" && !isInitiator) {
      const offer = JSON.parse(message.offer);
      await peerRef.current.setRemoteDescription(
        new RTCSessionDescription(offer)
      );
      const answer = await peerRef.current.createAnswer();
      await peerRef.current.setLocalDescription(answer);
      await supabase
        .from("webrtc_signaling")
        .insert({ type: "answer", answer: JSON.stringify(answer) });
    } else if (message.type === "answer" && isInitiator) {
      const answer = JSON.parse(message.answer);
      await peerRef.current.setRemoteDescription(
        new RTCSessionDescription(answer)
      );
    } else if (message.type === "candidate") {
      const candidate = new RTCIceCandidate(JSON.parse(message.candidate));
      await peerRef.current.addIceCandidate(candidate);
    }
  };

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
