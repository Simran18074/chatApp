import { useEffect, useRef, useState } from "react";
import {
  FiMic,
  FiMicOff,
  FiVideo,
  FiVideoOff,
  FiMonitor,
  FiPhoneOff,
} from "react-icons/fi";
import socket from "../socket";

const VideoCall = ({
  currentUser,
  selectedUser,
  startCallImmediately = false,
  incomingCallData = null,
  onEndCall,
}) => {
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const pc = useRef(null);
  const pendingCandidates = useRef([]);
  const localStream = useRef(null);
  const screenStream = useRef(null);
  const callStarted = useRef(false);

  const [inCall, setInCall] = useState(false);
  const [incomingCall, setIncomingCall] = useState(incomingCallData);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [statusNote, setStatusNote] = useState("");

  const servers = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

  // --- Get Media Stream (falls back to audio-only if camera is busy) ---
  const getLocalStream = async () => {
    if (!localStream.current) {
      try {
        localStream.current = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        setIsCameraOff(false);
      } catch (err) {
        console.warn("[VideoCall] Camera unavailable, trying audio-only:", err);
        localStream.current = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        setIsCameraOff(true);
        setStatusNote("Camera busy — audio-only mode");
      }
    }
    return localStream.current;
  };

  // --- Initialize PeerConnection ---
  const initPeerConnection = () => {
    if (pc.current) {
      pc.current.close();
      pc.current = null;
    }
    pc.current = new RTCPeerConnection(servers);

    pc.current.ontrack = (event) => {
      if (!remoteVideo.current) return;
      if (event.streams && event.streams[0]) {
        remoteVideo.current.srcObject = event.streams[0];
      } else {
        const existing = remoteVideo.current.srcObject;
        const stream =
          existing instanceof MediaStream ? existing : new MediaStream();
        stream.addTrack(event.track);
        remoteVideo.current.srcObject = stream;
      }
      remoteVideo.current.onloadedmetadata = () =>
        remoteVideo.current.play().catch((err) => console.error(err));
    };

    pc.current.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("ice-candidate", {
          to: selectedUser?.email || incomingCall?.from,
          candidate: event.candidate,
        });
      }
    };
  };

  // --- Find Video RTCRtpSender (works even when track is null) ---
  const getVideoSender = () => {
    if (!pc.current) return null;
    const transceiver = pc.current
      .getTransceivers()
      .find(
        (t) =>
          t.sender?.track?.kind === "video" ||
          t.receiver?.track?.kind === "video"
      );
    return transceiver?.sender || null;
  };

  // --- Start Outgoing Call ---
  const startCall = async () => {
    if (inCall || !selectedUser?.email) return;

    try {
      const stream = await getLocalStream();
      if (localVideo.current) localVideo.current.srcObject = stream;

      initPeerConnection();
      stream.getTracks().forEach((t) => pc.current.addTrack(t, stream));
      if (stream.getVideoTracks().length === 0) {
        pc.current.addTransceiver("video", {
          direction: "sendrecv",
          streams: [stream],
        });
      }

      const offer = await pc.current.createOffer();
      await pc.current.setLocalDescription(offer);

      socket.emit("call-user", {
        to: selectedUser.email,
        from: currentUser.email,
        name: currentUser.name,
        offer,
      });

      setInCall(true);
    } catch (err) {
      console.error("[VideoCall] Error starting call:", err);
      setStatusNote("Could not access microphone/camera");
    }
  };

  // --- Answer Incoming Call ---
  const answerCall = async (callData) => {
    if (!callData?.offer || inCall) return;

    try {
      const stream = await getLocalStream();
      if (localVideo.current) localVideo.current.srcObject = stream;

      initPeerConnection();
      stream.getTracks().forEach((t) => pc.current.addTrack(t, stream));

      await pc.current.setRemoteDescription(
        new RTCSessionDescription(callData.offer)
      );

      const videoTransceiver = pc.current
        .getTransceivers()
        .find(
          (t) =>
            t.sender?.track?.kind === "video" ||
            t.receiver?.track?.kind === "video"
        );
      if (videoTransceiver) {
        videoTransceiver.direction = "sendrecv";
      } else {
        pc.current.addTransceiver("video", {
          direction: "sendrecv",
          streams: [stream],
        });
      }

      for (const c of pendingCandidates.current) {
        try {
          await pc.current.addIceCandidate(new RTCIceCandidate(c));
        } catch (err) {
          console.error("[VideoCall] Failed to add queued ICE candidate:", err);
        }
      }
      pendingCandidates.current = [];

      const answer = await pc.current.createAnswer();
      await pc.current.setLocalDescription(answer);

      socket.emit("make-answer", {
        to: callData.from,
        from: currentUser.email,
        answer,
      });

      setInCall(true);
      setIncomingCall(null);
    } catch (err) {
      console.error("[VideoCall] Error answering call:", err);
      setStatusNote("Could not answer call");
    }
  };

  // --- Mute / Unmute Audio ---
  const toggleMute = () => {
    if (!localStream.current) return;
    const nextMuted = !isMuted;
    localStream.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  };

  // --- Toggle Camera ---
  const toggleCamera = () => {
    if (!localStream.current) return;
    const videoTracks = localStream.current.getVideoTracks();
    if (!videoTracks.length) return;
    const nextOff = !isCameraOff;
    videoTracks.forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  };

  // --- Stop Screen Share & Restore Camera ---
  const stopScreenShare = async () => {
    if (screenStream.current) {
      screenStream.current.getTracks().forEach((t) => t.stop());
      screenStream.current = null;
    }

    const cameraTrack = localStream.current?.getVideoTracks()?.[0] || null;
    const videoSender = getVideoSender();

    if (videoSender) {
      await videoSender.replaceTrack(cameraTrack);
    }

    if (localVideo.current) {
      localVideo.current.srcObject = cameraTrack ? localStream.current : null;
    }

    setIsScreenSharing(false);
  };

  // --- Toggle Screen Share ---
  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      await stopScreenShare();
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStream.current = displayStream;

      const videoSender = getVideoSender();
      if (videoSender) {
        await videoSender.replaceTrack(screenTrack);
      }

      if (localVideo.current) {
        localVideo.current.srcObject = displayStream;
      }

      screenTrack.onended = () => {
        stopScreenShare();
      };

      setIsScreenSharing(true);
    } catch (err) {
      console.error("[VideoCall] Screen share cancelled or failed:", err);
    }
  };

  // --- End Call ---
  const endCall = () => {
    if (screenStream.current) {
      screenStream.current.getTracks().forEach((t) => t.stop());
      screenStream.current = null;
    }

    if (pc.current) {
      pc.current.getSenders().forEach((sender) => sender.track?.stop());
      pc.current.close();
      pc.current = null;
    }

    if (localStream.current) {
      localStream.current.getTracks().forEach((t) => t.stop());
      localStream.current = null;
    }

    if (localVideo.current) localVideo.current.srcObject = null;
    if (remoteVideo.current) remoteVideo.current.srcObject = null;

    pendingCandidates.current = [];
    setInCall(false);
    setIncomingCall(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
    setStatusNote("");

    if (selectedUser?.email) {
      socket.emit("end-call", {
        to: selectedUser.email,
        from: currentUser.email,
      });
    }

    onEndCall?.();
  };

  // --- Socket Events ---
  useEffect(() => {
    if (
      startCallImmediately &&
      !inCall &&
      !incomingCall &&
      !callStarted.current
    ) {
      callStarted.current = true;
      startCall();
    }

    const handleIncomingCall = (data) => {
      if (!inCall && data?.offer) setIncomingCall(data);
    };

    const handleCallAnswered = async ({ answer }) => {
      if (pc.current && answer) {
        await pc.current.setRemoteDescription(
          new RTCSessionDescription(answer)
        );
      }
    };

    const handleIceCandidate = async (candidate) => {
      if (!pc.current) {
        pendingCandidates.current.push(candidate);
        return;
      }
      try {
        await pc.current.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error("[VideoCall] Error adding ICE candidate:", err);
      }
    };

    socket.on("incoming-call", handleIncomingCall);
    socket.on("call-answered", handleCallAnswered);
    socket.on("ice-candidate", handleIceCandidate);
    socket.on("end-call", endCall);
    socket.on("call-rejected", endCall);

    return () => {
      socket.off("incoming-call", handleIncomingCall);
      socket.off("call-answered", handleCallAnswered);
      socket.off("ice-candidate", handleIceCandidate);
      socket.off("end-call", endCall);
      socket.off("call-rejected", endCall);
    };
  }, [inCall, startCallImmediately, incomingCall, selectedUser]);

  return (
    <div className="relative flex flex-col w-full h-full bg-black/40 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden text-white">
      {/* Top Bar: Participant Name + Status */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-none">
        <div className="px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-sm font-semibold">
          {selectedUser?.name || incomingCall?.name || "Video Call"}
        </div>
        {(isScreenSharing || statusNote) && (
          <div className="px-3 py-1.5 rounded-full text-xs text-blue-200 bg-blue-500/30 backdrop-blur-md border border-blue-400/40">
            {isScreenSharing ? "🖥️ Sharing your screen" : statusNote}
          </div>
        )}
      </div>

      {/* Main Fullscreen Remote Video */}
      <div className="relative w-full h-full flex-1 bg-black/70 flex items-center justify-center">
        <video
          ref={remoteVideo}
          autoPlay
          playsInline
          className="w-full h-full object-contain"
        />

        {/* Picture-in-Picture Local Video */}
        <video
          ref={localVideo}
          autoPlay
          playsInline
          muted
          className="absolute bottom-24 right-6 w-52 h-36 object-cover bg-black/60 border-2 border-white/30 rounded-xl shadow-2xl z-20"
        />
      </div>

      {/* Incoming Call Prompt */}
      {!inCall && incomingCall && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center z-30">
          <p className="text-white text-xl font-semibold mb-4">
            {incomingCall.name} is calling...
          </p>
          <div className="flex space-x-4">
            <button
              type="button"
              onClick={() => answerCall(incomingCall)}
              className="bg-green-500 hover:bg-green-600 text-white px-6 py-2.5 rounded-full text-sm font-semibold shadow-lg transition"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => {
                socket.emit("reject-call", {
                  to: incomingCall.from,
                  from: currentUser.email,
                });
                setIncomingCall(null);
              }}
              className="bg-red-500 hover:bg-red-600 text-white px-6 py-2.5 rounded-full text-sm font-semibold shadow-lg transition"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Mini-Huddle Controls */}
      {inCall && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center justify-center gap-3 px-5 py-2.5 rounded-full bg-black/60 backdrop-blur-xl border border-white/20 shadow-2xl z-30">
          <button
            type="button"
            onClick={toggleMute}
            title={isMuted ? "Unmute Mic" : "Mute Mic"}
            className={`p-3 rounded-full border transition ${
              isMuted
                ? "bg-red-500/80 border-red-400 text-white"
                : "bg-white/15 hover:bg-white/25 border-white/25 text-white"
            }`}
          >
            {isMuted ? <FiMicOff size={18} /> : <FiMic size={18} />}
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            title={isCameraOff ? "Turn Camera On" : "Turn Camera Off"}
            className={`p-3 rounded-full border transition ${
              isCameraOff
                ? "bg-red-500/80 border-red-400 text-white"
                : "bg-white/15 hover:bg-white/25 border-white/25 text-white"
            }`}
          >
            {isCameraOff ? <FiVideoOff size={18} /> : <FiVideo size={18} />}
          </button>

          <button
            type="button"
            onClick={toggleScreenShare}
            title={isScreenSharing ? "Stop Screen Share" : "Share Screen"}
            className={`p-3 rounded-full border transition ${
              isScreenSharing
                ? "bg-blue-500 border-blue-400 text-white"
                : "bg-white/15 hover:bg-white/25 border-white/25 text-white"
            }`}
          >
            <FiMonitor size={18} />
          </button>

          <button
            type="button"
            onClick={endCall}
            title="End Call"
            className="p-3 rounded-full bg-red-600 hover:bg-red-700 border border-red-400/50 text-white transition"
          >
            <FiPhoneOff size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

export default VideoCall;
